export interface RelevanceValidationInput {
  title?: string;
  categoryLabel?: string;
  indicatorLabels?: string[];
  rawText?: string;
  url?: string;
  organizationName?: string;
  destinationCountry?: string;
  originCountry?: string;
  hasBinaryAttachment?: boolean;
  /** True when user explicitly runs free expert Q&A rather than analyzing an offer/file/link */
  isExpertQuestion?: boolean;
}

export interface RelevanceValidationResult {
  valid: boolean;
  reason?: string;
  matchedTopics: string[];
  titleOverlapCount: number;
  indicatorOverlapCount: number;
}

const FRENCH_STOPWORDS = new Set([
  'analyse',
  'analyser',
  'directe',
  'direct',
  'dossier',
  'fichier',
  'texte',
  'lien',
  'document',
  'offre',
  'verification',
  'verifier',
  'controle',
  'migration',
  'vigilance',
  'tentative',
  'potentiel',
  'potentielle',
  'victime',
  'avec',
  'sans',
  'pour',
  'dans',
  'entre',
  'chez',
  'vers',
  'sous',
  'mais',
  'donc',
  'elle',
  'nous',
  'vous',
  'leur',
  'leurs',
  'cette',
  'ceux',
  'celle',
  'tous',
  'tout',
  'toute',
  'toutes',
  'plus',
  'moins',
  'autre',
  'autres',
  'etre',
  'avoir',
  'faire',
  'fait',
  'mise',
  'mode',
  'question',
  'experte',
  'laboratoire',
  'pratique',
  'soumis',
  'soumise',
  'exemple',
  'categorie',
  'indicateur',
  'indicateurs',
]);

function normalizeText(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ');
}

function tokenizeMeaningfulWords(input: string): string[] {
  const norm = normalizeText(input);
  const parts = norm.split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !FRENCH_STOPWORDS.has(w));
  return Array.from(new Set(parts));
}

const DOMAIN_TOPIC_PATTERNS: Array<{ topic: string; regex: RegExp }> = [
  {
    topic: 'migration_mobilite',
    regex: /\b(migrant|migration|migratoire|expat|expatriation|diaspora|frontiere|traversee|depart|voyage|itineraire|clandestin|irregulier|regulier|passeur|rabatteur|refugie|asile|residen|sejour|titre de sejour|carte de sejour|prefecture|ofii)\b/i,
  },
  {
    topic: 'visa_consulat_identite',
    regex: /\b(visa|passeport|consulat|consulaire|ambassade|embassy|diplomatique|france-visas|vistoperitalia|tls|vfs|biometr|rdv|lettre d invitation|invitation|autorisation|permis de travail|lmia|eimt|nulla osta|decreto flussi|sponsorship|kafala)\b/i,
  },
  {
    topic: 'emploi_recrutement_contrat',
    regex: /\b(emploi|travail|travailleur|recrutement|recruteur|cabinet|agence|placement|embauche|contrat|cdd|cdi|promesse d embauche|poste|ouvrier|agricole|serre|batiment|btp|chantier|chauffeur|menagere|domestique|nounou|garde|hotel|restauration|nettoyage|entrepot|salaire|remuneration|fiche de paie|bulletin|employeur|rccm|siret|siren|nif|agrement|registre)\b/i,
  },
  {
    topic: 'etudes_bourse',
    regex: /\b(bourse|etude|etudiant|universite|ecole|campus|admission|inscription|campus france|formation|diplome|master|licence)\b/i,
  },
  {
    topic: 'exploitation_traite_abus',
    regex: /\b(exploitation|traite|esclavage|travail force|dette|servitude|confiscation|confisque|retenue|passeport garde|menace|chantage|isolement|violence|abus|harcelement|coercition|hebergement insalubre|surpeuple|sans repos|sous-paye|paye|arnaque|fraude|escroquerie|usurpation|faux document|falsifie)\b/i,
  },
  {
    topic: 'paiement_transfert_contact',
    regex: /\b(fcfa|xof|euro|eur|usd|cad|frais|caution|acompte|billet|assurance voyage|western union|moneygram|ria|wave|orange money|mtn|moov|virement|iban|rib|whatsapp|telegram|facebook|tiktok|email|courriel)\b/i,
  },
  {
    topic: 'protection_droit_international',
    regex: /\b(protection|secours|cnltp|oim|iom|oit|ilo|onudc|unodc|hcr|unhcr|croix-rouge|juridique|plainte|signalement|alerte|palerme|geneve|mineur|victime)\b/i,
  },
];

const OFF_TOPIC_NOISE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: 'recette de cuisine',
    regex: /\b(recette|ingredients|cuisson|four|prechauffer|casserole|beurre|farine|sucre|oignon|ail|sel|poivre|mijoter|bouillir|gateau|sauce|poulet roti)\b/i,
  },
  {
    label: 'sport ou jeu vidéo',
    regex: /\b(ligue des champions|score final|match de foot|mi-temps|penalty|buteur|classement fifa|playstation|xbox|minecraft|fortnite|niveau bonus)\b/i,
  },
  {
    label: 'code informatique sans lien documentaire',
    regex: /\b(console\.log|import react|usestate|docker-compose|npm install|select \* from|public static void|syntaxerror|stacktrace)\b/i,
  },
  {
    label: 'exercice scolaire / mathématiques / fiction',
    regex: /\b(equation du second degre|theoreme de pythagore|calculer la derivee|chapitre premier il etait une fois)\b/i,
  },
];

// Indicator keyword mapping so we verify coherence when specific indicators are picked
const INDICATOR_THEME_HINTS: Array<{ indicatorRegex: RegExp; contentRegex: RegExp }> = [
  {
    indicatorRegex: /passeport|piece d identite|document/i,
    contentRegex: /\b(passeport|identite|carte|visa|papier|document|piece|attestation|contrat|cachet|tampon|qr|lettre)\b/i,
  },
  {
    indicatorRegex: /frais|paiement|dette|argent|salaire/i,
    contentRegex: /\b(fcfa|xof|eur|euro|usd|cad|argent|payer|frais|prix|tarif|montant|dette|rembours|salaire|paie|caution|wave|orange|mtn|western|moneygram|virement|iban)\b/i,
  },
  {
    indicatorRegex: /emploi|recrutement|contrat|travail|exploitation/i,
    contentRegex: /\b(emploi|travail|contrat|recrut|agence|embauche|poste|ouvrier|menagere|domestique|salaire|heures|employeur|entreprise|societe)\b/i,
  },
  {
    indicatorRegex: /visa|ambassade|consulat|usurpation|site|lien|numerique/i,
    contentRegex: /\b(visa|ambassade|consulat|ministere|gouv|http|www|site|lien|email|@|whatsapp|telegram|facebook|portail)\b/i,
  },
  {
    indicatorRegex: /passage|traversee|clandestin|passeur|route|detresse|violence/i,
    contentRegex: /\b(passeur|traversee|mer|pirogue|desert|libye|tunisie|maroc|frontiere|clandestin|irregulier|route|convoi|detresse|menace|violence|bloque|prison|secours)\b/i,
  },
];

export function validateAnalysisRelevance(input: RelevanceValidationInput): RelevanceValidationResult {
  const combinedSource = [
    input.rawText || '',
    input.url || '',
    input.organizationName || '',
  ]
    .join(' ')
    .trim();

  // If there is a binary upload (scanned PDF / photo) and minimal client text, let backend Gemini OCR + schema inspect the image/PDF directly
  if (input.hasBinaryAttachment && combinedSource.replace(/\s+/g, '').length < 15) {
    return {
      valid: true,
      matchedTopics: ['piece_jointe_binaire'],
      titleOverlapCount: 0,
      indicatorOverlapCount: 0,
    };
  }

  // Reject empty or gibberish text
  const alphaChars = (combinedSource.match(/[a-zA-ZÀ-ÖØ-öø-ÿ]/g) || []).length;
  if (combinedSource.length < 8 || (alphaChars < 5 && !input.url)) {
    return {
      valid: false,
      reason:
        'Contenu rejeté automatiquement : le texte ou document fourni est vide, illisible ou ne contient aucune information exploitable.',
      matchedTopics: [],
      titleOverlapCount: 0,
      indicatorOverlapCount: 0,
    };
  }

  // Detect obvious repetitive keyboard spam (e.g., "aaaaaaaaaaaa" or "asdfasdfasdf")
  if (/(.)\1{7,}/.test(combinedSource.replace(/\s+/g, ''))) {
    return {
      valid: false,
      reason:
        'Contenu rejeté automatiquement : le texte saisi semble être une suite répétitive sans signification analytique.',
      matchedTopics: [],
      titleOverlapCount: 0,
      indicatorOverlapCount: 0,
    };
  }

  const normalizedContent = normalizeText(combinedSource);
  const normalizedUrl = normalizeText(input.url || '');

  // Check Migration Vigilance domain relevance
  const matchedTopics: string[] = [];
  for (const tp of DOMAIN_TOPIC_PATTERNS) {
    if (tp.regex.test(normalizedContent)) {
      matchedTopics.push(tp.topic);
    }
  }

  // Count off-topic noise hits
  const noiseHits = OFF_TOPIC_NOISE_PATTERNS.filter((n) => n.regex.test(normalizedContent));

  // If user submitted only a URL, verify it isn't obviously unrelated entertainment/cookbook unless mentioned
  const isUrlOnlySubmission = Boolean(input.url && (input.rawText || '').trim().length < 25);

  // Check overlap with declared Title (excluding generic prefixes)
  const titleTokens = tokenizeMeaningfulWords(input.title || '');
  let titleOverlapCount = 0;
  for (const tok of titleTokens) {
    const stem = tok.slice(0, Math.min(tok.length, 5));
    if (normalizedContent.includes(stem)) {
      titleOverlapCount += 1;
    }
  }

  // Check overlap with destination / origin country when explicitly set
  const explicitDest = normalizeText(input.destinationCountry || '');
  const hasExplicitDest =
    explicitDest.length >= 3 && explicitDest !== 'non precise' && explicitDest !== 'non précisé';
  const destMatched = hasExplicitDest && normalizedContent.includes(explicitDest);

  // Check overlap with Selected Indicators
  const indList = (input.indicatorLabels || []).filter(Boolean);
  const indTokens = tokenizeMeaningfulWords(indList.join(' '));
  let indicatorOverlapCount = 0;
  for (const tok of indTokens) {
    const stem = tok.slice(0, Math.min(tok.length, 5));
    if (normalizedContent.includes(stem)) {
      indicatorOverlapCount += 1;
    }
  }
  // Also count thematic matches for selected indicators
  for (const indLabel of indList) {
    for (const rule of INDICATOR_THEME_HINTS) {
      if (rule.indicatorRegex.test(indLabel) && rule.contentRegex.test(normalizedContent)) {
        indicatorOverlapCount += 1;
        break;
      }
    }
  }

  // Rule 1: Reject immediately if clear off-topic noise (recipe/sports/code/school math) AND zero migration topics
  if (noiseHits.length > 0 && matchedTopics.length === 0) {
    return {
      valid: false,
      reason: `Contenu rejeté automatiquement : ce texte/fichier (${noiseHits[0].label}) n’a aucun rapport avec la migration, le recrutement, les visas, les documents de voyage ou les indicateurs de Migration Vigilance.`,
      matchedTopics,
      titleOverlapCount,
      indicatorOverlapCount,
    };
  }

  // Rule 2: Non-URL-only submission must have at least 1 Migration Vigilance topic OR explicit overlap with title/indicators/destination
  if (!isUrlOnlySubmission && matchedTopics.length === 0 && titleOverlapCount === 0 && indicatorOverlapCount === 0 && !destMatched) {
    return {
      valid: false,
      reason:
        'Contenu rejeté automatiquement : le fichier ou texte soumis ne correspond ni au titre de l’analyse, ni aux indicateurs sélectionnés, ni au domaine de la vigilance migratoire.',
      matchedTopics,
      titleOverlapCount,
      indicatorOverlapCount,
    };
  }

  // Rule 3: When a specific custom title was written (1+ meaningful keywords) AND specific indicators were selected,
  // reject if the content matches zero title keywords AND zero indicator themes AND looks unrelated
  if (
    !input.isExpertQuestion &&
    !isUrlOnlySubmission &&
    titleTokens.length >= 1 &&
    indList.length > 0 &&
    titleOverlapCount === 0 &&
    indicatorOverlapCount === 0 &&
    !destMatched &&
    matchedTopics.length <= 1
  ) {
    return {
      valid: false,
      reason:
        `Contenu rejeté automatiquement : les informations soumises ne présentent aucun lien avec le titre (« ${input.title} ») ni avec les indicateurs choisis (${indList.slice(0, 2).join(', ')}). Vérifiez votre document ou mettez à jour le titre et les indicateurs.`,
      matchedTopics,
      titleOverlapCount,
      indicatorOverlapCount,
    };
  }

  // Rule 4: For URL-only submissions, reject invalid/local/clearly off-topic domains (music streaming, recipes, gaming, etc.)
  if (isUrlOnlySubmission) {
    if (!/^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(normalizedUrl.startsWith('http') ? normalizedUrl : `https://${normalizedUrl}`)) {
      return {
        valid: false,
        reason: 'Lien rejeté automatiquement : l’adresse URL saisie n’est pas valide (exemple : https://exemple.org/offre).',
        matchedTopics,
        titleOverlapCount,
        indicatorOverlapCount,
      };
    }
    if (/(spotify\.com|netflix\.com|deezer\.com|marmiton\.org|750g\.com|cuisineaz\.com|lequipe\.fr|twitch\.tv|allocine\.fr|primevideo\.com|disneyplus\.com|steampowered\.com|roblox\.com|wikipedia\.org\/wiki\/recette)/i.test(normalizedUrl)) {
      return {
        valid: false,
        reason:
          'Lien rejeté automatiquement : ce site de divertissement, sport ou cuisine n’a aucun rapport avec les indicateurs et la vérification migratoire.',
        matchedTopics,
        titleOverlapCount,
        indicatorOverlapCount,
      };
    }
    if (
      titleTokens.length >= 1 &&
      indList.length > 0 &&
      titleOverlapCount === 0 &&
      indicatorOverlapCount === 0 &&
      matchedTopics.length === 0 &&
      !destMatched
    ) {
      return {
        valid: false,
        reason:
          `Lien rejeté automatiquement : l’adresse saisie (« ${input.url} ») ne présente aucun lien avec le titre (« ${input.title} ») ni avec les indicateurs sélectionnés.`,
        matchedTopics,
        titleOverlapCount,
        indicatorOverlapCount,
      };
    }
  }

  return {
    valid: true,
    matchedTopics,
    titleOverlapCount,
    indicatorOverlapCount,
  };
}
