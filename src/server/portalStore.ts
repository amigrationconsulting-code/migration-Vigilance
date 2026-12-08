import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

export const LEARNER_TRIAL_DURATION_MS = 5 * 24 * 60 * 60 * 1000;
export const LEARNER_ADMIN_VALIDATABLE_AFTER_MS = 4 * 24 * 60 * 60 * 1000;
export const ALL_MODULES = Array.from({ length: 18 }, (_, i) => i + 1);

export type MigrationProfile = 'migrant_retour' | 'migrant_hors_pays' | 'non_migrant';

export interface StoredLearner {
  id: string;
  uid: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  phoneDigits: string;
  country: string;
  organization: string;
  isReturnMigrant: boolean;
  livingAbroad: boolean;
  hostCountry: string;
  migrationProfile: MigrationProfile;
  authProvider: 'portal_form' | 'admin_added';
  status: 'pending' | 'approved' | 'rejected' | 'suspended' | 'removed';
  allowedModules: number[];
  completedModules: number[];
  createdByAdmin: boolean;
  adminNotes?: string;
  removalReason?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  lastLoginAt?: string;
  createdAtMs: number;
  updatedAtMs: number;
  createdBy: string;
}

export interface StoredAdminRequest {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  status: 'pending' | 'approved' | 'rejected';
  role: 'super_admin' | 'director';
  accessCode6?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoredSurveyQuestion {
  id: string;
  prompt: string;
  type: 'text' | 'single_choice' | 'scale';
  required: boolean;
  options?: string[];
}

export interface StoredSurvey {
  id: string;
  title: string;
  description: string;
  questions: StoredSurveyQuestion[];
  published: boolean;
  createdBy: string;
  createdByName: string;
  createdAtMs: number;
  updatedAtMs: number;
  responseCount?: number;
}

export interface StoredSurveyResponse {
  id: string;
  surveyId: string;
  surveyTitle: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  learnerPhone: string;
  learnerCountry: string;
  migrationProfile: MigrationProfile;
  answers: Array<{ questionId: string; prompt: string; answer: string }>;
  submittedAtMs: number;
}

export interface PortalTokenPayload {
  sub: string;
  typ: 'learner' | 'admin_code';
  role?: 'super_admin' | 'director';
  email?: string;
  name?: string;
  exp: number;
}

export class PortalStoreError extends Error {
  status: number;
  extra?: Record<string, unknown>;
  constructor(message: string, status = 400, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const DB_PATH = process.env.PORTAL_DB_PATH || path.join('/tmp', 'mv_portal_data.sqlite');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS portal_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS portal_learners (
    id TEXT PRIMARY KEY,
    uid TEXT NOT NULL,
    firstName TEXT NOT NULL,
    lastName TEXT NOT NULL,
    fullName TEXT NOT NULL,
    normalizedName TEXT NOT NULL,
    normalizedReversed TEXT NOT NULL,
    email TEXT NOT NULL,
    normalizedEmail TEXT NOT NULL,
    phone TEXT NOT NULL,
    phoneDigits TEXT NOT NULL,
    country TEXT NOT NULL,
    organization TEXT NOT NULL,
    isReturnMigrant INTEGER NOT NULL DEFAULT 0,
    livingAbroad INTEGER NOT NULL DEFAULT 0,
    hostCountry TEXT NOT NULL DEFAULT '',
    migrationProfile TEXT NOT NULL DEFAULT 'non_migrant',
    authProvider TEXT NOT NULL DEFAULT 'portal_form',
    status TEXT NOT NULL DEFAULT 'pending',
    allowedModulesJson TEXT NOT NULL,
    completedModulesJson TEXT NOT NULL,
    createdByAdmin INTEGER NOT NULL DEFAULT 0,
    adminNotes TEXT NOT NULL DEFAULT '',
    removalReason TEXT NOT NULL DEFAULT '',
    reviewedBy TEXT NOT NULL DEFAULT '',
    reviewedByName TEXT NOT NULL DEFAULT '',
    reviewedAt TEXT NOT NULL DEFAULT '',
    lastLoginAt TEXT NOT NULL DEFAULT '',
    createdAtMs INTEGER NOT NULL,
    updatedAtMs INTEGER NOT NULL,
    createdBy TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_learners_norm_name ON portal_learners(normalizedName);
  CREATE INDEX IF NOT EXISTS idx_learners_norm_rev ON portal_learners(normalizedReversed);
  CREATE INDEX IF NOT EXISTS idx_learners_norm_email ON portal_learners(normalizedEmail);

  CREATE TABLE IF NOT EXISTS portal_admin_requests (
    id TEXT PRIMARY KEY,
    firstName TEXT NOT NULL,
    lastName TEXT NOT NULL,
    fullName TEXT NOT NULL,
    normalizedName TEXT NOT NULL,
    email TEXT NOT NULL,
    normalizedEmail TEXT NOT NULL,
    phone TEXT NOT NULL,
    country TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    role TEXT NOT NULL DEFAULT 'director',
    codeHash TEXT NOT NULL DEFAULT '',
    codeEnc TEXT NOT NULL DEFAULT '',
    reviewedBy TEXT NOT NULL DEFAULT '',
    reviewedByName TEXT NOT NULL DEFAULT '',
    reviewedAt TEXT NOT NULL DEFAULT '',
    createdAtMs INTEGER NOT NULL,
    updatedAtMs INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_admin_req_email ON portal_admin_requests(normalizedEmail);

  CREATE TABLE IF NOT EXISTS portal_surveys (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    questionsJson TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 1,
    createdBy TEXT NOT NULL,
    createdByName TEXT NOT NULL,
    createdAtMs INTEGER NOT NULL,
    updatedAtMs INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS portal_survey_responses (
    id TEXT PRIMARY KEY,
    surveyId TEXT NOT NULL,
    surveyTitle TEXT NOT NULL,
    learnerId TEXT NOT NULL,
    learnerName TEXT NOT NULL,
    learnerEmail TEXT NOT NULL,
    learnerPhone TEXT NOT NULL,
    learnerCountry TEXT NOT NULL,
    migrationProfile TEXT NOT NULL,
    answersJson TEXT NOT NULL,
    submittedAtMs INTEGER NOT NULL,
    UNIQUE(surveyId, learnerId)
  );
`);

function getOrCreateSecretHex(metaKey: string, envOverride?: string): Buffer {
  if (envOverride && envOverride.trim().length >= 16) {
    return crypto.createHash('sha256').update(envOverride.trim()).digest();
  }
  const existing = db.prepare('SELECT value FROM portal_meta WHERE key = ?').get(metaKey) as
    | { value: string }
    | undefined;
  if (existing?.value) {
    return Buffer.from(existing.value, 'hex');
  }
  const fresh = crypto.randomBytes(32);
  db.prepare('INSERT OR IGNORE INTO portal_meta (key, value) VALUES (?, ?)').run(metaKey, fresh.toString('hex'));
  const reread = db.prepare('SELECT value FROM portal_meta WHERE key = ?').get(metaKey) as { value: string };
  return Buffer.from(reread.value, 'hex');
}

const HMAC_SECRET = getOrCreateSecretHex('hmac_secret', process.env.SESSION_SECRET);
const AES_KEY = getOrCreateSecretHex('aes_key', process.env.SESSION_SECRET ? `${process.env.SESSION_SECRET}:aes` : undefined);

function encryptText(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptText(encoded: string): string | undefined {
  if (!encoded || !encoded.includes(':')) return undefined;
  try {
    const [ivHex, tagHex, dataHex] = encoded.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return plain.toString('utf8');
  } catch {
    return undefined;
  }
}

function hashCode6(code: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(code, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyCode6(code: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, hex] = storedHash.split(':');
  try {
    const expected = Buffer.from(hex, 'hex');
    const derived = crypto.scryptSync(code, salt, 32);
    return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

export function signPortalToken(payload: Omit<PortalTokenPayload, 'exp'>, ttlMs = 30 * 24 * 60 * 60 * 1000): string {
  const fullPayload: PortalTokenPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const bodyB64 = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', HMAC_SECRET).update(bodyB64).digest('base64url');
  return `mvpt.${bodyB64}.${sigB64}`;
}

export function verifyPortalToken(token: string): PortalTokenPayload | null {
  if (!token || !token.startsWith('mvpt.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, bodyB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', HMAC_SECRET).update(bodyB64).digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as PortalTokenPayload;
    if (!payload.sub || !payload.typ || typeof payload.exp !== 'number' || payload.exp <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function cleanStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function normalizeTextKey(val: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeTokenSignature(val: string): string {
  return normalizeTextKey(val)
    .split(' ')
    .filter(Boolean)
    .sort()
    .join(' ');
}

function normalizePhoneDigits(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.startsWith('00') ? digits.slice(2) : digits;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function computeMigrationProfile(isReturnMigrant: boolean, livingAbroad: boolean): MigrationProfile {
  if (isReturnMigrant) return 'migrant_retour';
  if (livingAbroad) return 'migrant_hors_pays';
  return 'non_migrant';
}

function parseNumArray(raw: string, fallback: number[]): number[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'number') : fallback;
  } catch {
    return fallback;
  }
}

function mapLearnerRow(row: Record<string, unknown>): StoredLearner {
  return {
    id: String(row.id),
    uid: String(row.uid),
    firstName: String(row.firstName),
    lastName: String(row.lastName),
    fullName: String(row.fullName),
    email: String(row.email),
    phone: String(row.phone),
    phoneDigits: String(row.phoneDigits),
    country: String(row.country),
    organization: String(row.organization || ''),
    isReturnMigrant: Boolean(row.isReturnMigrant),
    livingAbroad: Boolean(row.livingAbroad),
    hostCountry: String(row.hostCountry || ''),
    migrationProfile: (row.migrationProfile as MigrationProfile) || 'non_migrant',
    authProvider: (row.authProvider as 'portal_form' | 'admin_added') || 'portal_form',
    status: (row.status as StoredLearner['status']) || 'pending',
    allowedModules: parseNumArray(String(row.allowedModulesJson || '[]'), ALL_MODULES),
    completedModules: parseNumArray(String(row.completedModulesJson || '[]'), []),
    createdByAdmin: Boolean(row.createdByAdmin),
    adminNotes: row.adminNotes ? String(row.adminNotes) : undefined,
    removalReason: row.removalReason ? String(row.removalReason) : undefined,
    reviewedBy: row.reviewedBy ? String(row.reviewedBy) : undefined,
    reviewedByName: row.reviewedByName ? String(row.reviewedByName) : undefined,
    reviewedAt: row.reviewedAt ? String(row.reviewedAt) : undefined,
    lastLoginAt: row.lastLoginAt ? String(row.lastLoginAt) : undefined,
    createdAtMs: Number(row.createdAtMs),
    updatedAtMs: Number(row.updatedAtMs),
    createdBy: String(row.createdBy || row.id),
  };
}

function mapAdminRequestRow(row: Record<string, unknown>, includeCode: boolean): StoredAdminRequest {
  return {
    id: String(row.id),
    firstName: String(row.firstName),
    lastName: String(row.lastName),
    fullName: String(row.fullName),
    email: String(row.email),
    phone: String(row.phone),
    country: String(row.country),
    status: (row.status as StoredAdminRequest['status']) || 'pending',
    role: row.role === 'super_admin' ? 'super_admin' : 'director',
    accessCode6: includeCode && row.codeEnc ? decryptText(String(row.codeEnc)) : undefined,
    reviewedBy: row.reviewedBy ? String(row.reviewedBy) : undefined,
    reviewedByName: row.reviewedByName ? String(row.reviewedByName) : undefined,
    reviewedAt: row.reviewedAt ? String(row.reviewedAt) : undefined,
    createdAtMs: Number(row.createdAtMs),
    updatedAtMs: Number(row.updatedAtMs),
  };
}

export function registerOrRecognizeLearner(params: {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  country?: string;
  isReturnMigrant?: boolean;
  livingAbroad?: boolean;
  hostCountry?: string;
}): { learner: StoredLearner; token: string; recognizedExisting: boolean } {
  const firstName = cleanStr(params.firstName, 80);
  const lastName = cleanStr(params.lastName, 80);
  const email = cleanStr(params.email, 180).toLowerCase();
  const phone = cleanStr(params.phone, 40);
  const country = cleanStr(params.country, 100);
  const isReturnMigrant = Boolean(params.isReturnMigrant);
  const livingAbroad = Boolean(params.livingAbroad);
  const hostCountry = livingAbroad ? cleanStr(params.hostCountry, 100) : '';

  if (firstName.length < 2 || lastName.length < 2) {
    throw new PortalStoreError('Veuillez renseigner votre nom et votre prénom.', 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new PortalStoreError('Veuillez saisir une adresse e-mail valide.', 400);
  }
  const phoneDigits = normalizePhoneDigits(phone);
  if (phoneDigits.length < 6) {
    throw new PortalStoreError('Veuillez saisir un numéro de téléphone valide.', 400);
  }
  if (country.length < 2) {
    throw new PortalStoreError('Veuillez sélectionner ou saisir votre pays.', 400);
  }
  if (livingAbroad && hostCountry.length < 2) {
    throw new PortalStoreError('Veuillez préciser le pays dans lequel vous vivez actuellement.', 400);
  }

  const normalizedName = normalizeTextKey(`${lastName} ${firstName}`);
  const normalizedReversed = normalizeTextKey(`${firstName} ${lastName}`);
  const targetSignature = normalizeTokenSignature(`${firstName} ${lastName}`);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Reconnaissance automatique : même e-mail OU même nom+prénom (insensible aux majuscules, minuscules, accents et espaces) avec même téléphone ou e-mail
  let existingRow = db
    .prepare(
      'SELECT * FROM portal_learners WHERE normalizedEmail = ? OR (normalizedName IN (?, ?) AND phoneDigits = ?) OR (normalizedReversed IN (?, ?) AND phoneDigits = ?) LIMIT 1'
    )
    .get(
      email,
      normalizedName,
      normalizedReversed,
      phoneDigits,
      normalizedName,
      normalizedReversed,
      phoneDigits
    ) as Record<string, unknown> | undefined;

  if (!existingRow && targetSignature) {
    const candidates = db.prepare('SELECT * FROM portal_learners ORDER BY createdAtMs ASC').all() as Array<
      Record<string, unknown>
    >;
    existingRow = candidates.find(
      (r) =>
        normalizeTokenSignature(String(r.fullName || '')) === targetSignature &&
        (String(r.normalizedEmail) === email || String(r.phoneDigits) === phoneDigits)
    );
  }

  if (existingRow) {
    const existing = mapLearnerRow(existingRow);
    if (existing.status === 'removed' || existing.status === 'rejected' || existing.status === 'suspended') {
      throw new PortalStoreError(
        existing.removalReason
          ? `Votre accès a été désactivé par l’administration : ${existing.removalReason}`
          : 'Votre inscription a été désactivée ou refusée par l’administration.',
        403
      );
    }

    const nextProfile = computeMigrationProfile(isReturnMigrant, livingAbroad);
    const updatedFullName = `${firstName} ${lastName}`.trim();
    db.prepare(
      `UPDATE portal_learners
       SET firstName = ?, lastName = ?, fullName = ?, normalizedName = ?, normalizedReversed = ?, phone = ?, phoneDigits = ?, country = ?, isReturnMigrant = ?, livingAbroad = ?, hostCountry = ?, migrationProfile = ?, lastLoginAt = ?, updatedAtMs = ?
       WHERE id = ?`
    ).run(
      firstName,
      lastName,
      updatedFullName,
      normalizedName,
      normalizedReversed,
      phone,
      phoneDigits,
      country,
      isReturnMigrant ? 1 : 0,
      livingAbroad ? 1 : 0,
      hostCountry,
      nextProfile,
      nowIso,
      nowMs,
      existing.id
    );

    const updated = getLearnerById(existing.id)!;
    const token = signPortalToken({
      sub: updated.id,
      typ: 'learner',
      email: updated.email,
      name: updated.fullName,
    });
    return { learner: updated, token, recognizedExisting: true };
  }

  const id = makeId('lrn');
  const fullName = `${firstName} ${lastName}`.trim();
  const migrationProfile = computeMigrationProfile(isReturnMigrant, livingAbroad);

  db.prepare(
    `INSERT INTO portal_learners (
      id, uid, firstName, lastName, fullName, normalizedName, normalizedReversed,
      email, normalizedEmail, phone, phoneDigits, country, organization,
      isReturnMigrant, livingAbroad, hostCountry, migrationProfile,
      authProvider, status, allowedModulesJson, completedModulesJson,
      createdByAdmin, lastLoginAt, createdAtMs, updatedAtMs, createdBy
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, 'portal_form', 'pending', ?, '[]', 0, ?, ?, ?, ?)`
  ).run(
    id,
    id,
    firstName,
    lastName,
    fullName,
    normalizedName,
    normalizedReversed,
    email,
    email,
    phone,
    phoneDigits,
    country,
    isReturnMigrant ? 1 : 0,
    livingAbroad ? 1 : 0,
    hostCountry,
    migrationProfile,
    JSON.stringify(ALL_MODULES),
    nowIso,
    nowMs,
    nowMs,
    id
  );

  const created = getLearnerById(id)!;
  const token = signPortalToken({
    sub: created.id,
    typ: 'learner',
    email: created.email,
    name: created.fullName,
  });
  return { learner: created, token, recognizedExisting: false };
}

export function reconnectLearnerByName(params: {
  firstName?: string;
  lastName?: string;
  fullName?: string;
  email?: string;
}): { learner: StoredLearner; token: string } {
  const firstName = cleanStr(params.firstName, 80);
  const lastName = cleanStr(params.lastName, 80);
  const fullNameInput = cleanStr(params.fullName, 160);
  const optionalEmail = cleanStr(params.email, 180).toLowerCase();

  const combinedInput = fullNameInput || `${lastName} ${firstName}`.trim();
  const normalizedCombined = normalizeTextKey(combinedInput);
  const targetSignature = normalizeTokenSignature(combinedInput);

  if (normalizedCombined.length < 3 || (!fullNameInput && !firstName && !lastName)) {
    throw new PortalStoreError('Saisissez votre nom et votre prénom pour vous reconnecter.', 400);
  }
  if (!fullNameInput && (!lastName || (!firstName && normalizedCombined.split(' ').length < 2))) {
    throw new PortalStoreError('Saisissez votre nom et votre prénom complets pour vous reconnecter.', 400);
  }

  const keyDirect = normalizeTextKey(`${lastName} ${firstName}`);
  const keySwapped = normalizeTextKey(`${firstName} ${lastName}`);

  let matches = db
    .prepare(
      `SELECT * FROM portal_learners
       WHERE normalizedName IN (?, ?, ?) OR normalizedReversed IN (?, ?, ?)
       ORDER BY createdAtMs ASC`
    )
    .all(keyDirect, keySwapped, normalizedCombined, keyDirect, keySwapped, normalizedCombined) as Array<
    Record<string, unknown>
  >;

  if (matches.length === 0 && targetSignature) {
    const allRows = db.prepare('SELECT * FROM portal_learners ORDER BY createdAtMs ASC').all() as Array<
      Record<string, unknown>
    >;
    matches = allRows.filter((row) => {
      const sigRow = normalizeTokenSignature(String(row.fullName || `${row.firstName || ''} ${row.lastName || ''}`));
      const normRow1 = normalizeTextKey(String(row.fullName || ''));
      const normRow2 = normalizeTextKey(`${row.lastName || ''} ${row.firstName || ''}`);
      return sigRow === targetSignature || normRow1 === normalizedCombined || normRow2 === normalizedCombined;
    });
  }

  if (matches.length === 0) {
    throw new PortalStoreError(
      'Aucun compte apprenant trouvé avec ce nom et prénom. Effectuez votre première inscription.',
      404
    );
  }

  let selectedRow: Record<string, unknown> | undefined = matches[0];
  if (matches.length > 1) {
    if (!optionalEmail) {
      throw new PortalStoreError(
        'Plusieurs inscrits portent ce nom et prénom. Veuillez préciser votre adresse e-mail pour confirmer votre compte.',
        409,
        { needsEmail: true }
      );
    }
    selectedRow = matches.find((r) => String(r.normalizedEmail) === optionalEmail);
    if (!selectedRow) {
      throw new PortalStoreError('Adresse e-mail non reconnue pour ce nom et prénom.', 401, { needsEmail: true });
    }
  }

  const learner = mapLearnerRow(selectedRow);
  if (learner.status === 'removed' || learner.status === 'rejected' || learner.status === 'suspended') {
    throw new PortalStoreError(
      learner.removalReason
        ? `Votre accès a été désactivé par l’administration : ${learner.removalReason}`
        : 'Votre compte apprenant est actuellement suspendu ou retiré.',
      403
    );
  }

  const nowMs = Date.now();
  db.prepare('UPDATE portal_learners SET lastLoginAt = ?, updatedAtMs = ? WHERE id = ?').run(
    new Date(nowMs).toISOString(),
    nowMs,
    learner.id
  );
  const refreshed = getLearnerById(learner.id)!;
  const token = signPortalToken({
    sub: refreshed.id,
    typ: 'learner',
    email: refreshed.email,
    name: refreshed.fullName,
  });
  return { learner: refreshed, token };
}

export function getLearnerById(id: string): StoredLearner | null {
  const row = db.prepare('SELECT * FROM portal_learners WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapLearnerRow(row) : null;
}

export function recordLearnerProgress(learnerId: string, moduleNumber: number): StoredLearner {
  const existing = getLearnerById(learnerId);
  if (!existing) throw new PortalStoreError('Apprenant introuvable.', 404);
  const nextCompleted = Array.from(
    new Set([...(existing.completedModules || []), moduleNumber].filter((n) => n >= 1 && n <= 18))
  ).sort((a, b) => a - b);
  const nowMs = Date.now();
  db.prepare('UPDATE portal_learners SET completedModulesJson = ?, lastLoginAt = ?, updatedAtMs = ? WHERE id = ?').run(
    JSON.stringify(nextCompleted),
    new Date(nowMs).toISOString(),
    nowMs,
    learnerId
  );
  return getLearnerById(learnerId)!;
}

export function listAllLearners(): StoredLearner[] {
  const rows = db.prepare('SELECT * FROM portal_learners ORDER BY createdAtMs DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapLearnerRow);
}

export function createLearnerByAdmin(
  params: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    country?: string;
    organization?: string;
    isReturnMigrant?: boolean;
    livingAbroad?: boolean;
    hostCountry?: string;
    status?: StoredLearner['status'];
    adminNotes?: string;
  },
  actor: { uid: string; name: string }
): StoredLearner {
  const firstName = cleanStr(params.firstName, 80);
  const lastName = cleanStr(params.lastName, 80);
  const email = cleanStr(params.email, 180).toLowerCase();
  const phone = cleanStr(params.phone, 40);
  const phoneDigits = normalizePhoneDigits(phone);
  const country = cleanStr(params.country || 'Non précisé', 100);
  const organization = cleanStr(params.organization, 180);
  const isReturnMigrant = Boolean(params.isReturnMigrant);
  const livingAbroad = Boolean(params.livingAbroad);
  const hostCountry = livingAbroad ? cleanStr(params.hostCountry, 100) : '';
  const migrationProfile = computeMigrationProfile(isReturnMigrant, livingAbroad);

  if (!firstName || !lastName || (!email && !phoneDigits)) {
    throw new PortalStoreError('Nom, prénom et e-mail ou téléphone obligatoires.', 400);
  }

  const id = makeId('lrn');
  const fullName = `${firstName} ${lastName}`.trim();
  const normalizedName = normalizeTextKey(`${lastName} ${firstName}`);
  const normalizedReversed = normalizeTextKey(`${firstName} ${lastName}`);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const status = params.status || 'approved';

  db.prepare(
    `INSERT INTO portal_learners (
      id, uid, firstName, lastName, fullName, normalizedName, normalizedReversed,
      email, normalizedEmail, phone, phoneDigits, country, organization,
      isReturnMigrant, livingAbroad, hostCountry, migrationProfile,
      authProvider, status, allowedModulesJson, completedModulesJson,
      createdByAdmin, adminNotes, reviewedBy, reviewedByName, reviewedAt,
      lastLoginAt, createdAtMs, updatedAtMs, createdBy
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin_added', ?, ?, '[]', 1, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    id,
    firstName,
    lastName,
    fullName,
    normalizedName,
    normalizedReversed,
    email,
    email,
    phone,
    phoneDigits,
    country,
    organization,
    isReturnMigrant ? 1 : 0,
    livingAbroad ? 1 : 0,
    hostCountry,
    migrationProfile,
    status,
    JSON.stringify(ALL_MODULES),
    cleanStr(params.adminNotes, 500),
    actor.uid,
    cleanStr(actor.name, 120),
    nowIso,
    nowIso,
    nowMs,
    nowMs,
    actor.uid
  );

  return getLearnerById(id)!;
}

export function updateLearnerStatusByAdmin(
  learnerId: string,
  nextStatus: StoredLearner['status'],
  options: { removalReason?: string; adminNotes?: string },
  actor: { uid: string; name: string }
): StoredLearner {
  const existing = getLearnerById(learnerId);
  if (!existing) throw new PortalStoreError('Apprenant introuvable.', 404);

  const nowMs = Date.now();
  if (nextStatus === 'approved' && !existing.createdByAdmin) {
    const elapsedMs = Math.max(0, nowMs - existing.createdAtMs);
    if (elapsedMs < LEARNER_ADMIN_VALIDATABLE_AFTER_MS) {
      throw new PortalStoreError(
        'Validation bloquée avant le 5e jour : vous pouvez consulter ou annuler la demande dès maintenant, la validation sera débloquée à partir du 5e jour.',
        403
      );
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  const reason =
    nextStatus === 'rejected' || nextStatus === 'removed' || nextStatus === 'suspended'
      ? cleanStr(options.removalReason, 400)
      : '';
  const notes = options.adminNotes !== undefined ? cleanStr(options.adminNotes, 500) : existing.adminNotes || '';

  db.prepare(
    `UPDATE portal_learners
     SET status = ?, removalReason = ?, adminNotes = ?, reviewedBy = ?, reviewedByName = ?, reviewedAt = ?, updatedAtMs = ?
     WHERE id = ?`
  ).run(nextStatus, reason, notes, actor.uid, cleanStr(actor.name, 120), nowIso, nowMs, learnerId);

  return getLearnerById(learnerId)!;
}

export function updateLearnerDetailsByAdmin(
  learnerId: string,
  updates: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    country?: string;
    organization?: string;
    isReturnMigrant?: boolean;
    livingAbroad?: boolean;
    hostCountry?: string;
    allowedModules?: number[];
    adminNotes?: string;
  }
): StoredLearner {
  const existing = getLearnerById(learnerId);
  if (!existing) throw new PortalStoreError('Apprenant introuvable.', 404);

  const firstName = cleanStr(updates.firstName ?? existing.firstName, 80);
  const lastName = cleanStr(updates.lastName ?? existing.lastName, 80);
  const fullName = `${firstName} ${lastName}`.trim();
  const normalizedName = normalizeTextKey(`${lastName} ${firstName}`);
  const normalizedReversed = normalizeTextKey(`${firstName} ${lastName}`);
  const email = cleanStr(updates.email ?? existing.email, 180).toLowerCase();
  const phone = cleanStr(updates.phone ?? existing.phone, 40);
  const phoneDigits = normalizePhoneDigits(phone);
  const country = cleanStr(updates.country ?? existing.country, 100);
  const organization = cleanStr(updates.organization ?? existing.organization, 180);
  const isReturnMigrant = updates.isReturnMigrant ?? existing.isReturnMigrant;
  const livingAbroad = updates.livingAbroad ?? existing.livingAbroad;
  const hostCountry = livingAbroad ? cleanStr(updates.hostCountry ?? existing.hostCountry, 100) : '';
  const migrationProfile = computeMigrationProfile(isReturnMigrant, livingAbroad);
  const allowedModules =
    updates.allowedModules && updates.allowedModules.length > 0 ? updates.allowedModules : existing.allowedModules;
  const adminNotes = cleanStr(updates.adminNotes ?? existing.adminNotes, 500);
  const nowMs = Date.now();

  db.prepare(
    `UPDATE portal_learners
     SET firstName = ?, lastName = ?, fullName = ?, normalizedName = ?, normalizedReversed = ?,
         email = ?, normalizedEmail = ?, phone = ?, phoneDigits = ?, country = ?, organization = ?,
         isReturnMigrant = ?, livingAbroad = ?, hostCountry = ?, migrationProfile = ?,
         allowedModulesJson = ?, adminNotes = ?, updatedAtMs = ?
     WHERE id = ?`
  ).run(
    firstName,
    lastName,
    fullName,
    normalizedName,
    normalizedReversed,
    email,
    email,
    phone,
    phoneDigits,
    country,
    organization,
    isReturnMigrant ? 1 : 0,
    livingAbroad ? 1 : 0,
    hostCountry,
    migrationProfile,
    JSON.stringify(allowedModules),
    adminNotes,
    nowMs,
    learnerId
  );

  return getLearnerById(learnerId)!;
}

export function deleteLearnerByAdmin(learnerId: string): void {
  db.prepare('DELETE FROM portal_learners WHERE id = ?').run(learnerId);
  db.prepare('DELETE FROM portal_survey_responses WHERE learnerId = ?').run(learnerId);
}

// =========================================================
// DEMANDES D'ACCÈS ADMIN & CODE À 6 CHIFFRES
// =========================================================

export function submitAdminAccessRequest(params: {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  country?: string;
}): StoredAdminRequest {
  const firstName = cleanStr(params.firstName, 80);
  const lastName = cleanStr(params.lastName, 80);
  const email = cleanStr(params.email, 180).toLowerCase();
  const phone = cleanStr(params.phone, 40);
  const country = cleanStr(params.country, 100);

  if (firstName.length < 2 || lastName.length < 2) {
    throw new PortalStoreError('Veuillez indiquer votre nom et votre prénom.', 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new PortalStoreError('Veuillez indiquer une adresse e-mail valide.', 400);
  }
  if (normalizePhoneDigits(phone).length < 6) {
    throw new PortalStoreError('Veuillez indiquer un numéro de téléphone valide.', 400);
  }
  if (country.length < 2) {
    throw new PortalStoreError('Veuillez indiquer votre pays.', 400);
  }

  const nowMs = Date.now();
  const fullName = `${firstName} ${lastName}`.trim();
  const normalizedName = normalizeTextKey(`${lastName} ${firstName}`);
  const targetSignature = normalizeTokenSignature(`${firstName} ${lastName}`);

  let existing = db
    .prepare('SELECT * FROM portal_admin_requests WHERE normalizedEmail = ? OR normalizedName = ? LIMIT 1')
    .get(email, normalizedName) as Record<string, unknown> | undefined;

  if (!existing && targetSignature) {
    const allAdmins = db.prepare('SELECT * FROM portal_admin_requests ORDER BY createdAtMs DESC').all() as Array<
      Record<string, unknown>
    >;
    existing = allAdmins.find(
      (r) =>
        normalizeTokenSignature(String(r.fullName || `${r.firstName || ''} ${r.lastName || ''}`)) === targetSignature
    );
  }

  if (existing) {
    if (existing.status === 'approved') {
      throw new PortalStoreError(
        'Votre compte administrateur est déjà approuvé. Connectez-vous avec votre nom/prénom ou e-mail et votre code à 6 chiffres.',
        409
      );
    }
    db.prepare(
      `UPDATE portal_admin_requests
       SET firstName = ?, lastName = ?, fullName = ?, normalizedName = ?, email = ?, normalizedEmail = ?, phone = ?, country = ?, status = 'pending', updatedAtMs = ?
       WHERE id = ?`
    ).run(firstName, lastName, fullName, normalizedName, email, email, phone, country, nowMs, String(existing.id));
    const row = db.prepare('SELECT * FROM portal_admin_requests WHERE id = ?').get(String(existing.id)) as Record<
      string,
      unknown
    >;
    return mapAdminRequestRow(row, false);
  }

  const id = makeId('admreq');
  db.prepare(
    `INSERT INTO portal_admin_requests (
      id, firstName, lastName, fullName, normalizedName, email, normalizedEmail, phone, country,
      status, role, codeHash, codeEnc, createdAtMs, updatedAtMs
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'director', '', '', ?, ?)`
  ).run(id, firstName, lastName, fullName, normalizedName, email, email, phone, country, nowMs, nowMs);

  const row = db.prepare('SELECT * FROM portal_admin_requests WHERE id = ?').get(id) as Record<string, unknown>;
  return mapAdminRequestRow(row, false);
}

export function listAdminAccessRequests(): StoredAdminRequest[] {
  const rows = db.prepare('SELECT * FROM portal_admin_requests ORDER BY createdAtMs DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => mapAdminRequestRow(r, true));
}

export function reviewAdminAccessRequest(
  requestId: string,
  decision: 'approved' | 'rejected' | 'regenerate_code',
  actor: { uid: string; name: string },
  role: 'super_admin' | 'director' = 'director'
): StoredAdminRequest {
  const row = db.prepare('SELECT * FROM portal_admin_requests WHERE id = ?').get(requestId) as
    | Record<string, unknown>
    | undefined;
  if (!row) throw new PortalStoreError('Demande administrateur introuvable.', 404);

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (decision === 'rejected') {
    db.prepare(
      `UPDATE portal_admin_requests
       SET status = 'rejected', codeHash = '', codeEnc = '', reviewedBy = ?, reviewedByName = ?, reviewedAt = ?, updatedAtMs = ?
       WHERE id = ?`
    ).run(actor.uid, cleanStr(actor.name, 120), nowIso, nowMs, requestId);
  } else {
    const code6 = String(crypto.randomInt(100000, 1000000));
    const cHash = hashCode6(code6);
    const cEnc = encryptText(code6);
    db.prepare(
      `UPDATE portal_admin_requests
       SET status = 'approved', role = ?, codeHash = ?, codeEnc = ?, reviewedBy = ?, reviewedByName = ?, reviewedAt = ?, updatedAtMs = ?
       WHERE id = ?`
    ).run(role, cHash, cEnc, actor.uid, cleanStr(actor.name, 120), nowIso, nowMs, requestId);
  }

  const updated = db.prepare('SELECT * FROM portal_admin_requests WHERE id = ?').get(requestId) as Record<
    string,
    unknown
  >;
  return mapAdminRequestRow(updated, true);
}

export function loginAdminWithCode(params: {
  identifier?: string;
  email?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  code?: string;
}): { admin: StoredAdminRequest; token: string } {
  const rawIdentifier = cleanStr(
    params.identifier ||
      params.email ||
      params.fullName ||
      `${params.lastName || ''} ${params.firstName || ''}`,
    180
  );
  const code = cleanStr(params.code, 12).replace(/\s+/g, '');

  if (rawIdentifier.length < 3) {
    throw new PortalStoreError('Veuillez saisir votre nom & prénom ou votre adresse e-mail administrateur.', 400);
  }
  if (!/^\d{6}$/.test(code)) {
    throw new PortalStoreError('Veuillez saisir votre code d’accès à 6 chiffres.', 400);
  }

  let matchedRows: Array<Record<string, unknown>> = [];
  if (rawIdentifier.includes('@')) {
    const email = rawIdentifier.toLowerCase();
    matchedRows = db
      .prepare('SELECT * FROM portal_admin_requests WHERE normalizedEmail = ?')
      .all(email) as Array<Record<string, unknown>>;
  } else {
    const normalizedInput = normalizeTextKey(rawIdentifier);
    const targetSig = normalizeTokenSignature(rawIdentifier);
    const allAdmins = db.prepare('SELECT * FROM portal_admin_requests ORDER BY createdAtMs DESC').all() as Array<
      Record<string, unknown>
    >;
    matchedRows = allAdmins.filter((r) => {
      const f1 = normalizeTextKey(String(r.fullName || ''));
      const f2 = normalizeTextKey(`${r.lastName || ''} ${r.firstName || ''}`);
      const sig = normalizeTokenSignature(`${r.firstName || ''} ${r.lastName || ''}`);
      return (
        f1 === normalizedInput ||
        f2 === normalizedInput ||
        String(r.normalizedName || '') === normalizedInput ||
        (Boolean(targetSig) && sig === targetSig)
      );
    });
  }

  if (matchedRows.length === 0) {
    throw new PortalStoreError('Aucun compte administrateur trouvé pour ce nom ou cet e-mail.', 401);
  }

  const pendingRow = matchedRows.find((r) => r.status === 'pending');
  const approvedRows = matchedRows.filter((r) => r.status === 'approved');

  if (approvedRows.length === 0) {
    if (pendingRow) {
      throw new PortalStoreError(
        'Votre demande d’accès administrateur est toujours en attente d’approbation.',
        403
      );
    }
    throw new PortalStoreError('Accès administrateur refusé ou révoqué.', 403);
  }

  const row = approvedRows.find((r) => verifyCode6(code, String(r.codeHash || '')));
  if (!row) {
    throw new PortalStoreError('Code à 6 chiffres incorrect.', 401);
  }

  const admin = mapAdminRequestRow(row, false);
  const token = signPortalToken(
    {
      sub: admin.id,
      typ: 'admin_code',
      role: admin.role,
      email: admin.email,
      name: admin.fullName,
    },
    12 * 60 * 60 * 1000
  );
  return { admin, token };
}

export function getApprovedCodeAdminById(id: string): StoredAdminRequest | null {
  const row = db
    .prepare("SELECT * FROM portal_admin_requests WHERE id = ? AND status = 'approved'")
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapAdminRequestRow(row, false) : null;
}

export function getApprovedCodeAdminByEmail(email: string): StoredAdminRequest | null {
  const cleanEmail = cleanStr(email, 180).toLowerCase();
  if (!cleanEmail) return null;
  const row = db
    .prepare("SELECT * FROM portal_admin_requests WHERE normalizedEmail = ? AND status = 'approved'")
    .get(cleanEmail) as Record<string, unknown> | undefined;
  return row ? mapAdminRequestRow(row, false) : null;
}

// =========================================================
// FORMULAIRES D'OPINION & ÉVALUATION (SUIVI APPRENANTS)
// =========================================================

export function createOrUpdateSurvey(
  params: {
    id?: string;
    title: string;
    description?: string;
    questions: StoredSurveyQuestion[];
    published?: boolean;
  },
  actor: { uid: string; name: string }
): StoredSurvey {
  const title = cleanStr(params.title, 220);
  const description = cleanStr(params.description, 2000);
  if (title.length < 3) {
    throw new PortalStoreError('Le titre du formulaire doit contenir au moins 3 caractères.', 400);
  }
  if (!Array.isArray(params.questions) || params.questions.length === 0) {
    throw new PortalStoreError('Ajoutez au moins une question au formulaire.', 400);
  }

  const normalizedQuestions: StoredSurveyQuestion[] = params.questions.slice(0, 20).map((q, idx) => ({
    id: cleanStr(q.id || `q_${idx + 1}`, 40),
    prompt: cleanStr(q.prompt, 400),
    type: q.type === 'single_choice' || q.type === 'scale' ? q.type : 'text',
    required: q.required !== false,
    options: Array.isArray(q.options)
      ? q.options.map((o) => cleanStr(o, 160)).filter(Boolean).slice(0, 12)
      : undefined,
  }));

  if (normalizedQuestions.some((q) => q.prompt.length < 2)) {
    throw new PortalStoreError('Chaque question doit avoir un intitulé valide.', 400);
  }

  const nowMs = Date.now();
  const published = params.published !== false ? 1 : 0;

  if (params.id) {
    const existing = db.prepare('SELECT id FROM portal_surveys WHERE id = ?').get(params.id);
    if (existing) {
      db.prepare(
        'UPDATE portal_surveys SET title = ?, description = ?, questionsJson = ?, published = ?, updatedAtMs = ? WHERE id = ?'
      ).run(title, description, JSON.stringify(normalizedQuestions), published, nowMs, params.id);
      return getSurveyById(params.id)!;
    }
  }

  const id = makeId('srv');
  db.prepare(
    `INSERT INTO portal_surveys (id, title, description, questionsJson, published, createdBy, createdByName, createdAtMs, updatedAtMs)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    title,
    description,
    JSON.stringify(normalizedQuestions),
    published,
    actor.uid,
    cleanStr(actor.name, 120),
    nowMs,
    nowMs
  );
  return getSurveyById(id)!;
}

export function getSurveyById(id: string): StoredSurvey | null {
  const row = db.prepare('SELECT * FROM portal_surveys WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM portal_survey_responses WHERE surveyId = ?')
    .get(id) as { cnt: number };
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    questions: JSON.parse(String(row.questionsJson || '[]')) as StoredSurveyQuestion[],
    published: Boolean(row.published),
    createdBy: String(row.createdBy),
    createdByName: String(row.createdByName),
    createdAtMs: Number(row.createdAtMs),
    updatedAtMs: Number(row.updatedAtMs),
    responseCount: Number(countRow?.cnt || 0),
  };
}

export function listAllSurveys(): StoredSurvey[] {
  const rows = db.prepare('SELECT * FROM portal_surveys ORDER BY createdAtMs DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((row) => {
    const id = String(row.id);
    const countRow = db
      .prepare('SELECT COUNT(*) as cnt FROM portal_survey_responses WHERE surveyId = ?')
      .get(id) as { cnt: number };
    return {
      id,
      title: String(row.title),
      description: String(row.description || ''),
      questions: JSON.parse(String(row.questionsJson || '[]')) as StoredSurveyQuestion[],
      published: Boolean(row.published),
      createdBy: String(row.createdBy),
      createdByName: String(row.createdByName),
      createdAtMs: Number(row.createdAtMs),
      updatedAtMs: Number(row.updatedAtMs),
      responseCount: Number(countRow?.cnt || 0),
    };
  });
}

export function toggleSurveyPublished(surveyId: string, published: boolean): StoredSurvey {
  const existing = getSurveyById(surveyId);
  if (!existing) throw new PortalStoreError('Formulaire introuvable.', 404);
  db.prepare('UPDATE portal_surveys SET published = ?, updatedAtMs = ? WHERE id = ?').run(
    published ? 1 : 0,
    Date.now(),
    surveyId
  );
  return getSurveyById(surveyId)!;
}

export function deleteSurveyById(surveyId: string): void {
  db.prepare('DELETE FROM portal_surveys WHERE id = ?').run(surveyId);
  db.prepare('DELETE FROM portal_survey_responses WHERE surveyId = ?').run(surveyId);
}

export function getPendingSurveysForLearner(learnerId: string): StoredSurvey[] {
  const rows = db
    .prepare(
      `SELECT s.* FROM portal_surveys s
       WHERE s.published = 1
         AND NOT EXISTS (
           SELECT 1 FROM portal_survey_responses r WHERE r.surveyId = s.id AND r.learnerId = ?
         )
       ORDER BY s.createdAtMs ASC`
    )
    .all(learnerId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    questions: JSON.parse(String(row.questionsJson || '[]')) as StoredSurveyQuestion[],
    published: true,
    createdBy: String(row.createdBy),
    createdByName: String(row.createdByName),
    createdAtMs: Number(row.createdAtMs),
    updatedAtMs: Number(row.updatedAtMs),
  }));
}

export function submitLearnerSurveyResponse(
  surveyId: string,
  learnerId: string,
  answersInput: Array<{ questionId: string; answer: string }>
): StoredSurveyResponse {
  const survey = getSurveyById(surveyId);
  if (!survey || !survey.published) {
    throw new PortalStoreError('Ce formulaire n’est plus disponible.', 404);
  }
  const learner = getLearnerById(learnerId);
  if (!learner) {
    throw new PortalStoreError('Apprenant introuvable.', 404);
  }

  const existing = db
    .prepare('SELECT * FROM portal_survey_responses WHERE surveyId = ? AND learnerId = ? LIMIT 1')
    .get(surveyId, learnerId) as Record<string, unknown> | undefined;
  if (existing) {
    return {
      id: String(existing.id),
      surveyId: String(existing.surveyId),
      surveyTitle: String(existing.surveyTitle),
      learnerId: String(existing.learnerId),
      learnerName: String(existing.learnerName),
      learnerEmail: String(existing.learnerEmail),
      learnerPhone: String(existing.learnerPhone),
      learnerCountry: String(existing.learnerCountry),
      migrationProfile: existing.migrationProfile as MigrationProfile,
      answers: JSON.parse(String(existing.answersJson || '[]')),
      submittedAtMs: Number(existing.submittedAtMs),
    };
  }

  const answerMap = new Map<string, string>();
  for (const item of answersInput || []) {
    answerMap.set(cleanStr(item.questionId, 40), cleanStr(item.answer, 3000));
  }

  const validatedAnswers: Array<{ questionId: string; prompt: string; answer: string }> = [];
  for (const q of survey.questions) {
    const val = answerMap.get(q.id) || '';
    if (q.required && val.length === 0) {
      throw new PortalStoreError(`Veuillez répondre à la question obligatoire : « ${q.prompt} »`, 400);
    }
    validatedAnswers.push({ questionId: q.id, prompt: q.prompt, answer: val });
  }

  const id = makeId('sresp');
  const nowMs = Date.now();
  db.prepare(
    `INSERT INTO portal_survey_responses (
      id, surveyId, surveyTitle, learnerId, learnerName, learnerEmail, learnerPhone,
      learnerCountry, migrationProfile, answersJson, submittedAtMs
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    survey.id,
    survey.title,
    learner.id,
    learner.fullName,
    learner.email,
    learner.phone,
    learner.country,
    learner.migrationProfile,
    JSON.stringify(validatedAnswers),
    nowMs
  );

  return {
    id,
    surveyId: survey.id,
    surveyTitle: survey.title,
    learnerId: learner.id,
    learnerName: learner.fullName,
    learnerEmail: learner.email,
    learnerPhone: learner.phone,
    learnerCountry: learner.country,
    migrationProfile: learner.migrationProfile,
    answers: validatedAnswers,
    submittedAtMs: nowMs,
  };
}

export function listSurveyResponses(surveyId?: string): StoredSurveyResponse[] {
  const rows = surveyId
    ? (db
        .prepare('SELECT * FROM portal_survey_responses WHERE surveyId = ? ORDER BY submittedAtMs DESC')
        .all(surveyId) as Array<Record<string, unknown>>)
    : (db.prepare('SELECT * FROM portal_survey_responses ORDER BY submittedAtMs DESC').all() as Array<
        Record<string, unknown>
      >);

  return rows.map((row) => ({
    id: String(row.id),
    surveyId: String(row.surveyId),
    surveyTitle: String(row.surveyTitle),
    learnerId: String(row.learnerId),
    learnerName: String(row.learnerName),
    learnerEmail: String(row.learnerEmail),
    learnerPhone: String(row.learnerPhone),
    learnerCountry: String(row.learnerCountry),
    migrationProfile: (row.migrationProfile as MigrationProfile) || 'non_migrant',
    answers: JSON.parse(String(row.answersJson || '[]')),
    submittedAtMs: Number(row.submittedAtMs),
  }));
}
