export type DossierCategoryId =
  | 'exploitation_moderne_tentative'
  | 'migration_irreguliere_tentative'
  | 'exploitation_moderne_victime'
  | 'migration_irreguliere_victime';

export interface DossierCategoryDef {
  id: DossierCategoryId;
  code: 'A' | 'B' | 'C' | 'D';
  shortLabel: string;
  label: string;
  description: string;
  accentColor: string;
}

export const DOSSIER_CATEGORIES: DossierCategoryDef[] = [
  {
    id: 'exploitation_moderne_tentative',
    code: 'A',
    shortLabel: 'Tentatives exploitation moderne',
    label: 'A. Tentatives d’exploitation moderne',
    description:
      'Offres, propositions de recrutement, contrats, annonces ou démarches présentant des signaux de travail forcé, servitude pour dette, rétention de documents ou exploitation économique/domestique.',
    accentColor: '#DC2626',
  },
  {
    id: 'migration_irreguliere_tentative',
    code: 'B',
    shortLabel: 'Tentatives migration irrégulière',
    label: 'B. Tentatives liées à la migration irrégulière',
    description:
      'Propositions de passage clandestin, faux visas, filières de passeurs, usurpations consulaires ou contournement des voies migratoires légales.',
    accentColor: '#D97706',
  },
  {
    id: 'exploitation_moderne_victime',
    code: 'C',
    shortLabel: 'Victimes potentielles exploitation',
    label: 'C. Victimes potentielles d’exploitation moderne',
    description:
      'Dossiers documentant des personnes potentiellement exposées ou soumises à une exploitation active (confiscation de passeport, contrainte financière, isolement, abus).',
    accentColor: '#7C3AED',
  },
  {
    id: 'migration_irreguliere_victime',
    code: 'D',
    shortLabel: 'Victimes potentielles migration irrég.',
    label: 'D. Victimes potentielles liées à la migration irrégulière',
    description:
      'Dossiers concernant des personnes affectées par un itinéraire irrégulier, une escroquerie migratoire subie, une détention ou une mise en danger.',
    accentColor: '#0284C7',
  },
];

export const DOSSIER_CATEGORY_MAP: Record<DossierCategoryId, DossierCategoryDef> = {
  exploitation_moderne_tentative: DOSSIER_CATEGORIES[0],
  migration_irreguliere_tentative: DOSSIER_CATEGORIES[1],
  exploitation_moderne_victime: DOSSIER_CATEGORIES[2],
  migration_irreguliere_victime: DOSSIER_CATEGORIES[3],
};

export interface IndicatorDefinition {
  id: string;
  code: string;
  categoryId: DossierCategoryId;
  indicatorGroup: string;
  label: string;
  description: string;
  severity: 'faible' | 'moyen' | 'eleve' | 'critique';
}

export const PREDEFINED_INDICATORS: IndicatorDefinition[] = [
  // A. Tentatives d'exploitation moderne
  {
    id: 'ind_a1',
    code: 'EXP-T-01',
    categoryId: 'exploitation_moderne_tentative',
    indicatorGroup: 'Conditions contractuelles abusives',
    label: 'Salaire disproportionné sans qualification ou contrat flou',
    description: 'Promesse de rémunération anormalement élevée sans vérification de compétences ni descriptif précis de poste.',
    severity: 'eleve',
  },
  {
    id: 'ind_a2',
    code: 'EXP-T-02',
    categoryId: 'exploitation_moderne_tentative',
    indicatorGroup: 'Endettement & Frais de recrutement',
    label: 'Avance de frais de voyage remboursable sur salaire (servitude pour dette)',
    description: 'Engagement imposant le remboursement de frais exorbitants via retenues salariales à l’arrivée.',
    severity: 'critique',
  },
  {
    id: 'ind_a3',
    code: 'EXP-T-03',
    categoryId: 'exploitation_moderne_tentative',
    indicatorGroup: 'Restrictions de liberté annoncées',
    label: 'Clause de remise du passeport ou d’isolement chez l’employeur',
    description: 'Mention de conservation des pièces d’identité par l’employeur ou d’interdiction de quitter le lieu de travail.',
    severity: 'critique',
  },
  {
    id: 'ind_a4',
    code: 'EXP-T-04',
    categoryId: 'exploitation_moderne_tentative',
    indicatorGroup: 'Recrutement domestique ou secteur à risque',
    label: 'Recrutement informel via messagerie pour travail domestique / BTP / hôtellerie',
    description: 'Absence d’agence agréée, contact exclusif sur WhatsApp/Telegram, aucune immatriculation vérifiable.',
    severity: 'eleve',
  },
  {
    id: 'ind_a5',
    code: 'EXP-T-05',
    categoryId: 'exploitation_moderne_tentative',
    indicatorGroup: 'Substitution de contrat',
    label: 'Promesse orale divergente des clauses écrites du projet de contrat',
    description: 'Contradiction entre l’annonce initiale et les conditions juridiques ou horaires stipulées.',
    severity: 'moyen',
  },

  // B. Tentatives liées à la migration irrégulière
  {
    id: 'ind_b1',
    code: 'MIG-T-01',
    categoryId: 'migration_irreguliere_tentative',
    indicatorGroup: 'Falsification & Faux documents',
    label: 'Promesse de « visa garanti », « sans entretien » ou « sans refus »',
    description: 'Allégation incompatible avec les prérogatives souveraines des autorités consulaires.',
    severity: 'critique',
  },
  {
    id: 'ind_b2',
    code: 'MIG-T-02',
    categoryId: 'migration_irreguliere_tentative',
    indicatorGroup: 'Usurpation institutionnelle',
    label: 'Usage d’adresse mail gratuite ou domaine imitant un ministère / ambassade',
    description: 'Décalage technique entre l’entité officielle revendiquée et le domaine réel de contact ou de site web.',
    severity: 'critique',
  },
  {
    id: 'ind_b3',
    code: 'MIG-T-03',
    categoryId: 'migration_irreguliere_tentative',
    indicatorGroup: 'Contournement des voies légales',
    label: 'Proposition d’itinéraire clandestin, faux billet ou contournement frontalier',
    description: 'Incitation à voyager sans titre légal ou via des passeurs / filières informelles.',
    severity: 'critique',
  },
  {
    id: 'ind_b4',
    code: 'MIG-T-04',
    categoryId: 'migration_irreguliere_tentative',
    indicatorGroup: 'Escroquerie financière migratoire',
    label: 'Demande de paiement anticipé par transfert rapide / mobile money / crypto',
    description: 'Exigence urgente de fonds via Western Union, MoneyGram, Wave, Orange Money, MTN ou crypto-actifs.',
    severity: 'eleve',
  },
  {
    id: 'ind_b5',
    code: 'MIG-T-05',
    categoryId: 'migration_irreguliere_tentative',
    indicatorGroup: 'Fausse admission ou bourse',
    label: 'Lettre d’admission universitaire ou bourse non reconnue par l’établissement',
    description: 'Document dépourvu de référence vérifiable ou comportant des anomalies typographiques/cachets.',
    severity: 'eleve',
  },

  // C. Victimes potentielles d'exploitation moderne
  {
    id: 'ind_c1',
    code: 'EXP-V-01',
    categoryId: 'exploitation_moderne_victime',
    indicatorGroup: 'Confiscation & Contrôle',
    label: 'Confiscation effective des documents d’identité ou du téléphone',
    description: 'Personne privée de son passeport ou de ses moyens de communication par un tiers.',
    severity: 'critique',
  },
  {
    id: 'ind_c2',
    code: 'EXP-V-02',
    categoryId: 'exploitation_moderne_victime',
    indicatorGroup: 'Travail forcé & Non-paiement',
    label: 'Rétention de salaire, horaires extrêmes et menaces de dénonciation',
    description: 'Exploitation économique accompagnée de menaces d’expulsion ou de représailles.',
    severity: 'critique',
  },
  {
    id: 'ind_c3',
    code: 'EXP-V-03',
    categoryId: 'exploitation_moderne_victime',
    indicatorGroup: 'Vulnérabilité & Mineurs',
    label: 'Situation impliquant un mineur ou une personne en isolement linguistique',
    description: 'Facteur de vulnérabilité aggravée nécessitant une vigilance et une orientation protégée.',
    severity: 'critique',
  },
  {
    id: 'ind_c4',
    code: 'EXP-V-04',
    categoryId: 'exploitation_moderne_victime',
    indicatorGroup: 'Contrainte financière active',
    label: 'Dette imposée utilisée comme moyen de coercition',
    description: 'Exigence de remboursement arbitraire empêchant la rupture de la relation de travail.',
    severity: 'eleve',
  },

  // D. Victimes potentielles liées à la migration irrégulière
  {
    id: 'ind_d1',
    code: 'MIG-V-01',
    categoryId: 'migration_irreguliere_victime',
    indicatorGroup: 'Escroquerie subie',
    label: 'Versement effectué auprès d’un faux intermédiaire ou faux agent consulaire',
    description: 'Préjudice financier consécutif à la remise de faux documents ou à la disparition du recruteur.',
    severity: 'eleve',
  },
  {
    id: 'ind_d2',
    code: 'MIG-V-02',
    categoryId: 'migration_irreguliere_victime',
    indicatorGroup: 'Mise en danger sur itinéraire',
    label: 'Personne bloquée, abandonnée ou exposée en transit irrégulier',
    description: 'Signalement documentant une rupture d’assistance, détention administrative ou abandon en route.',
    severity: 'critique',
  },
  {
    id: 'ind_d3',
    code: 'MIG-V-03',
    categoryId: 'migration_irreguliere_victime',
    indicatorGroup: 'Faux titre détecté à l’embarquement',
    label: 'Découverte d’un faux visa ou d’un faux contrat après paiement',
    description: 'Document invalidé par vérification officielle ou refus d’embarquement / d’entrée.',
    severity: 'eleve',
  },
];

export type MultichannelContentType =
  | 'document_fichier'
  | 'texte_redactionnel'
  | 'site_internet'
  | 'email_communication'
  | 'profil_reseau_social'
  | 'publication_annonce'
  | 'entreprise_organisation'
  | 'offre_emploi_recrutement'
  | 'plateforme_recrutement_immigration'
  | 'lien_qrcode_reference'
  | 'image_visuel'
  | 'video_audiovisuel'
  | 'telephone_professionnel'
  | 'identite_numerique';

export interface MultichannelCriteriaDef {
  id: MultichannelContentType;
  label: string;
  shortLabel: string;
  criteria: string[];
  acceptedInputs: string;
}

export const MULTICHANNEL_TYPES: MultichannelCriteriaDef[] = [
  {
    id: 'document_fichier',
    label: '1. Documents et fichiers',
    shortLabel: 'Document / Fichier',
    acceptedInputs: 'PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, JPG, JPEG, PNG',
    criteria: [
      'Extraction multi-pages avec pagination conservée (Page N)',
      'OCR visuel des documents scannés et cachets',
      'Cohérence formelle, références légales et dates',
      'Détection des contradictions et clauses abusives',
    ],
  },
  {
    id: 'texte_redactionnel',
    label: '2. Textes et contenus rédactionnels',
    shortLabel: 'Texte rédactionnel',
    acceptedInputs: 'Lettre, offre, proposition de visa, partenariat, message copié-collé',
    criteria: [
      'Cohérence interne des informations et dates',
      'Exactitude et existence des institutions mentionnées',
      'Cohérence des procédures administratives annoncées',
      'Détection des promesses trompeuses et affirmations non justifiées',
    ],
  },
  {
    id: 'site_internet',
    label: '3. Sites Internet',
    shortLabel: 'Site Internet',
    acceptedInputs: 'URL complète (https://...)',
    criteria: [
      'Identité domaine : RDAP/WHOIS, date création, registrar, hébergement',
      'Inspection certificat HTTPS/TLS et comparaison avec domaines officiels',
      'Mentions légales, adresse physique, n° d’enregistrement, politique de confidentialité',
      'Détection d’imitation officielle ou demandes financières suspectes',
    ],
  },
  {
    id: 'email_communication',
    label: '4. Adresses et communications électroniques',
    shortLabel: 'E-mail & En-têtes',
    acceptedInputs: 'Adresse email, corps de message et en-têtes complets (Return-Path, Received, DKIM)',
    criteria: [
      'Vérification DNS du domaine : MX, SPF, DKIM, DMARC',
      'Analyse des en-têtes (Return-Path vs From, Authentication-Results)',
      'Note : une messagerie grand public (Gmail/Outlook) n’est pas frauduleuse en soi sans usurpation',
      'Analyse du contenu, pressions, paiements et demandes de données personnelles',
    ],
  },
  {
    id: 'profil_reseau_social',
    label: '5. Profils de réseaux sociaux',
    shortLabel: 'Profil social',
    acceptedInputs: 'URL ou identifiant (Facebook, LinkedIn, Instagram, TikTok, X, Telegram, WhatsApp Business, YouTube)',
    criteria: [
      'Cohérence nom du profil, biographie et organisation revendiquée',
      'Liens externes déclarés, coordonnées et ancienneté publique disponible',
      'Note : un faible nombre d’abonnés ou un compte récent ne constitue jamais une preuve isolée',
      'Comparaison avec comptes officiels et détection de comptes miroirs',
    ],
  },
  {
    id: 'publication_annonce',
    label: '6. Publications et annonces en ligne',
    shortLabel: 'Publication / Annonce',
    acceptedInputs: 'Lien public ou texte/capture d’annonce',
    criteria: [
      'Promesses migratoires ou d’emploi formulées',
      'Frais ou montants sollicités vs procédures publiques',
      'Recoupement avec l’organisation ou le canal officiel prétendu',
      'Signaux d’urgence artificielle ou rabattage vers messagerie privée',
    ],
  },
  {
    id: 'entreprise_organisation',
    label: '7. Entreprises et organisations',
    shortLabel: 'Entreprise / Org.',
    acceptedInputs: 'Nom de structure, RCCM/SIRET, pays, adresse, site',
    criteria: [
      'Existence légale et registres publics accessibles',
      'Correspondance adresse, dirigeants et contacts professionnels',
      'Agréments de recrutement international ou accréditations déclarées',
      'Historique public ou contestations répertoriées',
    ],
  },
  {
    id: 'offre_emploi_recrutement',
    label: '8. Offres d’emploi et propositions de recrutement',
    shortLabel: 'Offre d’emploi',
    acceptedInputs: 'Texte, fiche de poste, contrat ou lien de recrutement',
    criteria: [
      'Cohérence poste / rémunération / qualifications exigées',
      'Existence légale de l’employeur et procédure de permis de travail',
      'Absence de frais illégaux mis à la charge du travailleur',
      'Évaluation des indicateurs d’exploitation par le travail',
    ],
  },
  {
    id: 'plateforme_recrutement_immigration',
    label: '9. Plateformes de recrutement et d’immigration',
    shortLabel: 'Plateforme',
    acceptedInputs: 'Nom et URL du portail de mobilité / recrutement',
    criteria: [
      'Conformité juridique, conditions générales et mentions de licence',
      'Transparence sur les partenaires et autorités gouvernementales',
      'Mécanismes de paiement sécurisés vs transferts personnels',
      'Vérification Google Safe Browsing / VirusTotal (si connectés)',
    ],
  },
  {
    id: 'lien_qrcode_reference',
    label: '10. Liens, QR codes et références numériques',
    shortLabel: 'Lien / QR Code',
    acceptedInputs: 'URL raccourcie, QR code scanné (image) ou numéro de référence',
    criteria: [
      'Décodage automatique du QR code image vers URL cible',
      'Détection de raccourcisseurs ou redirections opaques',
      'Format et vérifiabilité des références administratives / dossiers',
      'Inspection réputation DNS / Safe Browsing',
    ],
  },
  {
    id: 'image_visuel',
    label: '11. Images et contenus visuels',
    shortLabel: 'Image / Capture',
    acceptedInputs: 'JPG, PNG (affiche, visa scanné, badge, cachet, capture)',
    criteria: [
      'Extraction OCR des textes, logos et mentions visibles',
      'Cohérence des sceaux, signatures, polices et formats officiels',
      'Note : ne jamais affirmer qu’une image est générée par IA sur la seule base d’un détecteur',
      'Vérification croisée des informations extraites',
    ],
  },
  {
    id: 'video_audiovisuel',
    label: '12. Vidéos et contenus audiovisuels accessibles',
    shortLabel: 'Vidéo / Audio',
    acceptedInputs: 'URL publique vidéo, transcription ou description détaillée',
    criteria: [
      'Identification de l’auteur/chaîne et date de publication',
      'Analyse des affirmations migratoires ou témoignages présentés',
      'Vérification de contexte (réutilisation d’archives hors contexte)',
      'Concordance avec les faits et sources institutionnelles',
    ],
  },
  {
    id: 'telephone_professionnel',
    label: '13. Numéros de téléphone professionnels et institutionnels',
    shortLabel: 'Téléphone / WhatsApp',
    acceptedInputs: 'Numéro international (+xxx...), contexte d’usage déclaré',
    criteria: [
      'Cohérence indicatif pays vs pays de l’institution ou employeur déclaré',
      'Comparaison avec numéros publics officiels publiés',
      'Détection d’usage exclusif WhatsApp non rattaché à un standard officiel',
      'Corrélation multi-dossiers au sein de l’observatoire',
    ],
  },
  {
    id: 'identite_numerique',
    label: '14. Identités numériques et présences en ligne',
    shortLabel: 'Identité numérique',
    acceptedInputs: 'Nom d’interlocuteur, pseudonyme, ensemble de traces publiques',
    criteria: [
      'Recoupement identité / fonction / institution annoncée',
      'Cohérence entre profils LinkedIn, emails et documents signés',
      'Repérage d’usurpation d’identité de responsables réels',
      'Principe de prudence : aucune accusation sans preuve documentée',
    ],
  },
];

export const OFFICIAL_CONCLUSIONS = [
  'Informations corroborées',
  'Crédibilité élevée',
  'Crédibilité partielle',
  'Informations insuffisantes',
  'Risque à examiner',
  'Risque élevé',
  'Suspicion nécessitant une vérification institutionnelle',
] as const;

export type OfficialConclusion = (typeof OFFICIAL_CONCLUSIONS)[number];

export const AGE_GROUPS = [
  'Mineur (< 18 ans)',
  '18-24 ans',
  '25-34 ans',
  '35-49 ans',
  '50 ans et plus',
  'Non précisé',
] as const;
