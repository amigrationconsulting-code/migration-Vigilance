import { LearnerEnrollment, MigrationProfileType } from '../types/domain';

export const LEARNER_TRIAL_DURATION_MS = 5 * 24 * 60 * 60 * 1000; // 5 jours (120h)
export const LEARNER_ADMIN_VALIDATABLE_AFTER_MS = 4 * 24 * 60 * 60 * 1000; // Dès le 5e jour (96h écoulées)

export type LearnerAccessMode =
  | 'none'
  | 'approved'
  | 'trial_active'
  | 'trial_expired'
  | 'removed'
  | 'suspended'
  | 'rejected';

export interface LearnerAccessEvaluation {
  hasAccess: boolean;
  accessMode: LearnerAccessMode;
  createdAtMs: number | null;
  trialExpiresAtMs: number | null;
  elapsedMs: number;
  currentDayNumber: number;
  canAdminValidate: boolean;
  untilValidatableMs: number;
  untilValidatableLabel: string;
  remainingMs: number;
  remainingHours: number;
  remainingLabel: string;
}

function parseTimestampToMs(raw: unknown): number | null {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof raw === 'object') {
    const obj = raw as {
      toMillis?: () => number;
      toDate?: () => Date;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof obj.toMillis === 'function') {
      const ms = obj.toMillis();
      return Number.isFinite(ms) ? ms : null;
    }
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return d && !Number.isNaN(d.getTime()) ? d.getTime() : null;
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000 + Math.floor((obj.nanoseconds || 0) / 1_000_000);
    }
  }
  return null;
}

export function getLearnerCreatedAtMs(
  learner: LearnerEnrollment | null | undefined,
  fallbackNowMs = Date.now()
): number | null {
  if (!learner) return null;
  if (typeof learner.createdAtMs === 'number' && Number.isFinite(learner.createdAtMs) && learner.createdAtMs > 0) {
    return learner.createdAtMs;
  }
  const fromCreatedAt = parseTimestampToMs(learner.createdAt);
  if (fromCreatedAt !== null) return fromCreatedAt;

  if (learner.createdAt) {
    const fromLastLogin = parseTimestampToMs(learner.lastLoginAt);
    if (fromLastLogin !== null) return fromLastLogin;
    return fallbackNowMs;
  }

  return parseTimestampToMs(learner.lastLoginAt);
}

export function formatDurationCompact(ms: number): string {
  if (ms <= 0) return '0 min';
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    if (remHours === 0) return `${days}j`;
    return `${days}j ${remHours}h`;
  }
  if (hours <= 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}min`;
}

/**
 * Règle de validation 5 jours :
 * - À l'inscription, l'apprenant accède automatiquement pendant 5 jours (120h).
 * - Pendant les 4 premiers jours (< 96h), les administrateurs peuvent voir et annuler/refuser la demande,
 *   mais NE PEUVENT PAS encore la valider.
 * - À partir du 5e jour (>= 96h), la demande devient validable par un administrateur.
 * - Au-delà de 5 jours (>= 120h), si non validé, l'apprenant doit attendre la validation admin pour continuer.
 */
export function evaluateLearnerAccess(
  learner: LearnerEnrollment | null | undefined,
  nowMs = Date.now()
): LearnerAccessEvaluation {
  if (!learner) {
    return {
      hasAccess: false,
      accessMode: 'none',
      createdAtMs: null,
      trialExpiresAtMs: null,
      elapsedMs: 0,
      currentDayNumber: 0,
      canAdminValidate: false,
      untilValidatableMs: LEARNER_ADMIN_VALIDATABLE_AFTER_MS,
      untilValidatableLabel: formatDurationCompact(LEARNER_ADMIN_VALIDATABLE_AFTER_MS),
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: '0 min',
    };
  }

  const createdAtMs = getLearnerCreatedAtMs(learner, nowMs);
  const elapsedMs = createdAtMs !== null ? Math.max(0, nowMs - createdAtMs) : 0;
  const currentDayNumber = createdAtMs !== null ? Math.floor(elapsedMs / (24 * 60 * 60 * 1000)) + 1 : 1;
  const untilValidatableMs = Math.max(0, LEARNER_ADMIN_VALIDATABLE_AFTER_MS - elapsedMs);
  const canAdminValidate = Boolean(learner.createdByAdmin) || elapsedMs >= LEARNER_ADMIN_VALIDATABLE_AFTER_MS;

  if (learner.status === 'approved') {
    return {
      hasAccess: true,
      accessMode: 'approved',
      createdAtMs,
      trialExpiresAtMs: null,
      elapsedMs,
      currentDayNumber,
      canAdminValidate: true,
      untilValidatableMs: 0,
      untilValidatableLabel: '0 min',
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: 'Illimité',
    };
  }

  if (
    learner.status === 'removed' ||
    learner.status === 'suspended' ||
    learner.status === 'rejected'
  ) {
    return {
      hasAccess: false,
      accessMode: learner.status,
      createdAtMs,
      trialExpiresAtMs: null,
      elapsedMs,
      currentDayNumber,
      canAdminValidate,
      untilValidatableMs,
      untilValidatableLabel: formatDurationCompact(untilValidatableMs),
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: '0 min',
    };
  }

  if (createdAtMs === null) {
    return {
      hasAccess: false,
      accessMode: 'trial_expired',
      createdAtMs: null,
      trialExpiresAtMs: null,
      elapsedMs: 0,
      currentDayNumber: 1,
      canAdminValidate: false,
      untilValidatableMs: LEARNER_ADMIN_VALIDATABLE_AFTER_MS,
      untilValidatableLabel: formatDurationCompact(LEARNER_ADMIN_VALIDATABLE_AFTER_MS),
      remainingMs: 0,
      remainingHours: 0,
      remainingLabel: '0 min',
    };
  }

  const trialExpiresAtMs = createdAtMs + LEARNER_TRIAL_DURATION_MS;
  const remainingMs = Math.max(0, trialExpiresAtMs - nowMs);
  const isTrialActive = remainingMs > 0;

  return {
    hasAccess: isTrialActive,
    accessMode: isTrialActive ? 'trial_active' : 'trial_expired',
    createdAtMs,
    trialExpiresAtMs,
    elapsedMs,
    currentDayNumber,
    canAdminValidate,
    untilValidatableMs,
    untilValidatableLabel: formatDurationCompact(untilValidatableMs),
    remainingMs,
    remainingHours: isTrialActive ? Math.ceil(remainingMs / 3_600_000) : 0,
    remainingLabel: formatDurationCompact(remainingMs),
  };
}

export function deriveMigrationProfile(
  isReturnMigrant?: boolean,
  livingAbroad?: boolean
): MigrationProfileType {
  if (isReturnMigrant) return 'migrant_retour';
  if (livingAbroad) return 'migrant_hors_pays';
  return 'non_migrant';
}

export function getMigrationProfileLabel(learner: Pick<LearnerEnrollment, 'migrationProfile' | 'isReturnMigrant' | 'livingAbroad'>): string {
  const profile =
    learner.migrationProfile ||
    deriveMigrationProfile(learner.isReturnMigrant, learner.livingAbroad);
  switch (profile) {
    case 'migrant_retour':
      return 'Migrant de retour';
    case 'migrant_hors_pays':
      return 'Migrant vivant hors de son pays';
    case 'non_migrant':
    default:
      return 'Non migration';
  }
}
