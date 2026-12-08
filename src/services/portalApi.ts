import { auth } from '../firebase';
import {
  AdminAccessRequest,
  LearnerEnrollment,
  LearnerStatus,
  SurveyQuestion,
  SurveyResponseRecord,
  TrainingSurvey,
} from '../types/domain';

const LEARNER_TOKEN_KEY = 'mv_learner_portal_token_v1';
const ADMIN_CODE_TOKEN_KEY = 'mv_admin_code_portal_token_v1';

export function getSavedLearnerToken(): string | null {
  try {
    return window.localStorage.getItem(LEARNER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSavedLearnerToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(LEARNER_TOKEN_KEY, token);
    else window.localStorage.removeItem(LEARNER_TOKEN_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function getSavedAdminCodeToken(): string | null {
  try {
    return window.sessionStorage.getItem(ADMIN_CODE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSavedAdminCodeToken(token: string | null): void {
  try {
    if (token) window.sessionStorage.setItem(ADMIN_CODE_TOKEN_KEY, token);
    else window.sessionStorage.removeItem(ADMIN_CODE_TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function getAdminAuthHeader(): Promise<string> {
  const fbUser = auth.currentUser;
  if (fbUser) {
    const idToken = await fbUser.getIdToken();
    return `Bearer ${idToken}`;
  }
  const codeToken = getSavedAdminCodeToken();
  if (codeToken) {
    return `Bearer ${codeToken}`;
  }
  throw new Error('Session administrateur requise.');
}

async function parseJsonResponse<T>(resp: Response): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as T & {
    error?: string;
    needsEmail?: boolean;
  };
  if (!resp.ok) {
    const err = new Error(data.error || `Erreur serveur (${resp.status})`) as Error & {
      status?: number;
      needsEmail?: boolean;
    };
    err.status = resp.status;
    err.needsEmail = Boolean(data.needsEmail);
    throw err;
  }
  return data;
}

// =========================================================
// APPRENANTS (INSCRIPTION UNIQUE & RECONNEXION NOM+PRENOM)
// =========================================================

export async function registerLearnerPortal(params: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  isReturnMigrant: boolean;
  livingAbroad: boolean;
  hostCountry?: string;
}): Promise<{ learner: LearnerEnrollment; token: string; recognizedExisting: boolean }> {
  const resp = await fetch('/api/portal/learners/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{
    learner: LearnerEnrollment;
    token: string;
    recognizedExisting: boolean;
  }>(resp);
  setSavedLearnerToken(data.token);
  return data;
}

export async function reconnectLearnerPortal(params: {
  firstName?: string;
  lastName?: string;
  fullName?: string;
  email?: string;
}): Promise<{ learner: LearnerEnrollment; token: string }> {
  const resp = await fetch('/api/portal/learners/reconnect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ learner: LearnerEnrollment; token: string }>(resp);
  setSavedLearnerToken(data.token);
  return data;
}

export async function restoreLearnerSession(): Promise<LearnerEnrollment | null> {
  const token = getSavedLearnerToken();
  if (!token) return null;
  const resp = await fetch('/api/portal/learners/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 404) {
      setSavedLearnerToken(null);
    }
    return null;
  }
  const data = (await resp.json()) as { learner?: LearnerEnrollment };
  return data.learner || null;
}

export async function recordPortalLearnerModuleProgress(
  moduleNumber: number
): Promise<LearnerEnrollment | null> {
  const token = getSavedLearnerToken();
  if (!token) return null;
  const resp = await fetch('/api/portal/learners/progress', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ moduleNumber }),
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as { learner?: LearnerEnrollment };
  return data.learner || null;
}

export async function fetchPendingSurveysForLearner(): Promise<TrainingSurvey[]> {
  const token = getSavedLearnerToken();
  if (!token) return [];
  const resp = await fetch('/api/portal/learners/surveys/pending', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { surveys?: TrainingSurvey[] };
  return data.surveys || [];
}

export async function submitLearnerSurveyAnswers(
  surveyId: string,
  answers: Array<{ questionId: string; answer: string }>
): Promise<SurveyResponseRecord> {
  const token = getSavedLearnerToken();
  if (!token) throw new Error('Session apprenant expirée.');
  const resp = await fetch(`/api/portal/surveys/${encodeURIComponent(surveyId)}/respond`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ answers }),
  });
  const data = await parseJsonResponse<{ response: SurveyResponseRecord }>(resp);
  return data.response;
}

// =========================================================
// ESPACE ADMIN (DEMANDE D'ACCÈS & CODE À 6 CHIFFRES)
// =========================================================

export async function submitAdminAccessRequestPortal(params: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
}): Promise<AdminAccessRequest> {
  const resp = await fetch('/api/portal/admins/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ request: AdminAccessRequest }>(resp);
  return data.request;
}

export async function loginAdminWithCodePortal(params: {
  identifier?: string;
  email?: string;
  code: string;
}): Promise<{ admin: AdminAccessRequest; token: string }> {
  const resp = await fetch('/api/portal/admins/login-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ admin: AdminAccessRequest; token: string }>(resp);
  setSavedAdminCodeToken(data.token);
  return data;
}

export interface PortalAdminCodeSession {
  id: string;
  email: string;
  fullName: string;
  role: 'super_admin' | 'director';
}

export async function restoreAdminCodeSession(): Promise<PortalAdminCodeSession | null> {
  const token = getSavedAdminCodeToken();
  if (!token) return null;
  const resp = await fetch('/api/portal/admins/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    setSavedAdminCodeToken(null);
    return null;
  }
  const data = (await resp.json()) as {
    admin?: {
      uid?: string;
      id?: string;
      email: string;
      name?: string;
      fullName?: string;
      role: 'super_admin' | 'director';
    };
  };
  if (!data.admin) return null;
  return {
    id: data.admin.uid || data.admin.id || '',
    email: data.admin.email,
    fullName: data.admin.name || data.admin.fullName || data.admin.email,
    role: data.admin.role,
  };
}

// =========================================================
// ADMIN CONSOLE API (APPRENANTS, DEMANDES, SONDAGES)
// =========================================================

export async function fetchPortalAdminLearners(): Promise<LearnerEnrollment[]> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch('/api/portal/admin/learners', {
    headers: { Authorization: authHeader },
  });
  const data = await parseJsonResponse<{ learners: LearnerEnrollment[] }>(resp);
  return data.learners;
}

export async function addPortalAdminLearner(params: {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  country?: string;
  organization?: string;
  isReturnMigrant?: boolean;
  livingAbroad?: boolean;
  hostCountry?: string;
  status?: LearnerStatus;
  adminNotes?: string;
}): Promise<LearnerEnrollment> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch('/api/portal/admin/learners', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ learner: LearnerEnrollment }>(resp);
  return data.learner;
}

export async function updatePortalAdminLearnerStatus(
  learnerId: string,
  status: LearnerStatus,
  options?: { removalReason?: string; adminNotes?: string }
): Promise<LearnerEnrollment> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch(`/api/portal/admin/learners/${encodeURIComponent(learnerId)}/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ status, ...(options || {}) }),
  });
  const data = await parseJsonResponse<{ learner: LearnerEnrollment }>(resp);
  return data.learner;
}

export async function updatePortalAdminLearnerDetails(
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
): Promise<LearnerEnrollment> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch(`/api/portal/admin/learners/${encodeURIComponent(learnerId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(updates),
  });
  const data = await parseJsonResponse<{ learner: LearnerEnrollment }>(resp);
  return data.learner;
}

export async function deletePortalAdminLearner(learnerId: string): Promise<void> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch(`/api/portal/admin/learners/${encodeURIComponent(learnerId)}`, {
    method: 'DELETE',
    headers: { Authorization: authHeader },
  });
  await parseJsonResponse<{ ok: boolean }>(resp);
}

export async function fetchPortalAdminRequests(): Promise<AdminAccessRequest[]> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch('/api/portal/admin/requests', {
    headers: { Authorization: authHeader },
  });
  const data = await parseJsonResponse<{ requests: AdminAccessRequest[] }>(resp);
  return data.requests;
}

export async function reviewPortalAdminRequest(
  requestId: string,
  decision: 'approved' | 'rejected' | 'regenerate_code',
  role: 'super_admin' | 'director' = 'director'
): Promise<AdminAccessRequest> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch(`/api/portal/admin/requests/${encodeURIComponent(requestId)}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ decision, role }),
  });
  const data = await parseJsonResponse<{ request: AdminAccessRequest }>(resp);
  return data.request;
}

export async function fetchPortalAdminSurveys(): Promise<{
  surveys: TrainingSurvey[];
  responses: SurveyResponseRecord[];
}> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch('/api/portal/admin/surveys', {
    headers: { Authorization: authHeader },
  });
  return parseJsonResponse<{ surveys: TrainingSurvey[]; responses: SurveyResponseRecord[] }>(resp);
}

export async function savePortalAdminSurvey(params: {
  id?: string;
  title: string;
  description?: string;
  questions: SurveyQuestion[];
  published?: boolean;
}): Promise<TrainingSurvey> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch('/api/portal/admin/surveys', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ survey: TrainingSurvey }>(resp);
  return data.survey;
}

export async function togglePortalAdminSurveyPublished(
  surveyId: string,
  published: boolean
): Promise<TrainingSurvey> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch(`/api/portal/admin/surveys/${encodeURIComponent(surveyId)}/publish`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ published }),
  });
  const data = await parseJsonResponse<{ survey: TrainingSurvey }>(resp);
  return data.survey;
}

export async function deletePortalAdminSurvey(surveyId: string): Promise<void> {
  const authHeader = await getAdminAuthHeader();
  const resp = await fetch(`/api/portal/admin/surveys/${encodeURIComponent(surveyId)}`, {
    method: 'DELETE',
    headers: { Authorization: authHeader },
  });
  await parseJsonResponse<{ ok: boolean }>(resp);
}
