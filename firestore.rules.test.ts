/**
 * Phase 0: Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when emulator is available.
 */
export interface DirtyDozenCase {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  actorRole: string;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Shadow Role Escalation on User Create',
    collectionPath: 'users/attackerUid',
    operation: 'create',
    actorRole: 'uninvited',
    emailVerified: true,
    payload: {
      uid: 'attackerUid',
      displayName: 'Attacker',
      role: 'super_admin',
      unit: 'Direction',
      status: 'active',
      permissions: ['*'],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Self-Modification of Role',
    collectionPath: 'users/analystUid',
    operation: 'update',
    actorRole: 'fact_checker',
    emailVerified: true,
    payload: { role: 'super_admin' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Ghost Field Injection on Report Create',
    collectionPath: 'reports/rep_ghost_01',
    operation: 'create',
    actorRole: 'digital_watch',
    emailVerified: true,
    payload: {
      referenceNumber: 'MV-SIG-2026-0099',
      receivedAt: '2026-12-05',
      receptionChannel: 'Veille numérique',
      country: 'Côte d\'Ivoire',
      region: 'Lagunes',
      locality: 'Abidjan',
      riskType: 'Fausse offre d\'emploi',
      description: 'Test ghost field',
      urgency: 'moyen',
      status: 'nouveau',
      isAdminVerified: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'PII Snooping Across Agents',
    collectionPath: 'users/directorUid/private/info',
    operation: 'get',
    actorRole: 'comms_agent',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Unauthorized Protection Case Access',
    collectionPath: 'protectionCases',
    operation: 'list',
    actorRole: 'comms_agent',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Unverified Email Spoofing',
    collectionPath: 'reports/rep_unverified',
    operation: 'create',
    actorRole: 'super_admin',
    emailVerified: false,
    payload: { referenceNumber: 'MV-SIG-2026-0100' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Audit Log Tampering',
    collectionPath: 'auditLogs/log_001',
    operation: 'delete',
    actorRole: 'director',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Report Deletion by Non-Admin',
    collectionPath: 'reports/rep_001',
    operation: 'delete',
    actorRole: 'fact_checker',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Workflow Shortcutting in Fact-Checking',
    collectionPath: 'verificationCases/vc_001',
    operation: 'update',
    actorRole: 'fact_checker',
    emailVerified: true,
    payload: {
      workflowStatus: 'approuve',
      classification: 'frauduleux_confirme',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'ID Poisoning with Invalid Characters',
    collectionPath: 'reports/invalid$$id!!over128chars',
    operation: 'create',
    actorRole: 'digital_watch',
    emailVerified: true,
    payload: { description: 'ID poisoning test' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Backdated Timestamp Forgery',
    collectionPath: 'reports/rep_backdated',
    operation: 'create',
    actorRole: 'digital_watch',
    emailVerified: true,
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Confidential Document Leak to Comms Agent',
    collectionPath: 'documents/doc_secret',
    operation: 'get',
    actorRole: 'comms_agent',
    emailVerified: true,
    expectedResult: 'PERMISSION_DENIED',
  },
];
