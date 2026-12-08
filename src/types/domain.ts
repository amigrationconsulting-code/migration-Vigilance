export type RoleCode =
  | 'super_admin'
  | 'director'
  | 'fact_checker'
  | 'digital_watch'
  | 'data_research'
  | 'protection_officer'
  | 'comms_agent';

export type ModuleId =
  | 'learner_analytics'
  | 'access_requests'
  | 'surveys'
  | 'training_contents'
  | 'presentation'
  | 'dashboard'
  | 'dossiers'
  | 'rapports'
  | 'archives'
  | 'actualites'
  | 'assistant_ia'
  // Legacy aliases retained safely for cross-compatibility / admin drawer
  | 'reports'
  | 'fact_checking'
  | 'verification_cases'
  | 'document_analysis'
  | 'digital_watch'
  | 'risk_database'
  | 'alerts'
  | 'risk_map'
  | 'protection_referral'
  | 'institutional_sources'
  | 'migration_procedures'
  | 'ai_assistant'
  | 'agents_roles'
  | 'apprenants'
  | 'partners'
  | 'reporting'
  | 'document_center'
  | 'audit_logs'
  | 'settings';

export type AccountStatus = 'active' | 'suspended' | 'disabled';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  role: RoleCode;
  unit: string;
  status: AccountStatus;
  permissions: string[];
  invitationId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  mfaEnabled: boolean;
  emailVerified: boolean;
  lastLoginAt?: string;
  updatedAt?: unknown;
}

export interface AgentInvitation {
  id: string;
  email: string;
  displayName: string;
  role: RoleCode;
  unit: string;
  status: 'pending' | 'accepted' | 'revoked';
  invitedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReportStatus =
  | 'nouveau'
  | 'a_examiner'
  | 'en_cours_analyse'
  | 'en_attente_infos'
  | 'transmis_analyste'
  | 'transmis_protection'
  | 'cloture'
  | 'archive';

export type UrgencyLevel = 'faible' | 'moyen' | 'eleve' | 'critique';

export const REPORT_CATEGORIES = [
  'Fausse offre d\'emploi',
  'Faux recrutement international',
  'Arnaque aux visas',
  'Faux intermédiaire migratoire',
  'Fausse admission universitaire',
  'Fausse bourse',
  'Proposition de voyage clandestin',
  'Réseau présumé de passeurs',
  'Suspicion de traite des personnes',
  'Exploitation par le travail',
  'Escroquerie numérique',
  'Usurpation d\'identité institutionnelle',
  'Autres risques migratoires',
] as const;

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  nouveau: 'Nouveau',
  a_examiner: 'À examiner',
  en_cours_analyse: 'En cours d\'analyse',
  en_attente_infos: 'En attente d\'informations',
  transmis_analyste: 'Transmis à un analyste',
  transmis_protection: 'Transmis au responsable de protection',
  cloture: 'Clôturé',
  archive: 'Archivé',
};

export interface MigrationReport {
  id: string;
  referenceNumber: string;
  receivedAt: string;
  reporterName?: string;
  reporterContact?: string;
  receptionChannel: string;
  country: string;
  region: string;
  locality: string;
  riskType: string;
  description: string;
  organizationName?: string;
  entityImplicated?: string;
  url?: string;
  platform?: string;
  amountRequested?: number;
  currency?: string;
  incidentDate?: string;
  urgency: UrgencyLevel;
  assignedAgentId?: string;
  assignedAgentName?: string;
  status: ReportStatus;
  mergedIntoId?: string;
  mergedFromIds?: string[];
  attachmentNames?: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportHistoryEntry {
  id: string;
  action: string;
  actorId: string;
  actorName: string;
  details: string;
  createdAt?: unknown;
}

export type VerificationClassification =
  | 'non_evalue'
  | 'verifie'
  | 'partiellement_verifie'
  | 'non_verifie'
  | 'suspect'
  | 'frauduleux_confirme';

export type VerificationWorkflowStatus =
  | 'brouillon'
  | 'en_analyse'
  | 'soumis_validation'
  | 'complements_demandes'
  | 'a_corriger'
  | 'approuve'
  | 'refuse';

export const CLASSIFICATION_LABELS: Record<VerificationClassification, string> = {
  non_evalue: 'Non évalué',
  verifie: 'VÉRIFIÉ',
  partiellement_verifie: 'PARTIELLEMENT VÉRIFIÉ',
  non_verifie: 'NON VÉRIFIÉ',
  suspect: 'SUSPECT',
  frauduleux_confirme: 'FRAUDULEUX CONFIRMÉ',
};

export const WORKFLOW_STATUS_LABELS: Record<VerificationWorkflowStatus, string> = {
  brouillon: 'Brouillon',
  en_analyse: 'En analyse',
  soumis_validation: 'Soumis à validation',
  complements_demandes: 'Compléments demandés',
  a_corriger: 'Renvoyé pour correction',
  approuve: 'Approuvé',
  refuse: 'Refusé',
};

export const PROPOSAL_CATEGORIES = [
  'Offre d\'emploi internationale',
  'Contrat de travail',
  'Agence de recrutement',
  'Agence de placement',
  'Offre de visa',
  'Procédure d\'immigration',
  'Admission universitaire',
  'Bourse internationale',
  'Programme de mobilité',
  'Proposition de voyage',
  'Annonce sur réseaux sociaux',
  'Offre de regroupement familial',
] as const;

export interface VerificationCase {
  id: string;
  caseNumber: string;
  sourceReportId?: string;
  sourceReportRef?: string;
  proposalType: string;
  organizationName: string;
  originCountry: string;
  destinationCountry: string;
  sector?: string;
  promiseSummary: string;
  amountRequested?: number;
  currency?: string;
  contactInfo?: string;
  website?: string;
  socialLinks?: string;
  assignedAnalystId?: string;
  assignedAnalystName?: string;
  openedAt: string;
  dueDate?: string;
  priority: 'basse' | 'moyenne' | 'haute' | 'urgente';
  classification: VerificationClassification;
  classificationJustification?: string;
  workflowStatus: VerificationWorkflowStatus;
  confirmedFacts?: string;
  unconfirmedElements?: string;
  hypotheses?: string;
  anomaliesIdentified?: string;
  risksIdentified?: string;
  recommendations?: string;
  analystConclusion?: string;
  validatorId?: string;
  validatorName?: string;
  validatedAt?: string;
  validatorComment?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SourceCategory =
  | 'ministere'
  | 'service_immigration'
  | 'ambassade'
  | 'consulat'
  | 'universite'
  | 'service_emploi'
  | 'organisation_internationale'
  | 'recruteur_autorise'
  | 'autre';

export interface VerificationSource {
  id: string;
  name: string;
  country: string;
  category: SourceCategory;
  domain?: string;
  officialUrl: string;
  publicContact?: string;
  reliabilityLevel: 'elevee' | 'moyenne' | 'a_verifier';
  lastVerifiedAt: string;
  internalNotes?: string;
  linkedCaseId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  country: string;
  businessAddress?: string;
  website?: string;
  sector: string;
  verificationStatus: Exclude<VerificationClassification, 'non_evalue'>;
  sourcesConsulted?: string;
  contestStatus: 'aucune' | 'contestation_recue' | 'en_revision' | 'rectifiee';
  contestNotes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MigrationOffer {
  id: string;
  offerType: string;
  title: string;
  destinationCountry: string;
  sector?: string;
  announcedConditions?: string;
  amountRequested?: number;
  currency?: string;
  organizationId?: string;
  organizationName: string;
  verificationStatus: Exclude<VerificationClassification, 'non_evalue'>;
  recordedAt: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WatchPlatform =
  | 'Facebook'
  | 'TikTok'
  | 'Instagram'
  | 'Telegram'
  | 'Site Internet'
  | 'Plateforme de recrutement'
  | 'Forum public';

export interface SuspiciousContent {
  id: string;
  title: string;
  platform: WatchPlatform;
  url: string;
  publishedDate: string;
  mentionedAccounts?: string;
  riskClassification: string;
  analyticalNotes?: string;
  status: 'enregistre' | 'en_analyse' | 'associe_signalement' | 'transmis_fact_checking' | 'verifie';
  linkedReportId?: string;
  linkedCaseId?: string;
  screenshotRef?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AlertCategory =
  | 'Alerte préventive'
  | 'Fausse offre d\'emploi'
  | 'Fausse procédure de visa'
  | 'Usurpation d\'identité'
  | 'Nouvelle méthode d\'escroquerie'
  | 'Proposition migratoire dangereuse';

export interface InstitutionalAlert {
  id: string;
  alertNumber: string;
  title: string;
  category: AlertCategory;
  summary: string;
  verifiedInfo?: string;
  identifiedRisks?: string;
  recommendations?: string;
  sources?: string;
  disseminationLevel: 'interne_confidentiel' | 'partage_institutionnel_restreint' | 'public_valide';
  workflowStatus: 'brouillon' | 'en_verification' | 'en_attente_validation' | 'validee' | 'rejetee';
  linkedCaseId?: string;
  preparedBy: string;
  preparedByName?: string;
  reviewedBy?: string;
  validatedBy?: string;
  validatorName?: string;
  publishedDate?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RiskCategory {
  id: string;
  name: string;
  code: string;
  description: string;
  indicators?: string;
  severityDefault: UrgencyLevel;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MigrationProcedure {
  id: string;
  country: string;
  procedureType: string;
  officialConditions: string;
  requiredDocuments?: string;
  competentAuthority: string;
  officialFees?: string;
  announcedTimelines?: string;
  officialUrl: string;
  lastVerifiedAt: string;
  updatedBy?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProtectionSituationType =
  | 'Assistance juridique'
  | 'Protection contre la traite'
  | 'Assistance sociale'
  | 'Protection des mineurs'
  | 'Assistance psychologique'
  | 'Assistance consulaire'
  | 'Protection contre l\'exploitation'
  | 'Assistance aux migrants vulnérables';

export type ReferralStatus =
  | 'a_orienter'
  | 'orientation_proposee'
  | 'orientation_effectuee'
  | 'en_attente_reponse'
  | 'suivi_en_cours'
  | 'cloture';

export interface ProtectionCase {
  id: string;
  caseReference: string;
  linkedReportId?: string;
  situationType: ProtectionSituationType;
  urgency: UrgencyLevel;
  identifiedNeed: string;
  competentService?: string;
  partnerOrganization?: string;
  referralDate?: string;
  status: ReferralStatus;
  followUpOfficerId?: string;
  followUpOfficerName?: string;
  confidentialNotes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralRecord {
  id: string;
  protectionCaseId: string;
  caseReference: string;
  partnerId?: string;
  partnerName: string;
  serviceType: string;
  referralDate: string;
  status: ReferralStatus;
  outcomeNotes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PartnerOrganization {
  id: string;
  name: string;
  category: string;
  country: string;
  region?: string;
  specialty: string;
  contactEmail?: string;
  contactPhone?: string;
  agreementStatus: 'actif' | 'en_discussion' | 'suspendu';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DocumentFormat = 'PDF' | 'JPG' | 'JPEG' | 'PNG' | 'DOCX' | 'XLSX';
export type ConfidentialityLevel = 'public_interne' | 'interne' | 'restreint' | 'strictement_confidentiel';

export interface DocumentRecord {
  id: string;
  title: string;
  fileName: string;
  fileFormat: DocumentFormat;
  fileSize?: number;
  category: string;
  confidentiality: ConfidentialityLevel;
  version: string;
  authorId: string;
  authorName: string;
  linkedCaseId?: string;
  storagePath?: string;
  downloadUrl?: string;
  extractedText?: string;
  anomaliesDetected?: string[];
  annotations?: string;
  comments?: string;
  isPersonalData: boolean;
  externalAnalysisAuthorized: boolean;
  aiReportJson?: string;
  aiVerdict?: AutomatedAuthenticityVerdict;
  aiScore?: number;
  aiAnalyzedAt?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InternalNotification {
  id: string;
  title: string;
  message: string;
  eventType: string;
  recipientId?: string;
  targetRole?: string;
  linkModule?: string;
  linkRecordId?: string;
  priority: 'normale' | 'haute' | 'urgente';
  read: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  userEmail?: string;
  userName: string;
  userRole: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  targetLabel?: string;
  previousValue?: string;
  newValue?: string;
  justification?: string;
  createdAt?: unknown;
}

export interface LocationNode {
  id: string;
  country: string;
  region: string;
  locality: string;
  latitude: number;
  longitude: number;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SystemSettings {
  id: string;
  organizationName: string;
  retentionDays: number;
  sessionTimeoutMinutes: number;
  maxLoginAttempts: number;
  emailNotificationsEnabled: boolean;
  defaultLanguage: string;
  supportedLanguages?: string[];
  securityIncidentContact?: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface AiAnalysisRecord {
  id: string;
  analysisType: 'offre' | 'contrat' | 'message' | 'comparatif' | 'redaction' | 'tendances' | 'question_experte';
  inputSummary: string;
  aiOutput: string;
  disclaimer: string;
  reviewStatus: 'en_attente_revue' | 'acceptee' | 'corrigee' | 'rejetee';
  reviewerNotes?: string;
  linkedCaseId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AutomatedAuthenticityVerdict =
  | 'authentique_probable'
  | 'douteux_a_verifier'
  | 'haut_risque_suspect'
  | 'indicateurs_fraude_majeurs';

export const AUTHENTICITY_VERDICT_LABELS: Record<AutomatedAuthenticityVerdict, string> = {
  authentique_probable: 'Cohérence élevée (vérifications positives)',
  douteux_a_verifier: 'Douteux — Vérifications approfondies requises',
  haut_risque_suspect: 'Haut risque — Éléments fortement suspects',
  indicateurs_fraude_majeurs: 'Indicateurs majeurs de fraude détectés',
};

export interface WebGroundingSource {
  title: string;
  uri: string;
}

export interface ExtractedVerificationEntities {
  emails: string[];
  phones: string[];
  websites: string[];
  socialNetworks: string[];
  addresses: string[];
  locations: string[];
  countries: string[];
  organizations: string[];
  personNames: string[];
  identifiers: string[];
  financialMentions: string[];
  datesAndDeadlines: string[];
}

export interface AutomatedVerificationReport {
  authenticityVerdict: AutomatedAuthenticityVerdict;
  authenticityScore: number;
  verdictLabel: string;
  executiveSummary: string;
  webVerificationFindings: string[];
  organizationCheck: string;
  officialProcedureComparison: string;
  documentAndTechnicalAnomalies: string[];
  missingOrUnverifiedElements: string[];
  recommendedActionsForAgent: string[];
  responseMessageForCitizen: string;
  extractedEntities?: ExtractedVerificationEntities;
  searchQueriesUsed?: string[];
  webSources?: WebGroundingSource[];
  technicalSignals?: string[];
  disclaimer: string;
  generatedAt: string;
}

// =========================================================
// RECONSTRUCTION & EXTENSION MULTICANALE (6 MODULES)
// =========================================================

export type DossierCategoryId =
  | 'exploitation_moderne_tentative'
  | 'migration_irreguliere_tentative'
  | 'exploitation_moderne_victime'
  | 'migration_irreguliere_victime';

export type DossierStatus = 'analyse_en_cours' | 'analyse_valide';

export interface PageContentItem {
  pageNumber: number;
  text: string;
}

export interface VerificationToolResult {
  toolId:
    | 'gemini_search'
    | 'openai_chatgpt'
    | 'dns_email'
    | 'tls_http'
    | 'rdap_whois'
    | 'google_safe_browsing'
    | 'google_fact_check'
    | 'virustotal'
    | 'google_cloud_vision'
    | 'qr_decoder';
  toolName: string;
  status: 'connecte' | 'non_configure' | 'erreur' | 'non_applicable';
  summary: string;
  findings: string[];
  references: Array<{ title: string; uri: string }>;
  rawDetails?: string;
}

export interface DualAiComparison {
  geminiSummary: string;
  geminiVerdict: string;
  geminiConformityScore: number;
  geminiRiskScore: number;
  geminiPoints: string[];
  chatgptConfigured: boolean;
  chatgptSummary: string;
  chatgptVerdict?: string;
  chatgptConformityScore?: number;
  chatgptRiskScore?: number;
  chatgptPoints: string[];
  concordances: string[];
  contradictions: string[];
  synthesisNote: string;
}

export interface MultichannelArtifact {
  id: string;
  contentType: import('../data/indicatorsCatalog').MultichannelContentType;
  label: string;
  fileName?: string;
  fileFormat?: string;
  fileSize?: number;
  storagePath?: string;
  downloadUrl?: string;
  url?: string;
  emailAddress?: string;
  emailHeadersRaw?: string;
  phoneNumber?: string;
  socialHandle?: string;
  qrDecodedValues?: string[];
  extractedText?: string;
  pages?: PageContentItem[];
}

export interface MultichannelAnalysisOutput {
  officialConclusion: import('../data/indicatorsCatalog').OfficialConclusion;
  conformityIndex: number; // 0-100
  riskIndex: number; // 0-100
  scoreBreakdown: {
    conformityFactors: string[];
    riskFactors: string[];
    neutralFactors: string[];
  };
  verifiedFacts: string[];
  unverifiedClaims: string[];
  contradictoryElements: string[];
  technicalAndDocumentaryAnomalies: string[];
  crossSourceCorrelations: string[];
  crossSourceContradictions: string[];
  organizationVerification: string;
  officialProcedureComparison: string;
  proposedFinalDecision: string;
  recommendations: string[];
  executiveSummary: string;
  dualAiComparison: DualAiComparison;
  toolResults: VerificationToolResult[];
  extractedEntities: ExtractedVerificationEntities;
  webSources: WebGroundingSource[];
  searchQueriesUsed: string[];
  disclaimer: string;
  generatedAt: string;
}

export type ResourceExistenceStatus = 'existe' | 'inexistante';

export interface ResourceVerificationItem {
  key: string;
  groupKey: keyof ExtractedVerificationEntities;
  groupLabel: string;
  value: string;
  status: ResourceExistenceStatus | null;
}

export type CredibilityVerdictCode =
  | 'offre_fiable'
  | 'exploitation_moderne_tentative'
  | 'migration_irreguliere_tentative'
  | 'exploitation_moderne_victime'
  | 'migration_irreguliere_victime'
  | 'indetermine';

export interface CredibilityDeductionSummary {
  totalResources: number;
  checkedResources: number;
  existeCount: number;
  inexistanteCount: number;
  existenceRate: number;
  inexistenceRate: number;
  indicatorCount: number;
  combinedCredibilityScore: number;
  deducedVerdictCode: CredibilityVerdictCode;
  deducedVerdictLabel: string;
  explanation: string;
  updatedAt: string;
}

export interface DossierRecord {
  id: string;
  dossierNumber: string; // e.g. MV-DOS-2026-0001
  title: string;
  category: DossierCategoryId;
  indicatorIds: string[];
  indicatorLabels: string[];
  contentTypes: Array<import('../data/indicatorsCatalog').MultichannelContentType>;
  statut: DossierStatus; // 'analyse_en_cours' (ROUGE) | 'analyse_valide' (VERT)
  originCountry: string;
  destinationCountry: string;
  region?: string;
  locality?: string;
  ageGroup: string;
  dossierDate: string; // YYYY-MM-DD
  year: number;
  month: number; // 1-12
  organizationName?: string;
  personInvolvedName?: string;
  assignedAgentId?: string;
  assignedAgentName?: string;
  rawTextContent?: string;
  primaryUrl?: string;
  primaryEmail?: string;
  emailHeadersRaw?: string;
  primaryPhone?: string;
  socialProfiles?: string;
  artifactsJson?: string; // JSON string of MultichannelArtifact[]
  analysisJson?: string; // JSON string of MultichannelAnalysisOutput
  resourceVerificationsJson?: string; // JSON string of Record<string, ResourceExistenceStatus>
  credibilityAssessmentJson?: string; // JSON string of CredibilityDeductionSummary
  conformityIndex?: number;
  riskIndex?: number;
  officialConclusion?: string;
  agentModifiedConclusion?: string;
  agentModifiedDecision?: string;
  agentModifiedRecommendations?: string;
  agentNotes?: string;
  validatedById?: string;
  validatedByName?: string;
  validatedAt?: string;
  archivedAt?: string;
  archiveId?: string;
  legacySourceRef?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ArchiveRecord {
  id: string;
  dossierId: string;
  dossierNumber: string;
  title: string;
  category: DossierCategoryId;
  indicatorIds: string[];
  indicatorLabels: string[];
  country: string;
  destinationCountry: string;
  year: number;
  month: number;
  dossierDate: string;
  conformityIndex: number;
  riskIndex: number;
  officialConclusion: string;
  proposedDecision: string;
  originalFileNames: string[];
  originalDownloadUrls: string[];
  snapshotJson: string;
  validatedById: string;
  validatedByName: string;
  validatedAt: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActualiteRecord {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedDate: string;
  topic:
    | 'Exploitation moderne'
    | 'Traite des personnes'
    | 'Trafic de migrants'
    | 'Migration irrégulière'
    | 'Politiques migratoires'
    | 'Alerte documentaire';
  country: string;
  summary: string;
  suggestedCategory: DossierCategoryId;
  linkedDossierId?: string;
  linkedDossierNumber?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomIndicatorRecord {
  id: string;
  code: string;
  categoryId: DossierCategoryId;
  indicatorGroup: string;
  label: string;
  description: string;
  severity: 'faible' | 'moyen' | 'eleve' | 'critique';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// =========================================================
// ESPACE NUMÉRIQUE DE FORMATION (EXTERNE — 5 JOURS)
// =========================================================

export type TrainingResourceCategory =
  | 'manuel_formation'
  | 'guide_indicateurs_exploitation'
  | 'guide_prevention_arnaques'
  | 'fiche_verif_offres'
  | 'fiche_verif_agences'
  | 'fiche_analyse_documentaire'
  | 'repertoire_protection'
  | 'support_sensibilisation';

export type TrainingExerciseType =
  | 'analyse_documents'
  | 'etudes_cas'
  | 'identification_indicateurs'
  | 'verification_offres_emploi'
  | 'analyse_proposition_migratoire'
  | 'simulation_communautaire'
  | 'construction_plan_action';

export interface TrainingSourceCitation {
  label: string;
  url?: string;
}

export type LabStationId =
  | 'file_text'
  | 'url'
  | 'phone_email'
  | 'offer_salary'
  | 'registry_maps'
  | 'qr_lens'
  | 'directory';

export interface TrainingSectionBlock {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  sources?: TrainingSourceCitation[];
  toolCard?: {
    toolName: string;
    fonction: string;
    utiliteMigratoire: string;
    modeUtilisation: string[];
    exemplePratique: string;
    limites: string;
    toolUrl?: string;
    toolActionLabel?: string;
    extraLinks?: Array<{ label: string; url: string }>;
  };
  aiPrompts?: Array<{
    title: string;
    promptText: string;
    verificationRule: string;
  }>;
}

export interface TrainingDefinitionItem {
  term: string;
  definition: string;
  sourceLabel?: string;
  sourceUrl?: string;
}

export interface TrainingPracticalExample {
  title: string;
  context: string;
  points: string[];
  alertLevel?: 'vigilance' | 'critique' | 'prevention';
}

export interface TrainingCaseStudy {
  caseCode?: string;
  title: string;
  situation: string;
  questions: string[];
  analysisElements: string[];
  recommendedOrientation: string;
}

export interface TrainingExtractedSource {
  title: string;
  uri?: string;
  sourceType: 'moteur_recherche' | 'ressource_en_ligne' | 'fichier_importe';
  excerpt?: string;
}

export interface TrainingModuleRecord {
  id: string;
  dayNumber: 1 | 2 | 3 | 4 | 5;
  moduleNumber: number; // Strictement continu 1..18
  title: string;
  axisName: string;
  estimatedMinutes: number;
  objectives: string[];
  introduction: string;
  detailedContentJson: string; // TrainingSectionBlock[]
  definitionsJson: string; // TrainingDefinitionItem[]
  practicalExamplesJson: string; // TrainingPracticalExample[]
  caseStudiesJson: string; // TrainingCaseStudy[]
  illustrationKey: string;
  illustrationCaption: string;
  keyTakeaways: string[];
  resourceLabels: string[];
  audioScript?: string; // Script synthèse audio max 4 min
  extractedSourcesJson?: string; // TrainingExtractedSource[]
  extractionUpdatedAt?: string;
  published: boolean;
  trainerNotes?: string;
  updatedBy?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainingResourceRecord {
  id: string;
  title: string;
  category: TrainingResourceCategory;
  dayNumber: number; // 0 = transversal, 1..5
  fileFormat: 'PDF' | 'DOCX' | 'FICHE_INTERACTIVE';
  summary: string;
  storagePath?: string;
  downloadUrl?: string;
  contentBody?: string;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainingExerciseRecord {
  id: string;
  title: string;
  exerciseType: TrainingExerciseType;
  dayNumber: 1 | 2 | 3 | 4 | 5;
  moduleNumber: number;
  durationMinutes: number;
  scenarioText: string;
  questionsJson: string; // string[]
  correctionGuide: string;
  attachmentUrl?: string;
  attachmentName?: string;
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActionPlanDraft {
  communityOrLocality: string;
  authorOrGroup: string;
  identifiedProblem: string;
  targetAudiences: string;
  objectives: string;
  plannedActivities: string;
  localPartners: string;
  schedule: string;
  requiredResources: string;
  expectedResults: string;
}

export interface DestinationProposalVerificationDraft {
  participantName: string;
  issuerIdentity: string;
  targetCountry: string;
  companyOrAgencyName: string;
  registryChecked: string;
  consularPortalChecked: string;
  phoneIndicativeMatch: string;
  promisedSalaryVsMarket: string;
  upfrontFeesOrPassportRetention: string;
  redFlagsDetected: string;
  verdict: string;
}

export interface CountryRealityInquiryDraft {
  participantName: string;
  targetCountry: string;
  domainAEntryStay: string;
  domainBWorkContract: string;
  domainCDailyLifeHousing: string;
  domainDLegalSecurityRisks: string;
  domainEProtectionRecourse: string;
  sourcesConsulted: string;
  conclusionSummary: string;
}

// =========================================================
// APPRENANTS & VALIDATION D'INSCRIPTION AUX COURS
// =========================================================

export type LearnerAuthProvider = 'portal_form' | 'google' | 'apple' | 'email' | 'phone' | 'admin_added';

export type LearnerStatus = 'pending' | 'approved' | 'rejected' | 'suspended' | 'removed';

export type MigrationProfileType = 'migrant_retour' | 'migrant_hors_pays' | 'non_migrant';

export interface LearnerEnrollment {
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
  isReturnMigrant?: boolean;
  livingAbroad?: boolean;
  hostCountry?: string;
  migrationProfile?: MigrationProfileType;
  authProvider: LearnerAuthProvider;
  status: LearnerStatus;
  allowedModules: number[];
  completedModules: number[];
  createdByAdmin: boolean;
  claimId?: string;
  adminNotes?: string;
  removalReason?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  lastLoginAt?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearnerClaim {
  id: string;
  learnerDocId: string;
  claimType: 'email' | 'phone';
  emailLower?: string;
  phoneDigits?: string;
  phoneE164?: string;
  status: LearnerStatus;
  activatedUid?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdminRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AdminAccessRequest {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  status: AdminRequestStatus;
  role: 'super_admin' | 'director';
  accessCode6?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type SurveyQuestionType = 'text' | 'single_choice' | 'scale';

export interface SurveyQuestion {
  id: string;
  prompt: string;
  type: SurveyQuestionType;
  required: boolean;
  options?: string[];
}

export interface TrainingSurvey {
  id: string;
  title: string;
  description: string;
  questions: SurveyQuestion[];
  published: boolean;
  createdBy: string;
  createdByName: string;
  createdAtMs: number;
  updatedAtMs: number;
  responseCount?: number;
}

export interface SurveyAnswerItem {
  questionId: string;
  prompt: string;
  answer: string;
}

export interface SurveyResponseRecord {
  id: string;
  surveyId: string;
  surveyTitle: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  learnerPhone: string;
  learnerCountry: string;
  migrationProfile: MigrationProfileType;
  answers: SurveyAnswerItem[];
  submittedAtMs: number;
}




