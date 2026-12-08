import { ModuleId, RoleCode } from '../types/domain';

export interface RoleMetadata {
  code: RoleCode;
  label: string;
  shortLabel: string;
  description: string;
  defaultUnit: string;
  allowedModules: ModuleId[];
  permissions: string[];
}

export const ROLE_DEFINITIONS: Record<RoleCode, RoleMetadata> = {
  super_admin: {
    code: 'super_admin',
    label: 'Super administrateur',
    shortLabel: 'Super Admin',
    description: 'Accès complet : Analyse apprenants, validations, formulaires, formation, observatoire et gouvernance.',
    defaultUnit: 'Administration & Gouvernance',
    allowedModules: [
      'learner_analytics',
      'access_requests',
      'surveys',
      'training_contents',
      'presentation',
      'dashboard',
      'dossiers',
      'rapports',
      'archives',
      'actualites',
      'assistant_ia',
      'agents_roles',
      'apprenants',
      'audit_logs',
      'settings',
    ],
    permissions: ['*'],
  },
  director: {
    code: 'director',
    label: 'Administrateur / Coordinateur',
    shortLabel: 'Coordinateur',
    description: 'Suivi et évaluation des apprenants, validation des demandes, sondages, contenus de formation et observatoire.',
    defaultUnit: 'Direction & Coordination',
    allowedModules: [
      'learner_analytics',
      'access_requests',
      'surveys',
      'training_contents',
      'presentation',
      'dashboard',
      'dossiers',
      'rapports',
      'archives',
      'actualites',
      'assistant_ia',
      'agents_roles',
      'apprenants',
      'audit_logs',
    ],
    permissions: [
      'dashboard.view',
      'dossiers.manage',
      'cases.assign',
      'cases.validate',
      'reports.export',
      'archives.view',
      'audit.view',
    ],
  },
  fact_checker: {
    code: 'fact_checker',
    label: 'Analyste en fact-checking',
    shortLabel: 'Analyste FC',
    description: 'Analyse multicanale des documents, sites, emails, offres et vérification documentaire.',
    defaultUnit: 'Unité Fact-Checking & Renseignement',
    allowedModules: [
      'training_contents',
      'presentation',
      'dashboard',
      'dossiers',
      'rapports',
      'archives',
      'actualites',
      'assistant_ia',
    ],
    permissions: [
      'dashboard.view',
      'dossiers.verify',
      'documents.analyze',
      'sources.manage',
      'ai.assist',
    ],
  },
  digital_watch: {
    code: 'digital_watch',
    label: 'Agent de veille numérique',
    shortLabel: 'Veille numérique',
    description: 'Veille du journal d’actualités, suivi des publications et transmission vers le Centre d’analyse.',
    defaultUnit: 'Veille Numérique & Actualités',
    allowedModules: [
      'presentation',
      'dashboard',
      'dossiers',
      'archives',
      'actualites',
      'assistant_ia',
    ],
    permissions: [
      'dashboard.view',
      'watch.record',
      'dossiers.create',
    ],
  },
  data_research: {
    code: 'data_research',
    label: 'Responsable des données et de la recherche',
    shortLabel: 'Données & Recherche',
    description: 'Statistiques consolidées, analyse apprenants, sondages, rapports mensuels/annuels et archives.',
    defaultUnit: 'Données & Recherche',
    allowedModules: [
      'learner_analytics',
      'surveys',
      'training_contents',
      'presentation',
      'dashboard',
      'dossiers',
      'rapports',
      'archives',
      'actualites',
      'assistant_ia',
    ],
    permissions: [
      'dashboard.view',
      'analytics.view',
      'reports.export_anonymized',
    ],
  },
  protection_officer: {
    code: 'protection_officer',
    label: 'Responsable protection et référencement',
    shortLabel: 'Protection',
    description: 'Analyse des dossiers impliquant des victimes potentielles et suivi des archives.',
    defaultUnit: 'Unité Protection & Référencement',
    allowedModules: [
      'presentation',
      'dashboard',
      'dossiers',
      'rapports',
      'archives',
      'actualites',
      'assistant_ia',
    ],
    permissions: [
      'dashboard.view',
      'protection.manage',
      'reports.read',
    ],
  },
  comms_agent: {
    code: 'comms_agent',
    label: 'Agent de communication',
    shortLabel: 'Communication',
    description: 'Consultation des synthèses validées, journal d’actualités et rapports institutionnels.',
    defaultUnit: 'Communication Institutionnelle',
    allowedModules: [
      'presentation',
      'dashboard',
      'rapports',
      'archives',
      'actualites',
    ],
    permissions: [
      'dashboard.view',
      'documents.public_internal',
    ],
  },
};

export function canAccessModule(role: RoleCode | undefined, moduleId: ModuleId): boolean {
  if (!role) return false;
  return ROLE_DEFINITIONS[role]?.allowedModules.includes(moduleId) ?? false;
}

export function canManageAlerts(role: RoleCode | undefined): boolean {
  return role === 'super_admin' || role === 'director' || role === 'fact_checker' || role === 'comms_agent';
}

export function canApproveValidation(role: RoleCode | undefined): boolean {
  return role === 'super_admin' || role === 'director';
}

export function canAccessProtection(role: RoleCode | undefined): boolean {
  return role === 'super_admin' || role === 'director' || role === 'protection_officer';
}

export function canAccessConfidentialDocs(role: RoleCode | undefined): boolean {
  return role === 'super_admin' || role === 'director' || role === 'protection_officer';
}

export function canAccessRestrictedDocs(role: RoleCode | undefined): boolean {
  return (
    role === 'super_admin' ||
    role === 'director' ||
    role === 'fact_checker' ||
    role === 'protection_officer' ||
    role === 'data_research'
  );
}

export function canReadRawReports(role: RoleCode | undefined): boolean {
  return role !== undefined && role !== 'comms_agent';
}
