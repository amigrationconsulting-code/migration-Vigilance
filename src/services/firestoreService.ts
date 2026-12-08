import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { auth, db, storage, handleFirestoreError, OperationType } from '../firebase';
import { evaluateLearnerAccess } from '../utils/learnerAccess';
import {
  AgentInvitation,
  AiAnalysisRecord,
  AuditLogEntry,
  AutomatedVerificationReport,
  DocumentRecord,
  InstitutionalAlert,
  InternalNotification,
  LocationNode,
  MigrationOffer,
  MigrationProcedure,
  MigrationReport,
  OrganizationRecord,
  PartnerOrganization,
  ProtectionCase,
  ReferralRecord,
  ReportHistoryEntry,
  RiskCategory,
  RoleCode,
  SuspiciousContent,
  SystemSettings,
  UserPrivateInfo,
  UserProfile,
  VerificationCase,
  VerificationSource,
  DossierRecord,
  ArchiveRecord,
  ActualiteRecord,
  CustomIndicatorRecord,
  MultichannelAnalysisOutput,
  TrainingModuleRecord,
  TrainingResourceRecord,
  TrainingExerciseRecord,
  DossierCategoryId,
  LearnerAuthProvider,
  LearnerClaim,
  LearnerEnrollment,
  LearnerStatus,
} from '../types/domain';
import {
  canAccessConfidentialDocs,
  canAccessProtection,
  canAccessRestrictedDocs,
  canManageAlerts,
  canReadRawReports,
  ROLE_DEFINITIONS,
} from './rbac';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'akabeugrejean@gmail.com';
export const PREAUTHORIZED_ADMIN_EMAILS: readonly string[] = [
  'akabeugrejean@gmail.com',
  'a.beugrejean@gmail.com',
];

export function makeId(prefix = 'rec'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function truncateStr(val: string | undefined, max: number): string {
  if (!val) return '';
  return val.trim().slice(0, max);
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean as T;
}

export async function generateNextReference(
  collectionName: string,
  prefix: 'MV-SIG' | 'MV-FC' | 'MV-ALT' | 'MV-PRO' | 'MV-DOS'
): Promise<string> {
  const year = new Date().getFullYear();
  try {
    const snap = await getCountFromServer(collection(db, collectionName));
    const nextNum = snap.data().count + 1;
    return `${prefix}-${year}-${String(nextNum).padStart(4, '0')}`;
  } catch {
    const fallbackNum = Math.floor(1000 + Math.random() * 8999);
    return `${prefix}-${year}-${fallbackNum}`;
  }
}

export async function writeAuditLog(params: {
  actionType: string;
  targetCollection: string;
  targetId: string;
  targetLabel?: string;
  previousValue?: string;
  newValue?: string;
  justification?: string;
  userRole?: string;
  userName?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const logId = makeId('log');
  try {
    await setDoc(
      doc(db, 'auditLogs', logId),
      stripUndefined({
        userId: user.uid,
        userEmail: truncateStr(user.email || '', 180),
        userName: truncateStr(params.userName || user.displayName || user.email || 'Agent', 120),
        userRole: truncateStr(params.userRole || 'agent', 60),
        actionType: truncateStr(params.actionType, 80),
        targetCollection: truncateStr(params.targetCollection, 80),
        targetId: truncateStr(params.targetId, 128),
        targetLabel: params.targetLabel ? truncateStr(params.targetLabel, 200) : undefined,
        previousValue: params.previousValue ? truncateStr(params.previousValue, 1000) : undefined,
        newValue: params.newValue ? truncateStr(params.newValue, 1000) : undefined,
        justification: params.justification ? truncateStr(params.justification, 500) : undefined,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Journalisation audit non bloquante échouée:', err);
  }
}

export async function createInternalNotification(params: {
  title: string;
  message: string;
  eventType: string;
  recipientId?: string;
  targetRole?: string;
  linkModule?: string;
  linkRecordId?: string;
  priority?: 'normale' | 'haute' | 'urgente';
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const notifId = makeId('notif');
  try {
    await setDoc(
      doc(db, 'notifications', notifId),
      stripUndefined({
        title: truncateStr(params.title, 180),
        message: truncateStr(params.message, 600),
        eventType: truncateStr(params.eventType, 80),
        recipientId: params.recipientId ? truncateStr(params.recipientId, 128) : undefined,
        targetRole: params.targetRole ? truncateStr(params.targetRole, 60) : undefined,
        linkModule: params.linkModule ? truncateStr(params.linkModule, 60) : undefined,
        linkRecordId: params.linkRecordId ? truncateStr(params.linkRecordId, 128) : undefined,
        priority: params.priority || 'normale',
        read: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Notification interne non bloquante échouée:', err);
  }
}

// =========================================================
// AUTHENTICATION & INVITATION ACTIVATION
// =========================================================

export async function resolveOrActivateAgentProfile(): Promise<{
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  deniedReason?: string;
}> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    return { profile: null, privateInfo: null, deniedReason: 'Aucune session authentifiée.' };
  }

  if (!user.emailVerified) {
    return {
      profile: null,
      privateInfo: null,
      deniedReason: 'Adresse e-mail non vérifiée. Veuillez confirmer votre adresse e-mail avant d’accéder au système.',
    };
  }

  const emailLower = user.email.toLowerCase();
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  let profileSnap;
  try {
    profileSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  if (profileSnap.exists()) {
    const profile = { id: profileSnap.id, ...(profileSnap.data() as Omit<UserProfile, 'id'>) };
    const isPreauthorizedAdmin = PREAUTHORIZED_ADMIN_EMAILS.includes(emailLower);

    if (!isPreauthorizedAdmin && !profile.invitationId) {
      return {
        profile: null,
        privateInfo: null,
        deniedReason:
          'Accès refusé : cet espace est strictement réservé aux administrateurs autorisés et agents officiellement invités.',
      };
    }

    if (isPreauthorizedAdmin && (profile.role !== 'super_admin' || profile.status !== 'active')) {
      const superMeta = ROLE_DEFINITIONS.super_admin;
      try {
        await updateDoc(userRef, {
          role: 'super_admin',
          status: 'active',
          permissions: superMeta.permissions,
          updatedAt: serverTimestamp(),
        });
        profile.role = 'super_admin';
        profile.status = 'active';
        profile.permissions = superMeta.permissions;
      } catch {
        // Ignore non-fatal sync error if bootstrapped rule already grants full access
      }
    }

    if (profile.status !== 'active') {
      return {
        profile,
        privateInfo: null,
        deniedReason:
          profile.status === 'suspended'
            ? 'Votre compte agent est temporairement suspendu par l’administration.'
            : 'Votre compte agent est désactivé.',
      };
    }

    let privateInfo: UserPrivateInfo | null = null;
    try {
      const privSnap = await getDoc(privateRef);
      if (privSnap.exists()) {
        privateInfo = privSnap.data() as UserPrivateInfo;
      } else {
        const newPriv: UserPrivateInfo = {
          uid: user.uid,
          email: emailLower,
          mfaEnabled: false,
          emailVerified: user.emailVerified,
          lastLoginAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(privateRef, newPriv);
        privateInfo = newPriv;
      }
      await updateDoc(privateRef, {
        lastLoginAt: new Date().toISOString(),
        emailVerified: user.emailVerified,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore non-critical private info update error
    }

    return { profile, privateInfo };
  }

  // First login: check if pre-authorized admin or valid pending invitation
  if (PREAUTHORIZED_ADMIN_EMAILS.includes(emailLower)) {
    const roleMeta = ROLE_DEFINITIONS.super_admin;
    const newProfile = {
      uid: user.uid,
      displayName: truncateStr(user.displayName || 'Super Administrateur', 120),
      role: 'super_admin' as RoleCode,
      unit: roleMeta.defaultUnit,
      status: 'active' as const,
      permissions: roleMeta.permissions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const newPrivate = {
      uid: user.uid,
      email: emailLower,
      mfaEnabled: false,
      emailVerified: user.emailVerified,
      lastLoginAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    };
    try {
      const batch = writeBatch(db);
      batch.set(userRef, newProfile);
      batch.set(privateRef, newPrivate);
      await batch.commit();
      await writeAuditLog({
        actionType: 'CONNEXION_INITIALE_ADMIN',
        targetCollection: 'users',
        targetId: user.uid,
        targetLabel: emailLower,
        newValue: 'super_admin (active)',
        userRole: 'super_admin',
        userName: newProfile.displayName,
      });
      return {
        profile: { id: user.uid, ...newProfile },
        privateInfo: newPrivate,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  }

  // Check pending invitation for this email
  try {
    const invQ = query(
      collection(db, 'invitations'),
      where('email', '==', emailLower),
      limit(10)
    );
    const invSnap = await getDocs(invQ);
    const invDoc = invSnap.docs.find((d) => (d.data() as AgentInvitation).status === 'pending');
    if (!invDoc) {
      return {
        profile: null,
        privateInfo: null,
        deniedReason:
          'Accès refusé : l’inscription publique est désactivée. Aucun compte actif ou invitation valide n’est associé à cette adresse e-mail.',
      };
    }

    const invData = invDoc.data() as Omit<AgentInvitation, 'id'>;
    const roleMeta = ROLE_DEFINITIONS[invData.role];

    const newProfile = {
      uid: user.uid,
      displayName: truncateStr(user.displayName || invData.displayName, 120),
      role: invData.role,
      unit: truncateStr(invData.unit, 120),
      status: 'active' as const,
      permissions: roleMeta.permissions,
      invitationId: invDoc.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const newPrivate = {
      uid: user.uid,
      email: emailLower,
      mfaEnabled: false,
      emailVerified: user.emailVerified,
      lastLoginAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newProfile);
    batch.set(privateRef, newPrivate);
    batch.update(doc(db, 'invitations', invDoc.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await writeAuditLog({
      actionType: 'ACTIVATION_COMPTE_INVITE',
      targetCollection: 'users',
      targetId: user.uid,
      targetLabel: emailLower,
      newValue: `${invData.role} (${invData.unit})`,
      userRole: invData.role,
      userName: newProfile.displayName,
    });

    return {
      profile: { id: user.uid, ...newProfile },
      privateInfo: newPrivate,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'invitations');
  }
}

// =========================================================
// GENERIC SCOPED QUERIES & MUTATIONS
// =========================================================

export async function fetchAgentsList(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateAgentAccount(
  targetUid: string,
  updates: Partial<Pick<UserProfile, 'role' | 'unit' | 'status' | 'displayName' | 'permissions'>>,
  actor: UserProfile
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      ...stripUndefined(updates),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: 'MODIFICATION_COMPTE_AGENT',
      targetCollection: 'users',
      targetId: targetUid,
      newValue: JSON.stringify(updates).slice(0, 900),
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function createAgentInvitation(
  payload: { email: string; displayName: string; role: RoleCode; unit: string },
  actor: UserProfile
): Promise<string> {
  const id = makeId('inv');
  const emailLower = payload.email.trim().toLowerCase();
  try {
    await setDoc(doc(db, 'invitations', id), {
      email: truncateStr(emailLower, 180),
      displayName: truncateStr(payload.displayName, 120),
      role: payload.role,
      unit: truncateStr(payload.unit, 120),
      status: 'pending',
      invitedBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: 'CREATION_INVITATION_AGENT',
      targetCollection: 'invitations',
      targetId: id,
      targetLabel: emailLower,
      newValue: `${payload.role} — ${payload.unit}`,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invitations/${id}`);
  }
}

export async function fetchInvitations(): Promise<AgentInvitation[]> {
  try {
    const q = query(collection(db, 'invitations'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AgentInvitation, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invitations');
  }
}

export async function revokeInvitation(invId: string, actor: UserProfile): Promise<void> {
  try {
    await updateDoc(doc(db, 'invitations', invId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: 'REVOCATION_INVITATION',
      targetCollection: 'invitations',
      targetId: invId,
      newValue: 'revoked',
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invitations/${invId}`);
  }
}

// =========================================================
// REPORTS (SIGNALEMENTS)
// =========================================================

export async function fetchReports(role: RoleCode, uid: string): Promise<MigrationReport[]> {
  try {
    const q = !canReadRawReports(role)
      ? query(collection(db, 'reports'), where('createdBy', '==', uid), limit(200))
      : query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MigrationReport, 'id'>) }))
      .sort((a, b) => (b.receivedAt || '').localeCompare(a.receivedAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function createReport(
  data: Omit<MigrationReport, 'id' | 'referenceNumber' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<{ id: string; referenceNumber: string }> {
  const id = makeId('rep');
  const referenceNumber = await generateNextReference('reports', 'MV-SIG');
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'reports', id),
      stripUndefined({
        ...data,
        referenceNumber,
        description: truncateStr(data.description, 5000),
        reporterName: data.reporterName ? truncateStr(data.reporterName, 120) : undefined,
        reporterContact: data.reporterContact ? truncateStr(data.reporterContact, 160) : undefined,
        organizationName: data.organizationName ? truncateStr(data.organizationName, 180) : undefined,
        entityImplicated: data.entityImplicated ? truncateStr(data.entityImplicated, 180) : undefined,
        url: data.url ? truncateStr(data.url, 500) : undefined,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    batch.set(doc(db, 'reports', id, 'history', makeId('hist')), {
      action: 'Création du signalement',
      actorId: actor.uid,
      actorName: truncateStr(actor.displayName, 120),
      details: `Signalement ${referenceNumber} enregistré (${data.riskType} — ${data.region}).`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    await writeAuditLog({
      actionType: 'CREATION_SIGNALEMENT',
      targetCollection: 'reports',
      targetId: id,
      targetLabel: referenceNumber,
      newValue: `${data.riskType} (${data.urgency})`,
      userRole: actor.role,
      userName: actor.displayName,
    });

    await createInternalNotification({
      title: `Nouveau signalement ${referenceNumber}`,
      message: `${data.riskType} signalé à ${data.locality} (${data.region}). Urgence : ${data.urgency}.`,
      eventType: data.urgency === 'critique' ? 'dossier_urgent' : 'nouveau_signalement',
      targetRole: data.urgency === 'critique' ? 'director' : 'fact_checker',
      linkModule: 'reports',
      linkRecordId: id,
      priority: data.urgency === 'critique' ? 'urgente' : 'haute',
    });

    return { id, referenceNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function updateReport(
  reportId: string,
  updates: Partial<MigrationReport>,
  historyDetails: string,
  actor: UserProfile
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', reportId), {
      ...stripUndefined(updates),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'reports', reportId, 'history', makeId('hist')), {
      action: 'Mise à jour du signalement',
      actorId: actor.uid,
      actorName: truncateStr(actor.displayName, 120),
      details: truncateStr(historyDetails, 1000),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await writeAuditLog({
      actionType: 'MODIFICATION_SIGNALEMENT',
      targetCollection: 'reports',
      targetId: reportId,
      newValue: truncateStr(historyDetails, 900),
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function deleteReportAdminOnly(
  reportId: string,
  referenceNumber: string,
  justification: string,
  actor: UserProfile
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reports', reportId));
    await writeAuditLog({
      actionType: 'SUPPRESSION_EXCEPTIONNELLE_SIGNALEMENT',
      targetCollection: 'reports',
      targetId: reportId,
      targetLabel: referenceNumber,
      justification,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reports/${reportId}`);
  }
}

export async function fetchReportHistory(reportId: string): Promise<ReportHistoryEntry[]> {
  try {
    const q = query(collection(db, 'reports', reportId, 'history'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportHistoryEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `reports/${reportId}/history`);
  }
}

// =========================================================
// VERIFICATION CASES (FACT-CHECKING UNIT)
// =========================================================

export async function fetchVerificationCases(role: RoleCode, uid: string): Promise<VerificationCase[]> {
  try {
    const q =
      role === 'comms_agent'
        ? query(collection(db, 'verificationCases'), where('createdBy', '==', uid), limit(200))
        : query(collection(db, 'verificationCases'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<VerificationCase, 'id'>) }))
      .sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verificationCases');
  }
}

export async function createVerificationCase(
  data: Omit<VerificationCase, 'id' | 'caseNumber' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<{ id: string; caseNumber: string }> {
  const id = makeId('fc');
  const caseNumber = await generateNextReference('verificationCases', 'MV-FC');
  try {
    await setDoc(
      doc(db, 'verificationCases', id),
      stripUndefined({
        ...data,
        caseNumber,
        classification: 'non_evalue',
        workflowStatus: data.workflowStatus === 'en_analyse' ? 'en_analyse' : 'brouillon',
        promiseSummary: truncateStr(data.promiseSummary, 2000),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await writeAuditLog({
      actionType: 'CREATION_DOSSIER_VERIFICATION',
      targetCollection: 'verificationCases',
      targetId: id,
      targetLabel: caseNumber,
      newValue: `${data.proposalType} — ${data.organizationName}`,
      userRole: actor.role,
      userName: actor.displayName,
    });
    if (data.assignedAnalystId) {
      await createInternalNotification({
        title: `Nouveau dossier attribué (${caseNumber})`,
        message: `Le dossier ${caseNumber} concernant ${data.organizationName} vous a été attribué.`,
        eventType: 'nouveau_dossier_attribue',
        recipientId: data.assignedAnalystId,
        linkModule: 'fact_checking',
        linkRecordId: id,
        priority: data.priority === 'urgente' ? 'urgente' : 'haute',
      });
    }
    return { id, caseNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `verificationCases/${id}`);
  }
}

export async function updateVerificationCase(
  caseId: string,
  updates: Partial<VerificationCase>,
  actor: UserProfile,
  auditAction = 'MODIFICATION_DOSSIER_VERIFICATION'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'verificationCases', caseId), {
      ...stripUndefined(updates),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: auditAction,
      targetCollection: 'verificationCases',
      targetId: caseId,
      newValue: JSON.stringify(updates).slice(0, 900),
      userRole: actor.role,
      userName: actor.displayName,
    });
    if (updates.workflowStatus === 'soumis_validation') {
      await createInternalNotification({
        title: 'Dossier en attente de validation',
        message: `Un dossier de fact-checking a été soumis pour validation par ${actor.displayName}.`,
        eventType: 'dossier_a_valider',
        targetRole: 'director',
        linkModule: 'fact_checking',
        linkRecordId: caseId,
        priority: 'haute',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `verificationCases/${caseId}`);
  }
}

// =========================================================
// SOURCES, ORGANIZATIONS, OFFERS, RISK CATEGORIES, PROCEDURES
// =========================================================

export async function fetchCollectionList<T>(colName: string, maxRows = 150): Promise<T[]> {
  try {
    const q = query(collection(db, colName), orderBy('createdAt', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as T[];
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

export async function createGenericRecord(
  colName: string,
  prefix: string,
  payload: Record<string, unknown>,
  actor: UserProfile,
  auditAction: string,
  label: string
): Promise<string> {
  const id = makeId(prefix);
  try {
    await setDoc(doc(db, colName, id), {
      ...stripUndefined(payload),
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: auditAction,
      targetCollection: colName,
      targetId: id,
      targetLabel: label,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colName}/${id}`);
  }
}

export async function updateGenericRecord(
  colName: string,
  id: string,
  updates: Record<string, unknown>,
  actor: UserProfile,
  auditAction: string
): Promise<void> {
  try {
    await updateDoc(doc(db, colName, id), {
      ...stripUndefined(updates),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: auditAction,
      targetCollection: colName,
      targetId: id,
      newValue: JSON.stringify(updates).slice(0, 900),
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
  }
}

// =========================================================
// ALERTS
// =========================================================

export async function fetchAlerts(role: RoleCode): Promise<InstitutionalAlert[]> {
  try {
    const q = !canManageAlerts(role)
      ? query(collection(db, 'alerts'), where('workflowStatus', '==', 'validee'), limit(150))
      : query(collection(db, 'alerts'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InstitutionalAlert, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'alerts');
  }
}

export async function createAlert(
  data: Omit<InstitutionalAlert, 'id' | 'alertNumber' | 'preparedBy' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<{ id: string; alertNumber: string }> {
  const id = makeId('alt');
  const alertNumber = await generateNextReference('alerts', 'MV-ALT');
  try {
    await setDoc(
      doc(db, 'alerts', id),
      stripUndefined({
        ...data,
        alertNumber,
        preparedBy: actor.uid,
        preparedByName: truncateStr(actor.displayName, 120),
        workflowStatus: data.workflowStatus === 'en_attente_validation' ? 'en_attente_validation' : 'brouillon',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await writeAuditLog({
      actionType: 'PREPARATION_ALERTE',
      targetCollection: 'alerts',
      targetId: id,
      targetLabel: alertNumber,
      newValue: data.title,
      userRole: actor.role,
      userName: actor.displayName,
    });
    await createInternalNotification({
      title: `Alerte préparée (${alertNumber})`,
      message: `${data.title} — en attente de vérification / validation.`,
      eventType: 'alerte_a_approuver',
      targetRole: 'director',
      linkModule: 'alerts',
      linkRecordId: id,
      priority: 'haute',
    });
    return { id, alertNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `alerts/${id}`);
  }
}

// =========================================================
// PROTECTION & REFERRAL (RESTRICTED)
// =========================================================

export async function fetchProtectionCases(role: RoleCode): Promise<ProtectionCase[]> {
  if (!canAccessProtection(role)) return [];
  try {
    const snap = await getDocs(query(collection(db, 'protectionCases'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProtectionCase, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'protectionCases');
  }
}

export async function createProtectionCase(
  data: Omit<ProtectionCase, 'id' | 'caseReference' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<{ id: string; caseReference: string }> {
  const id = makeId('pro');
  const caseReference = await generateNextReference('protectionCases', 'MV-PRO');
  try {
    await setDoc(
      doc(db, 'protectionCases', id),
      stripUndefined({
        ...data,
        caseReference,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await writeAuditLog({
      actionType: 'CREATION_DOSSIER_PROTECTION',
      targetCollection: 'protectionCases',
      targetId: id,
      targetLabel: caseReference,
      newValue: `${data.situationType} (${data.urgency})`,
      userRole: actor.role,
      userName: actor.displayName,
    });
    await createInternalNotification({
      title: `Référencement protection (${caseReference})`,
      message: `Situation : ${data.situationType}. Niveau d’urgence : ${data.urgency}.`,
      eventType: 'referencement_en_attente',
      targetRole: 'protection_officer',
      linkModule: 'protection_referral',
      linkRecordId: id,
      priority: data.urgency === 'critique' ? 'urgente' : 'haute',
    });
    return { id, caseReference };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `protectionCases/${id}`);
  }
}

export async function fetchReferrals(role: RoleCode): Promise<ReferralRecord[]> {
  if (!canAccessProtection(role)) return [];
  try {
    const snap = await getDocs(query(collection(db, 'referrals'), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'referrals');
  }
}

// =========================================================
// DOCUMENTS & STORAGE UPLOAD
// =========================================================

export async function fetchDocuments(role: RoleCode, uid: string): Promise<DocumentRecord[]> {
  try {
    let q;
    if (canAccessConfidentialDocs(role)) {
      q = query(collection(db, 'documents'), orderBy('createdAt', 'desc'), limit(150));
    } else if (canAccessRestrictedDocs(role)) {
      q = query(
        collection(db, 'documents'),
        where('confidentiality', 'in', ['public_interne', 'interne', 'restreint']),
        limit(150)
      );
    } else {
      q = query(
        collection(db, 'documents'),
        where('confidentiality', 'in', ['public_interne', 'interne']),
        limit(150)
      );
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) }));
  } catch (err) {
    // Fallback to user's own docs if scope restricts
    try {
      const ownSnap = await getDocs(
        query(collection(db, 'documents'), where('createdBy', '==', uid), limit(100))
      );
      return ownSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) }));
    } catch {
      handleFirestoreError(err, OperationType.LIST, 'documents');
    }
  }
}

export async function uploadDocumentFile(
  file: File,
  docId: string,
  uid: string
): Promise<{ storagePath: string; downloadUrl: string } | null> {
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const storagePath = `documents/${uid}/${docId}/${safeName}`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, file);
    const downloadUrl = await getDownloadURL(storageRef);
    return { storagePath, downloadUrl };
  } catch (err) {
    console.warn('Téléversement Firebase Storage indisponible ou bloqué, conservation des métadonnées locales:', err);
    return null;
  }
}

export async function deleteDocumentRecord(
  docRecord: DocumentRecord,
  actor: UserProfile
): Promise<void> {
  try {
    if (docRecord.storagePath) {
      try {
        await deleteObject(ref(storage, docRecord.storagePath));
      } catch (storageErr) {
        console.warn('Suppression du fichier Storage ignorée ou non autorisée:', storageErr);
      }
    }
    await deleteDoc(doc(db, 'documents', docRecord.id));
    await writeAuditLog({
      actionType: 'SUPPRESSION_DOCUMENT',
      targetCollection: 'documents',
      targetId: docRecord.id,
      targetLabel: docRecord.title,
      previousValue: `${docRecord.fileName} (${docRecord.category})`,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documents/${docRecord.id}`);
  }
}

// =========================================================
// NOTIFICATIONS, AUDIT LOGS & SETTINGS
// =========================================================

export async function fetchNotifications(role: RoleCode, uid: string): Promise<InternalNotification[]> {
  try {
    if (role === 'super_admin') {
      const snap = await getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(60)));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InternalNotification, 'id'>) }));
    }

    const roleSnap = await getDocs(
      query(collection(db, 'notifications'), where('targetRole', '==', role), limit(60))
    );
    const personalSnap = await getDocs(
      query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(30))
    );
    const merged = new Map<string, InternalNotification>();
    [...personalSnap.docs, ...roleSnap.docs].forEach((d) => {
      merged.set(d.id, { id: d.id, ...(d.data() as Omit<InternalNotification, 'id'>) });
    });
    return Array.from(merged.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function fetchAuditLogs(role: RoleCode, uid: string): Promise<AuditLogEntry[]> {
  try {
    const q =
      role !== 'super_admin' && role !== 'director'
        ? query(collection(db, 'auditLogs'), where('userId', '==', uid), limit(250))
        : query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function fetchSystemSettings(): Promise<SystemSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'systemSettings', 'global'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<SystemSettings, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'systemSettings/global');
  }
}

export async function saveSystemSettings(
  settings: Omit<SystemSettings, 'id' | 'updatedBy' | 'updatedAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    await setDoc(doc(db, 'systemSettings', 'global'), {
      ...stripUndefined(settings),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: 'MODIFICATION_PARAMETRES_SYSTEME',
      targetCollection: 'systemSettings',
      targetId: 'global',
      newValue: `Rétention: ${settings.retentionDays}j, Session: ${settings.sessionTimeoutMinutes}min`,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'systemSettings/global');
  }
}

// =========================================================
// AUTOMATED WEB-GROUNDED VERIFICATION ENGINE
// =========================================================

export async function runDeepVerificationApi(params: {
  subjectType: 'external_submission' | 'document' | 'offer';
  title?: string;
  proposalType?: string;
  organizationName?: string;
  originCountry?: string;
  destinationCountry?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  amountRequested?: number;
  currency?: string;
  rawText: string;
  procedures?: MigrationProcedure[];
  organizations?: OrganizationRecord[];
  inlineFile?: { mimeType: string; base64Data: string };
}): Promise<AutomatedVerificationReport> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Session agent non authentifiée.');
  }

  const destLower = (params.destinationCountry || '').toLowerCase();
  const matchedProcs = (params.procedures || [])
    .filter((p) => !destLower || p.country.toLowerCase().includes(destLower) || destLower.includes(p.country.toLowerCase()))
    .slice(0, 5)
    .map(
      (p) =>
        `${p.country} — ${p.procedureType} | Autorité: ${p.competentAuthority} | Frais: ${p.officialFees || 'N/C'} | URL: ${p.officialUrl} | Conditions: ${p.officialConditions.slice(0, 350)}`
    )
    .join('\n');

  const orgLower = (params.organizationName || '').toLowerCase();
  const matchedOrgs = (params.organizations || [])
    .filter((o) => orgLower && (o.name.toLowerCase().includes(orgLower) || orgLower.includes(o.name.toLowerCase())))
    .slice(0, 5)
    .map((o) => `${o.name} (${o.country}) — Statut observatoire: ${o.verificationStatus} | Site: ${o.website || 'N/C'}`)
    .join('\n');

  const resp = await fetch('/api/ai/deep-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      subjectType: params.subjectType,
      title: params.title,
      proposalType: params.proposalType,
      organizationName: params.organizationName,
      originCountry: params.originCountry,
      destinationCountry: params.destinationCountry,
      websiteUrl: params.websiteUrl,
      contactEmail: params.contactEmail,
      contactPhone: params.contactPhone,
      amountRequested: params.amountRequested,
      currency: params.currency,
      rawText: params.rawText,
      officialProceduresContext: matchedProcs || undefined,
      knownRiskEntitiesContext: matchedOrgs || undefined,
      inlineFile: params.inlineFile,
    }),
  });

  const json = await resp.json();
  if (!resp.ok || !json.report) {
    throw new Error(json.error || 'Échec de l’analyse automatisée.');
  }
  return json.report as AutomatedVerificationReport;
}

export async function extractEntitiesApi(params: {
  rawText?: string;
  fileName?: string;
  inlineFile?: { mimeType: string; base64Data: string };
  hints?: {
    websiteUrl?: string;
    contactEmail?: string;
    contactPhone?: string;
    organizationName?: string;
    originCountry?: string;
    destinationCountry?: string;
    socialLinks?: string;
  };
}): Promise<{
  extractedText: string;
  extractedEntities: import('../types/domain').ExtractedVerificationEntities;
  disclaimer: string;
}> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Session agent non authentifiée.');
  }
  const resp = await fetch('/api/ai/extract-entities', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const json = await resp.json();
  if (!resp.ok || !json.extractedEntities) {
    throw new Error(json.error || 'Échec de l’extraction des données vérifiables.');
  }
  return json;
}

export type {
  AiAnalysisRecord,
  AutomatedVerificationReport,
  LocationNode,
  MigrationOffer,
  MigrationProcedure,
  OrganizationRecord,
  PartnerOrganization,
  RiskCategory,
  SuspiciousContent,
  VerificationSource,
};

// =========================================================
// RECONSTRUCTION — DOSSIERS, ARCHIVES, ACTUALITÉS, INDICATEURS
// =========================================================

export async function fetchDossiersList(): Promise<DossierRecord[]> {
  try {
    const q = query(collection(db, 'dossiers'), orderBy('createdAt', 'desc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DossierRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'dossiers');
  }
}

export async function createDossierRecord(
  data: Omit<DossierRecord, 'id' | 'dossierNumber' | 'statut' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<{ id: string; dossierNumber: string }> {
  const id = makeId('dos');
  const dossierNumber = await generateNextReference('dossiers', 'MV-DOS');
  try {
    await setDoc(
      doc(db, 'dossiers', id),
      stripUndefined({
        ...data,
        dossierNumber,
        statut: 'analyse_en_cours',
        title: truncateStr(data.title, 240),
        rawTextContent: data.rawTextContent ? truncateStr(data.rawTextContent, 30000) : undefined,
        artifactsJson: data.artifactsJson ? data.artifactsJson.slice(0, 60000) : undefined,
        analysisJson: data.analysisJson ? data.analysisJson.slice(0, 80000) : undefined,
        resourceVerificationsJson: data.resourceVerificationsJson ? data.resourceVerificationsJson.slice(0, 50000) : undefined,
        credibilityAssessmentJson: data.credibilityAssessmentJson ? data.credibilityAssessmentJson.slice(0, 10000) : undefined,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await writeAuditLog({
      actionType: 'CREATION_DOSSIER_MULTICANAL',
      targetCollection: 'dossiers',
      targetId: id,
      targetLabel: dossierNumber,
      newValue: `${data.category} — ${data.title}`,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return { id, dossierNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `dossiers/${id}`);
  }
}

export async function updateDossierRecord(
  dossierId: string,
  updates: Partial<DossierRecord>,
  actor: UserProfile,
  auditAction = 'MODIFICATION_DOSSIER'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'dossiers', dossierId), {
      ...stripUndefined({
        ...updates,
        rawTextContent: updates.rawTextContent !== undefined ? truncateStr(updates.rawTextContent, 30000) : undefined,
        artifactsJson: updates.artifactsJson !== undefined ? updates.artifactsJson.slice(0, 60000) : undefined,
        analysisJson: updates.analysisJson !== undefined ? updates.analysisJson.slice(0, 80000) : undefined,
        resourceVerificationsJson:
          updates.resourceVerificationsJson !== undefined
            ? updates.resourceVerificationsJson.slice(0, 50000)
            : undefined,
        credibilityAssessmentJson:
          updates.credibilityAssessmentJson !== undefined
            ? updates.credibilityAssessmentJson.slice(0, 10000)
            : undefined,
      }),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actionType: auditAction,
      targetCollection: 'dossiers',
      targetId: dossierId,
      newValue: JSON.stringify({
        statut: updates.statut,
        officialConclusion: updates.officialConclusion,
        conformityIndex: updates.conformityIndex,
        riskIndex: updates.riskIndex,
      }).slice(0, 400),
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dossiers/${dossierId}`);
  }
}

export async function validateAndArchiveDossier(
  dossier: DossierRecord,
  overrides: {
    officialConclusion: string;
    proposedDecision: string;
    recommendations: string;
    agentNotes: string;
  },
  actor: UserProfile
): Promise<{ archiveId: string }> {
  const archiveId = makeId('arc');
  const validatedAt = new Date().toISOString();
  let originalFileNames: string[] = [];
  let originalDownloadUrls: string[] = [];
  try {
    const parsedArtifacts = dossier.artifactsJson
      ? (JSON.parse(dossier.artifactsJson) as Array<{ fileName?: string; downloadUrl?: string }>)
      : [];
    originalFileNames = parsedArtifacts.map((a) => a.fileName).filter((x): x is string => Boolean(x));
    originalDownloadUrls = parsedArtifacts.map((a) => a.downloadUrl).filter((x): x is string => Boolean(x));
  } catch {
    // ignore malformed json
  }

  const snapshotPayload = JSON.stringify({
    dossierNumber: dossier.dossierNumber,
    title: dossier.title,
    category: dossier.category,
    indicatorLabels: dossier.indicatorLabels,
    originCountry: dossier.originCountry,
    destinationCountry: dossier.destinationCountry,
    dossierDate: dossier.dossierDate,
    ageGroup: dossier.ageGroup,
    conformityIndex: dossier.conformityIndex ?? 0,
    riskIndex: dossier.riskIndex ?? 0,
    officialConclusion: overrides.officialConclusion,
    proposedDecision: overrides.proposedDecision,
    recommendations: overrides.recommendations,
    agentNotes: overrides.agentNotes,
    validatedByName: actor.displayName,
    validatedAt,
    analysisJson: dossier.analysisJson ? dossier.analysisJson.slice(0, 65000) : undefined,
  }).slice(0, 89000);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'dossiers', dossier.id), {
      statut: 'analyse_valide',
      agentModifiedConclusion: truncateStr(overrides.officialConclusion, 300),
      agentModifiedDecision: truncateStr(overrides.proposedDecision, 3000),
      agentModifiedRecommendations: truncateStr(overrides.recommendations, 3000),
      agentNotes: truncateStr(overrides.agentNotes, 4000),
      officialConclusion: truncateStr(overrides.officialConclusion, 160),
      validatedById: actor.uid,
      validatedByName: truncateStr(actor.displayName, 120),
      validatedAt,
      archivedAt: validatedAt,
      archiveId,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'archives', archiveId),
      stripUndefined({
        dossierId: dossier.id,
        dossierNumber: dossier.dossierNumber,
        title: truncateStr(dossier.title, 240),
        category: dossier.category,
        indicatorIds: dossier.indicatorIds.slice(0, 40),
        indicatorLabels: dossier.indicatorLabels.slice(0, 40),
        country: truncateStr(dossier.originCountry, 80),
        destinationCountry: truncateStr(dossier.destinationCountry, 80),
        year: dossier.year,
        month: dossier.month,
        dossierDate: dossier.dossierDate,
        conformityIndex: dossier.conformityIndex ?? 0,
        riskIndex: dossier.riskIndex ?? 0,
        officialConclusion: truncateStr(overrides.officialConclusion, 200),
        proposedDecision: truncateStr(overrides.proposedDecision, 3000),
        originalFileNames: originalFileNames.slice(0, 30),
        originalDownloadUrls: originalDownloadUrls.slice(0, 30),
        snapshotJson: snapshotPayload,
        validatedById: actor.uid,
        validatedByName: truncateStr(actor.displayName, 120),
        validatedAt,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await batch.commit();

    await writeAuditLog({
      actionType: 'VALIDATION_ET_ARCHIVAGE_DOSSIER',
      targetCollection: 'dossiers',
      targetId: dossier.id,
      targetLabel: dossier.dossierNumber,
      newValue: `VERT : ANALYSE ET VALIDÉ (Archive ${archiveId})`,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return { archiveId };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `dossiers/${dossier.id}`);
  }
}

export async function deleteDossierRecord(dossier: DossierRecord, actor: UserProfile): Promise<void> {
  try {
    if (dossier.artifactsJson) {
      try {
        const parsed = JSON.parse(dossier.artifactsJson) as Array<{ storagePath?: string }>;
        for (const a of parsed) {
          if (a.storagePath) {
            await deleteObject(ref(storage, a.storagePath)).catch(() => undefined);
          }
        }
      } catch {
        // ignore
      }
    }
    await deleteDoc(doc(db, 'dossiers', dossier.id));
    await writeAuditLog({
      actionType: 'SUPPRESSION_DOSSIER',
      targetCollection: 'dossiers',
      targetId: dossier.id,
      targetLabel: dossier.dossierNumber,
      previousValue: `${dossier.title} (${dossier.category})`,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `dossiers/${dossier.id}`);
  }
}

export async function fetchArchivesList(): Promise<ArchiveRecord[]> {
  try {
    const q = query(collection(db, 'archives'), orderBy('createdAt', 'desc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ArchiveRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'archives');
  }
}

export async function fetchActualitesList(): Promise<ActualiteRecord[]> {
  try {
    const q = query(collection(db, 'actualites'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActualiteRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'actualites');
  }
}

export async function createActualiteRecord(
  data: Omit<ActualiteRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<string> {
  return createGenericRecord('actualites', 'act', data as unknown as Record<string, unknown>, actor, 'CREATION_ACTUALITE', data.title);
}

export async function updateActualiteRecord(
  id: string,
  updates: Partial<ActualiteRecord>,
  actor: UserProfile
): Promise<void> {
  return updateGenericRecord('actualites', id, updates as unknown as Record<string, unknown>, actor, 'MODIFICATION_ACTUALITE');
}

export async function deleteActualiteRecord(id: string, title: string, actor: UserProfile): Promise<void> {
  try {
    await deleteDoc(doc(db, 'actualites', id));
    await writeAuditLog({
      actionType: 'SUPPRESSION_ACTUALITE',
      targetCollection: 'actualites',
      targetId: id,
      targetLabel: title,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `actualites/${id}`);
  }
}

export async function autoDraftActualiteApi(params: {
  mode: 'url' | 'file' | 'text';
  sourceUrl?: string;
  fileName?: string;
  extractedText?: string;
  rawText?: string;
  inlineFile?: { mimeType: string; base64Data: string };
}): Promise<{
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedDate: string;
  topic: ActualiteRecord['topic'];
  country: string;
  suggestedCategory: DossierCategoryId;
  summary: string;
  realSourcesUsed: string[];
}> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Session agent non authentifiée.');
  }
  const resp = await fetch('/api/actualites/auto-draft', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const json = await resp.json();
  if (!resp.ok || !json.draft) {
    throw new Error(json.error || 'Échec de l’auto-rédaction de l’actualité.');
  }
  return json.draft;
}

export async function fetchCustomIndicators(): Promise<CustomIndicatorRecord[]> {
  try {
    const q = query(collection(db, 'indicateurs'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomIndicatorRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'indicateurs');
  }
}

export async function createCustomIndicator(
  data: Omit<CustomIndicatorRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile
): Promise<string> {
  return createGenericRecord('indicateurs', 'ind', data as unknown as Record<string, unknown>, actor, 'CREATION_INDICATEUR', data.label);
}

export async function runMultichannelVerificationApi(params: {
  title: string;
  category: string;
  indicatorLabels: string[];
  contentTypes: string[];
  originCountry: string;
  destinationCountry: string;
  organizationName?: string;
  primaryUrl?: string;
  primaryEmail?: string;
  emailHeadersRaw?: string;
  primaryPhone?: string;
  socialProfiles?: string;
  rawText?: string;
  artifactsSummary?: string;
  qrDecodedValues?: string[];
  inlineFile?: { mimeType: string; base64Data: string };
}): Promise<MultichannelAnalysisOutput> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Session agent non authentifiée.');
  }
  const resp = await fetch('/api/verify/multichannel', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const json = await resp.json();
  if (!resp.ok || !json.analysis) {
    throw new Error(json.error || 'Échec de l’analyse multicanale.');
  }
  return json.analysis as MultichannelAnalysisOutput;
}

// =========================================================
// ESPACE NUMÉRIQUE DE FORMATION (EXTERNE + ESPACE FORMATEUR)
// =========================================================

export async function fetchTrainingModules(includeDrafts = false): Promise<TrainingModuleRecord[]> {
  try {
    const q = includeDrafts
      ? query(collection(db, 'trainingModules'), limit(60))
      : query(collection(db, 'trainingModules'), where('published', '==', true), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingModuleRecord, 'id'>) }))
      .sort((a, b) => a.moduleNumber - b.moduleNumber);
  } catch (err) {
    console.warn('Lecture trainingModules Firestore repliée sur catalogue intégré :', err);
    return [];
  }
}

export async function fetchTrainingResources(includeDrafts = false): Promise<TrainingResourceRecord[]> {
  try {
    const q = includeDrafts
      ? query(collection(db, 'trainingResources'), limit(100))
      : query(collection(db, 'trainingResources'), where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingResourceRecord, 'id'>) }))
      .sort((a, b) => a.dayNumber - b.dayNumber || a.title.localeCompare(b.title));
  } catch (err) {
    console.warn('Lecture trainingResources Firestore repliée sur catalogue intégré :', err);
    return [];
  }
}

export async function fetchTrainingExercises(includeDrafts = false): Promise<TrainingExerciseRecord[]> {
  try {
    const q = includeDrafts
      ? query(collection(db, 'trainingExercises'), limit(100))
      : query(collection(db, 'trainingExercises'), where('published', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingExerciseRecord, 'id'>) }))
      .sort((a, b) => a.dayNumber - b.dayNumber || a.moduleNumber - b.moduleNumber);
  } catch (err) {
    console.warn('Lecture trainingExercises Firestore repliée sur catalogue intégré :', err);
    return [];
  }
}

export async function saveTrainingModuleRecord(
  moduleData: Omit<TrainingModuleRecord, 'createdBy' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  actor: UserProfile
): Promise<string> {
  const id = isNew ? makeId('mod') : moduleData.id;
  try {
    if (isNew) {
      await setDoc(
        doc(db, 'trainingModules', id),
        stripUndefined({
          ...moduleData,
          id: undefined,
          createdBy: actor.uid,
          updatedBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      const { id: _ignored, ...rest } = moduleData;
      void _ignored;
      await updateDoc(doc(db, 'trainingModules', id), {
        ...stripUndefined(rest),
        updatedBy: actor.uid,
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actionType: isNew ? 'CREATION_MODULE_FORMATION' : 'MODIFICATION_MODULE_FORMATION',
      targetCollection: 'trainingModules',
      targetId: id,
      targetLabel: `Module ${moduleData.moduleNumber} — ${moduleData.title}`,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `trainingModules/${id}`);
  }
}

export async function deleteTrainingModuleRecord(id: string, title: string, actor: UserProfile): Promise<void> {
  try {
    await deleteDoc(doc(db, 'trainingModules', id));
    await writeAuditLog({
      actionType: 'SUPPRESSION_MODULE_FORMATION',
      targetCollection: 'trainingModules',
      targetId: id,
      targetLabel: title,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `trainingModules/${id}`);
  }
}

export async function uploadTrainingFile(
  file: File,
  resourceId: string,
  uid: string
): Promise<{ storagePath: string; downloadUrl: string } | null> {
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const storagePath = `training/${uid}/${resourceId}/${safeName}`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, file);
    const downloadUrl = await getDownloadURL(storageRef);
    return { storagePath, downloadUrl };
  } catch (err) {
    console.warn('Téléversement Storage formation indisponible :', err);
    return null;
  }
}

export async function createTrainingResourceRecord(
  data: Omit<TrainingResourceRecord, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  actor: UserProfile,
  customId?: string
): Promise<string> {
  const id = customId || makeId('tres');
  try {
    await setDoc(
      doc(db, 'trainingResources', id),
      stripUndefined({
        ...data,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await writeAuditLog({
      actionType: 'AJOUT_RESSOURCE_FORMATION',
      targetCollection: 'trainingResources',
      targetId: id,
      targetLabel: data.title,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `trainingResources/${id}`);
  }
}

export async function deleteTrainingResourceRecord(res: TrainingResourceRecord, actor: UserProfile): Promise<void> {
  try {
    if (res.storagePath) {
      await deleteObject(ref(storage, res.storagePath)).catch(() => undefined);
    }
    await deleteDoc(doc(db, 'trainingResources', res.id));
    await writeAuditLog({
      actionType: 'SUPPRESSION_RESSOURCE_FORMATION',
      targetCollection: 'trainingResources',
      targetId: res.id,
      targetLabel: res.title,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `trainingResources/${res.id}`);
  }
}

export async function saveTrainingExerciseRecord(
  data: Omit<TrainingExerciseRecord, 'createdBy' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  actor: UserProfile
): Promise<string> {
  const id = isNew ? makeId('texo') : data.id;
  try {
    if (isNew) {
      await setDoc(
        doc(db, 'trainingExercises', id),
        stripUndefined({
          ...data,
          id: undefined,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      const { id: _ignored, ...rest } = data;
      void _ignored;
      await updateDoc(doc(db, 'trainingExercises', id), {
        ...stripUndefined(rest),
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actionType: isNew ? 'CREATION_EXERCICE_FORMATION' : 'MODIFICATION_EXERCICE_FORMATION',
      targetCollection: 'trainingExercises',
      targetId: id,
      targetLabel: data.title,
      userRole: actor.role,
      userName: actor.displayName,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `trainingExercises/${id}`);
  }
}

export async function deleteTrainingExerciseRecord(id: string, title: string, actor: UserProfile): Promise<void> {
  try {
    await deleteDoc(doc(db, 'trainingExercises', id));
    await writeAuditLog({
      actionType: 'SUPPRESSION_EXERCICE_FORMATION',
      targetCollection: 'trainingExercises',
      targetId: id,
      targetLabel: title,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `trainingExercises/${id}`);
  }
}

export async function seedTrainingCatalogToFirestore(
  modules: TrainingModuleRecord[],
  resources: TrainingResourceRecord[],
  exercises: TrainingExerciseRecord[],
  actor: UserProfile
): Promise<void> {
  try {
    const batch = writeBatch(db);
    modules.forEach((m) => {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = m;
      void _c;
      void _u;
      batch.set(
        doc(db, 'trainingModules', id),
        stripUndefined({
          ...rest,
          createdBy: actor.uid,
          updatedBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    resources.forEach((r) => {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = r;
      void _c;
      void _u;
      batch.set(
        doc(db, 'trainingResources', id),
        stripUndefined({
          ...rest,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    exercises.forEach((ex) => {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = ex;
      void _c;
      void _u;
      batch.set(
        doc(db, 'trainingExercises', id),
        stripUndefined({
          ...rest,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
    await batch.commit();
    await writeAuditLog({
      actionType: 'INITIALISATION_PROGRAMME_FORMATION',
      targetCollection: 'trainingModules',
      targetId: 'catalogue_5_jours',
      targetLabel: `${modules.length} modules, ${resources.length} ressources, ${exercises.length} exercices`,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'trainingModules');
  }
}

// =========================================================
// GESTION DES APPRENANTS & VALIDATION D'INSCRIPTION
// =========================================================

export const ALL_TRAINING_MODULE_NUMBERS: number[] = Array.from({ length: 18 }, (_, i) => i + 1);

export function normalizePhoneDigits(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  return digits;
}

export function formatPhoneE164(phone: string): string {
  const trimmed = (phone || '').trim();
  const digits = normalizePhoneDigits(trimmed);
  if (!digits) return '';
  return `+${digits}`;
}

export function phoneToSyntheticEmail(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  return digits ? `tel_${digits}@mobile.migration-vigilance.app` : '';
}

export function extractPhoneDigitsFromSyntheticEmail(email: string | null | undefined): string {
  if (!email) return '';
  const match = email.trim().match(/^tel_(\d+)@mobile\.migration-vigilance\.app$/i);
  return match ? match[1] : '';
}

export function emailToClaimId(email: string): string {
  return `email_${email.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 110)}`;
}

export function phoneToClaimId(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  return `phone_${digits.slice(0, 30)}`;
}

function inferProviderFromUser(user: User): LearnerAuthProvider {
  const pid = user.providerData?.[0]?.providerId || '';
  if (pid.includes('apple')) return 'apple';
  if (pid.includes('google')) return 'google';
  if (pid === 'phone' || user.phoneNumber || extractPhoneDigitsFromSyntheticEmail(user.email)) return 'phone';
  return 'email';
}

function splitDisplayName(displayName: string | null | undefined, fallbackPrefix = 'Apprenant'): { firstName: string; lastName: string } {
  const parts = (displayName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return {
      firstName: parts[0].slice(0, 80),
      lastName: parts.slice(1).join(' ').slice(0, 80),
    };
  }
  if (parts.length === 1) {
    return {
      firstName: parts[0].slice(0, 80),
      lastName: 'Inscrit',
    };
  }
  return { firstName: fallbackPrefix, lastName: 'Inscrit' };
}

async function tryGetClaimDoc(claimId: string): Promise<LearnerClaim | null> {
  if (!claimId) return null;
  try {
    const snap = await getDoc(doc(db, 'learnerClaims', claimId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<LearnerClaim, 'id'>) };
  } catch {
    return null;
  }
}

/**
 * Reconnaît automatiquement un apprenant déjà inscrit (par UID) ou pré-ajouté par l'admin (par e-mail ou téléphone).
 * Ne crée PAS d'inscription spontanée sans formulaire pour un nouveau visiteur non répertorié.
 */
export async function resolveOrActivateLearnerProfile(user: User): Promise<LearnerEnrollment | null> {
  const learnerRef = doc(db, 'learners', user.uid);
  try {
    const snap = await getDoc(learnerRef);
    if (snap.exists()) {
      const existing = { id: snap.id, ...(snap.data() as Omit<LearnerEnrollment, 'id'>) };
      if (existing.status === 'approved' || evaluateLearnerAccess(existing).hasAccess) {
        updateDoc(learnerRef, {
          lastLoginAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      return existing;
    }
  } catch (err) {
    console.warn('Lecture profil apprenant impossible:', err);
  }

  // Vérifier les pré-inscriptions administrateur (e-mail ou téléphone)
  const syntheticDigits = extractPhoneDigitsFromSyntheticEmail(user.email);
  const realEmail = syntheticDigits ? '' : (user.email || '').trim().toLowerCase();
  const rawPhone = user.phoneNumber || (syntheticDigits ? `+${syntheticDigits}` : '');
  const phoneDigits = syntheticDigits || normalizePhoneDigits(rawPhone);

  let matchedClaim: LearnerClaim | null = null;
  if (realEmail) {
    matchedClaim = await tryGetClaimDoc(emailToClaimId(realEmail));
  }
  if (!matchedClaim && phoneDigits) {
    matchedClaim = await tryGetClaimDoc(`phone_${phoneDigits.slice(0, 30)}`);
  }

  if (!matchedClaim) {
    return null;
  }

  const { firstName, lastName } = splitDisplayName(user.displayName);
  const fullName = `${firstName} ${lastName}`.trim();
  const nowIso = new Date().toISOString();
  const newLearnerData = {
    uid: user.uid,
    firstName: truncateStr(firstName, 80),
    lastName: truncateStr(lastName, 80),
    fullName: truncateStr(fullName, 160),
    email: truncateStr(realEmail || matchedClaim.emailLower || '', 180),
    phone: truncateStr(rawPhone || matchedClaim.phoneE164 || '', 40),
    phoneDigits: truncateStr(phoneDigits || matchedClaim.phoneDigits || '', 32),
    country: '',
    organization: '',
    authProvider: inferProviderFromUser(user),
    status: matchedClaim.status,
    allowedModules: ALL_TRAINING_MODULE_NUMBERS,
    completedModules: [],
    createdByAdmin: true,
    claimId: matchedClaim.id,
    lastLoginAt: nowIso,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(learnerRef, stripUndefined(newLearnerData));
    batch.update(doc(db, 'learnerClaims', matchedClaim.id), {
      activatedUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: user.uid,
      ...(newLearnerData as Omit<LearnerEnrollment, 'id'>),
    };
  } catch (err) {
    console.warn('Activation du dossier apprenant pré-inscrit échouée:', err);
    return null;
  }
}

export async function submitLearnerSelfRegistration(params: {
  user: User;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  country?: string;
  organization?: string;
  authProvider: LearnerAuthProvider;
}): Promise<LearnerEnrollment> {
  // Vérifier d'abord si déjà inscrit ou pré-autorisé par admin
  const existing = await resolveOrActivateLearnerProfile(params.user);
  if (existing) {
    return existing;
  }

  const { user } = params;
  const syntheticDigits = extractPhoneDigitsFromSyntheticEmail(user.email);
  const cleanEmail = truncateStr(
    params.email?.trim() || (syntheticDigits ? '' : user.email || ''),
    180
  ).toLowerCase();
  const rawPhone = params.phone?.trim() || user.phoneNumber || (syntheticDigits ? `+${syntheticDigits}` : '');
  const phoneDigits = normalizePhoneDigits(rawPhone) || syntheticDigits;
  const cleanFirst = truncateStr(params.firstName || 'Apprenant', 80) || 'Apprenant';
  const cleanLast = truncateStr(params.lastName || 'Inscrit', 80) || 'Inscrit';
  const fullName = truncateStr(`${cleanFirst} ${cleanLast}`, 160);
  const nowIso = new Date().toISOString();

  const learnerPayload = {
    uid: user.uid,
    firstName: cleanFirst,
    lastName: cleanLast,
    fullName,
    email: cleanEmail,
    phone: truncateStr(rawPhone, 40),
    phoneDigits: truncateStr(phoneDigits, 32),
    country: truncateStr(params.country || '', 100),
    organization: truncateStr(params.organization || '', 180),
    authProvider: params.authProvider,
    status: 'pending' as LearnerStatus,
    allowedModules: ALL_TRAINING_MODULE_NUMBERS,
    completedModules: [],
    createdByAdmin: false,
    lastLoginAt: nowIso,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const notifId = makeId('notif');
  const contactSummary = [cleanEmail, rawPhone].filter(Boolean).join(' · ') || 'Identifiant vérifié';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'learners', user.uid), stripUndefined(learnerPayload));
    batch.set(
      doc(db, 'notifications', notifId),
      stripUndefined({
        title: truncateStr(`Nouvelle inscription apprenant : ${fullName}`, 180),
        message: truncateStr(
          `${fullName} (${contactSummary}) bénéficie d’un accès gratuit de 5 jours. Validation administrative requise pour continuer après 5 jours.`,
          600
        ),
        eventType: 'inscription_apprenant',
        targetRole: 'super_admin',
        linkModule: 'apprenants',
        linkRecordId: user.uid,
        priority: 'haute',
        read: false,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      })
    );
    await batch.commit();

    return {
      id: user.uid,
      ...(learnerPayload as Omit<LearnerEnrollment, 'id'>),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `learners/${user.uid}`);
  }
}

export async function fetchAllLearners(): Promise<LearnerEnrollment[]> {
  try {
    const q = query(collection(db, 'learners'), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    const all = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearnerEnrollment, 'id'>) }));

    // Éviter d'afficher en double un pré-enregistrement admin (uid === '') déjà activé par l'apprenant
    const activatedEmails = new Set(
      all.filter((l) => l.uid && l.email).map((l) => l.email.toLowerCase())
    );
    const activatedPhones = new Set(
      all.filter((l) => l.uid && l.phoneDigits).map((l) => l.phoneDigits)
    );

    return all.filter((l) => {
      if (l.uid) return true;
      if (l.email && activatedEmails.has(l.email.toLowerCase())) return false;
      if (l.phoneDigits && activatedPhones.has(l.phoneDigits)) return false;
      return true;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'learners');
  }
}

export function subscribePendingLearners(
  onUpdate: (pending: LearnerEnrollment[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'learners'), where('status', '==', 'pending'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<LearnerEnrollment, 'id'>) }))
        .sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''));
      onUpdate(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('Souscription apprenants en attente:', err);
    }
  );
}

export async function adminAddLearner(
  params: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    country?: string;
    organization?: string;
    status?: LearnerStatus;
    allowedModules?: number[];
    adminNotes?: string;
  },
  actor: UserProfile
): Promise<LearnerEnrollment> {
  const cleanEmail = truncateStr(params.email || '', 180).toLowerCase();
  const cleanPhone = truncateStr(params.phone || '', 40);
  const phoneDigits = normalizePhoneDigits(cleanPhone);

  if (!cleanEmail && !phoneDigits) {
    throw new Error('Veuillez saisir au moins une adresse e-mail ou un numéro de téléphone.');
  }

  const id = makeId('lrn');
  const cleanFirst = truncateStr(params.firstName || 'Apprenant', 80) || 'Apprenant';
  const cleanLast = truncateStr(params.lastName || 'Ajouté', 80) || 'Ajouté';
  const fullName = truncateStr(`${cleanFirst} ${cleanLast}`, 160);
  const targetStatus: LearnerStatus = params.status || 'approved';
  const nowIso = new Date().toISOString();

  const learnerPayload = {
    uid: '',
    firstName: cleanFirst,
    lastName: cleanLast,
    fullName,
    email: cleanEmail,
    phone: cleanPhone,
    phoneDigits: truncateStr(phoneDigits, 32),
    country: truncateStr(params.country || '', 100),
    organization: truncateStr(params.organization || '', 180),
    authProvider: 'admin_added' as LearnerAuthProvider,
    status: targetStatus,
    allowedModules:
      params.allowedModules && params.allowedModules.length > 0
        ? params.allowedModules
        : ALL_TRAINING_MODULE_NUMBERS,
    completedModules: [],
    createdByAdmin: true,
    adminNotes: params.adminNotes ? truncateStr(params.adminNotes, 500) : undefined,
    reviewedBy: actor.uid,
    reviewedByName: truncateStr(actor.displayName, 120),
    reviewedAt: nowIso,
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'learners', id), stripUndefined(learnerPayload));

    if (cleanEmail) {
      const eClaimId = emailToClaimId(cleanEmail);
      batch.set(
        doc(db, 'learnerClaims', eClaimId),
        stripUndefined({
          learnerDocId: id,
          claimType: 'email',
          emailLower: cleanEmail,
          phoneDigits: phoneDigits || undefined,
          phoneE164: phoneDigits ? `+${phoneDigits}` : undefined,
          status: targetStatus,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    if (phoneDigits) {
      const pClaimId = `phone_${phoneDigits.slice(0, 30)}`;
      batch.set(
        doc(db, 'learnerClaims', pClaimId),
        stripUndefined({
          learnerDocId: id,
          claimType: 'phone',
          emailLower: cleanEmail || undefined,
          phoneDigits,
          phoneE164: `+${phoneDigits}`,
          status: targetStatus,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    await batch.commit();

    await writeAuditLog({
      actionType: 'AJOUT_APPRENANT_ADMIN',
      targetCollection: 'learners',
      targetId: id,
      targetLabel: fullName,
      newValue: `${targetStatus} (${cleanEmail || cleanPhone})`,
      userRole: actor.role,
      userName: actor.displayName,
    });

    return {
      id,
      ...(learnerPayload as Omit<LearnerEnrollment, 'id'>),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `learners/${id}`);
  }
}

export async function adminUpdateLearnerStatus(
  learner: LearnerEnrollment,
  nextStatus: LearnerStatus,
  options: { removalReason?: string; adminNotes?: string },
  actor: UserProfile
): Promise<void> {
  const nowIso = new Date().toISOString();
  const payload = stripUndefined({
    status: nextStatus,
    removalReason:
      nextStatus === 'removed' || nextStatus === 'rejected' || nextStatus === 'suspended'
        ? truncateStr(options.removalReason || '', 400)
        : '',
    adminNotes: options.adminNotes !== undefined ? truncateStr(options.adminNotes, 500) : undefined,
    reviewedBy: actor.uid,
    reviewedByName: truncateStr(actor.displayName, 120),
    reviewedAt: nowIso,
    updatedAt: serverTimestamp(),
  });

  try {
    await updateDoc(doc(db, 'learners', learner.id), payload);
    if (learner.uid && learner.uid !== learner.id) {
      await updateDoc(doc(db, 'learners', learner.uid), payload).catch(() => undefined);
    }
    if (learner.email) {
      await updateDoc(doc(db, 'learnerClaims', emailToClaimId(learner.email)), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    if (learner.phoneDigits) {
      await updateDoc(doc(db, 'learnerClaims', `phone_${learner.phoneDigits.slice(0, 30)}`), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    const actionMap: Record<LearnerStatus, string> = {
      approved: 'VALIDATION_APPRENANT',
      rejected: 'REFUS_APPRENANT',
      suspended: 'SUSPENSION_APPRENANT',
      removed: 'RETRAIT_APPRENANT_COURS',
      pending: 'REMISE_EN_ATTENTE_APPRENANT',
    };

    await writeAuditLog({
      actionType: actionMap[nextStatus] || 'MODIFICATION_STATUT_APPRENANT',
      targetCollection: 'learners',
      targetId: learner.id,
      targetLabel: learner.fullName,
      previousValue: learner.status,
      newValue: `${nextStatus}${options.removalReason ? ` — ${options.removalReason}` : ''}`,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `learners/${learner.id}`);
  }
}

export async function adminUpdateLearnerDetails(
  learner: LearnerEnrollment,
  updates: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    country: string;
    organization: string;
    allowedModules: number[];
    adminNotes?: string;
  },
  actor: UserProfile
): Promise<void> {
  const cleanEmail = truncateStr(updates.email, 180).toLowerCase();
  const cleanPhone = truncateStr(updates.phone, 40);
  const phoneDigits = normalizePhoneDigits(cleanPhone);
  const cleanFirst = truncateStr(updates.firstName, 80);
  const cleanLast = truncateStr(updates.lastName, 80);
  const fullName = truncateStr(`${cleanFirst} ${cleanLast}`, 160);

  const payload = stripUndefined({
    firstName: cleanFirst,
    lastName: cleanLast,
    fullName,
    email: cleanEmail,
    phone: cleanPhone,
    phoneDigits: truncateStr(phoneDigits, 32),
    country: truncateStr(updates.country, 100),
    organization: truncateStr(updates.organization, 180),
    allowedModules: updates.allowedModules.length > 0 ? updates.allowedModules : ALL_TRAINING_MODULE_NUMBERS,
    adminNotes: updates.adminNotes !== undefined ? truncateStr(updates.adminNotes, 500) : undefined,
    updatedAt: serverTimestamp(),
  });

  try {
    await updateDoc(doc(db, 'learners', learner.id), payload);
    if (learner.uid && learner.uid !== learner.id) {
      await updateDoc(doc(db, 'learners', learner.uid), payload).catch(() => undefined);
    }
    await writeAuditLog({
      actionType: 'MODIFICATION_FICHE_APPRENANT',
      targetCollection: 'learners',
      targetId: learner.id,
      targetLabel: fullName,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `learners/${learner.id}`);
  }
}

export async function adminDeleteLearner(learner: LearnerEnrollment, actor: UserProfile): Promise<void> {
  try {
    await deleteDoc(doc(db, 'learners', learner.id));
    if (learner.uid && learner.uid !== learner.id) {
      await deleteDoc(doc(db, 'learners', learner.uid)).catch(() => undefined);
    }
    if (learner.email) {
      await deleteDoc(doc(db, 'learnerClaims', emailToClaimId(learner.email))).catch(() => undefined);
    }
    if (learner.phoneDigits) {
      await deleteDoc(doc(db, 'learnerClaims', `phone_${learner.phoneDigits.slice(0, 30)}`)).catch(() => undefined);
    }
    await writeAuditLog({
      actionType: 'SUPPRESSION_APPRENANT',
      targetCollection: 'learners',
      targetId: learner.id,
      targetLabel: learner.fullName,
      previousValue: `${learner.email || learner.phone} (${learner.status})`,
      userRole: actor.role,
      userName: actor.displayName,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `learners/${learner.id}`);
  }
}

export async function recordLearnerModuleAccess(
  uid: string,
  moduleNumber: number,
  existingCompleted: number[]
): Promise<number[]> {
  if (!uid || existingCompleted.includes(moduleNumber)) {
    return existingCompleted;
  }
  const next = Array.from(new Set([...existingCompleted, moduleNumber])).slice(0, 25);
  try {
    await updateDoc(doc(db, 'learners', uid), {
      completedModules: next,
      lastLoginAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch {
    return existingCompleted;
  }
}


