import {
  CredibilityDeductionSummary,
  CredibilityVerdictCode,
  DossierCategoryId,
  ExtractedVerificationEntities,
  ResourceExistenceStatus,
  ResourceVerificationItem,
} from '../types/domain';

export const ENTITY_VERIFICATION_GROUPS: Array<{
  key: keyof ExtractedVerificationEntities;
  label: string;
}> = [
  { key: 'emails', label: 'Adresses e-mail' },
  { key: 'phones', label: 'Téléphones / WhatsApp' },
  { key: 'websites', label: 'Sites web & URLs' },
  { key: 'socialNetworks', label: 'Réseaux sociaux & messageries' },
  { key: 'addresses', label: 'Adresses physiques / postales' },
  { key: 'locations', label: 'Localités / Villes / Régions' },
  { key: 'countries', label: 'Pays concernés' },
  { key: 'organizations', label: 'Organisations / Entités' },
  { key: 'personNames', label: 'Personnes / Interlocuteurs' },
  { key: 'identifiers', label: 'Identifiants légaux & références' },
  { key: 'financialMentions', label: 'Mentions financières & paiements' },
  { key: 'datesAndDeadlines', label: 'Dates & échéances relevées' },
];

export function makeVerificationKey(
  groupKey: keyof ExtractedVerificationEntities,
  value: string
): string {
  return `${groupKey}::${value.trim().toLowerCase()}`;
}

export function buildResourceVerificationItems(
  entities: ExtractedVerificationEntities,
  savedMap: Record<string, ResourceExistenceStatus | null> = {}
): ResourceVerificationItem[] {
  const items: ResourceVerificationItem[] = [];
  for (const grp of ENTITY_VERIFICATION_GROUPS) {
    const values = entities[grp.key] || [];
    for (const val of values) {
      const key = makeVerificationKey(grp.key, val);
      items.push({
        key,
        groupKey: grp.key,
        groupLabel: grp.label,
        value: val,
        status: savedMap[key] ?? null,
      });
    }
  }
  return items;
}

const CATEGORY_DEDUCTION_LABELS: Record<DossierCategoryId, { code: CredibilityVerdictCode; label: string }> = {
  exploitation_moderne_tentative: {
    code: 'exploitation_moderne_tentative',
    label: 'Tentative d’exploitation moderne',
  },
  migration_irreguliere_tentative: {
    code: 'migration_irreguliere_tentative',
    label: 'Tentative liée à la migration irrégulière',
  },
  exploitation_moderne_victime: {
    code: 'exploitation_moderne_victime',
    label: 'Victime potentielle d’exploitation moderne',
  },
  migration_irreguliere_victime: {
    code: 'migration_irreguliere_victime',
    label: 'Victime potentielle liée à la migration irrégulière',
  },
};

export function computeCredibilityDeduction(params: {
  entities: ExtractedVerificationEntities;
  verifications: Record<string, ResourceExistenceStatus | null>;
  indicatorCount: number;
  category: DossierCategoryId;
  aiConformityIndex?: number;
  aiRiskIndex?: number;
}): CredibilityDeductionSummary {
  const items = buildResourceVerificationItems(params.entities, params.verifications);
  const totalResources = items.length;
  let existeCount = 0;
  let inexistanteCount = 0;

  for (const it of items) {
    if (it.status === 'existe') existeCount += 1;
    else if (it.status === 'inexistante') inexistanteCount += 1;
  }

  const checkedResources = existeCount + inexistanteCount;
  const existenceRate =
    checkedResources > 0 ? Math.round((existeCount / checkedResources) * 100) : 0;
  const inexistenceRate =
    checkedResources > 0 ? 100 - existenceRate : 0;

  // Risk penalty from indicators (0..4+ indicators)
  const indicatorPenalty = Math.min(75, params.indicatorCount * 16);
  const aiConf = params.aiConformityIndex ?? 50;
  const aiRisk = params.aiRiskIndex ?? 50;

  // Combined credibility score blends checked existence rate (55%), AI conformity/inverse risk (25%), and indicator penalty (20%+)
  let combinedCredibilityScore = 50;
  if (checkedResources > 0) {
    const baseFromChecks = existenceRate * 0.65 + (aiConf + (100 - aiRisk)) * 0.5 * 0.35;
    combinedCredibilityScore = Math.max(
      0,
      Math.min(100, Math.round(baseFromChecks - indicatorPenalty * 0.65))
    );
  } else {
    combinedCredibilityScore = Math.max(
      0,
      Math.min(100, Math.round((aiConf + (100 - aiRisk)) * 0.5 - indicatorPenalty * 0.5))
    );
  }

  let deducedVerdictCode: CredibilityVerdictCode = 'indetermine';
  let deducedVerdictLabel = 'Vérification des ressources en attente';
  let explanation =
    'Cochez « Existe » ou « Inexistante » devant les ressources identifiées pour calculer le taux de vérification et la déduction combinée.';

  if (checkedResources > 0) {
    if (
      existenceRate >= 75 &&
      inexistenceRate <= 25 &&
      params.indicatorCount <= 1 &&
      combinedCredibilityScore >= 70 &&
      params.category !== 'exploitation_moderne_victime' &&
      params.category !== 'migration_irreguliere_victime'
    ) {
      deducedVerdictCode = 'offre_fiable';
      deducedVerdictLabel = 'Offre ou promotion fiable';
      explanation = `${existenceRate}% des ressources vérifiées existent réellement (${existeCount}/${checkedResources}) avec ${params.indicatorCount} indicateur(s) de risque. Crédibilité combinée élevée (${combinedCredibilityScore}/100) : proposition cohérente et fiable sous réserve de validation finale.`;
    } else if (
      existenceRate >= 60 &&
      params.indicatorCount === 0 &&
      combinedCredibilityScore >= 65
    ) {
      deducedVerdictCode = 'offre_fiable';
      deducedVerdictLabel = 'Offre ou promotion fiable';
      explanation = `${existenceRate}% des ressources vérifiées sont confirmées (${existeCount}/${checkedResources}) et aucun indicateur de risque n’est retenu (${combinedCredibilityScore}/100).`;
    } else {
      const mapped = CATEGORY_DEDUCTION_LABELS[params.category];
      deducedVerdictCode = mapped.code;
      deducedVerdictLabel = mapped.label;
      explanation = `${inexistenceRate}% des ressources vérifiées sont inexistantes ou fictives (${inexistanteCount}/${checkedResources}) et ${params.indicatorCount} indicateur(s) d’alerte ont été retenu(s). Score de crédibilité combiné : ${combinedCredibilityScore}/100 → déduction : ${mapped.label}.`;
    }
  } else if (params.indicatorCount > 0 || aiRisk >= 60) {
    const mapped = CATEGORY_DEDUCTION_LABELS[params.category];
    deducedVerdictCode = mapped.code;
    deducedVerdictLabel = mapped.label;
    explanation = `${params.indicatorCount} indicateur(s) de risque sélectionné(s) (risque IA ${aiRisk}/100). Veuillez cocher « Existe » / « Inexistante » devant chaque ressource extraite pour affiner le taux de crédibilité.`;
  }

  return {
    totalResources,
    checkedResources,
    existeCount,
    inexistanteCount,
    existenceRate,
    inexistenceRate,
    indicatorCount: params.indicatorCount,
    combinedCredibilityScore,
    deducedVerdictCode,
    deducedVerdictLabel,
    explanation,
    updatedAt: new Date().toISOString(),
  };
}
