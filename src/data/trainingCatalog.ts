import type {
  TrainingCaseStudy,
  TrainingDefinitionItem,
  TrainingExerciseRecord,
  TrainingExerciseType,
  TrainingExtractedSource,
  TrainingModuleRecord,
  TrainingPracticalExample,
  TrainingResourceCategory,
  TrainingResourceRecord,
  TrainingSectionBlock,
} from '../types/domain.ts';

export const GUIDE_COVER_PORTRAIT_SRC = '/src/assets/images/guide_cover_portrait_1796731771560.jpg';

export const TRAINING_AUDIO_SLIDESHOW_IMAGES: Array<{ src: string; alt: string }> = [
  {
    src: '/src/assets/images/audio_visa_passport_1796731771721.jpg',
    alt: 'Vignette officielle de visa apposée dans un passeport — vérification consulaire authentique',
  },
  {
    src: '/src/assets/images/audio_refugees_aid_1796731770624.jpg',
    alt: 'Familles réfugiées accueillies dans un centre humanitaire officiel de protection',
  },
  {
    src: '/src/assets/images/audio_africa_central_map_1796731771338.jpg',
    alt: 'Carte de l’Afrique mettant en évidence et entourant la région de l’Afrique centrale',
  },
  {
    src: '/src/assets/images/audio_africa_west_north_map_1796731771829.jpg',
    alt: 'Carte de l’Afrique entourant l’Afrique de l’Ouest et le corridor vers l’Afrique du Nord',
  },
  {
    src: '/src/assets/images/audio_migrants_crowd_1796731771046.jpg',
    alt: 'Milliers de migrants clandestins marchant le long d’une route désertique frontalière',
  },
  {
    src: '/assets/aistudio/istockphoto-1335918312-612x612__1__0b9fd017.jpg',
    alt: 'Famille voyageant en sécurité par voie régulière à l’aéroport',
  },
  {
    src: '/assets/aistudio/istockphoto-621595930-612x612_6b06b4f9.jpg',
    alt: 'Jeune voyageur préparant un déplacement régulier à l’aéroport',
  },
  {
    src: '/assets/aistudio/images__51__de03628a.jpeg',
    alt: 'Transport aérien officiel — préparation d’un projet migratoire encadré',
  },
  {
    src: '/assets/aistudio/passeport-png-carte-embarquement-remix-voyage-fond-transparent_53876-1041812_1393e97e.jpg',
    alt: 'Passeport officiel et cartes d’embarquement — documents de voyage réguliers',
  },
  {
    src: '/assets/aistudio/visa_schengen_ef5b701f.jpg',
    alt: 'Vignette officielle de visa Schengen — vérification des mentions consulaires',
  },
  {
    src: '/assets/aistudio/istockphoto-2194739313-612x612_5a25973e.jpg',
    alt: 'Ambassades et consulats officiels — seules sources fiables pour les visas',
  },
  {
    src: '/assets/aistudio/avocat-virginie-langlet-blog-500x500-CDI_e02ff2b4.jpg',
    alt: 'Contrat de travail piégé — repérer les fausses promesses de recrutement',
  },
  {
    src: '/assets/aistudio/images__49__2d85a1bd.jpeg',
    alt: 'Lecture attentive et vérification d’un contrat de travail avant signature',
  },
  {
    src: '/assets/aistudio/44687527_605_ec1574e1.webp',
    alt: 'Traversée du désert en véhicule surchargé — dangers mortels de la route irrégulière',
  },
  {
    src: '/assets/aistudio/istockphoto-483669052-612x612_d935c40e.jpg',
    alt: 'Panne et isolement sur les routes désertiques de migration irrégulière',
  },
  {
    src: '/assets/aistudio/92bc8310-2585-11ee-941e-23d1e9ab75fa.png_ad00fccd.webp',
    alt: 'Embarcation surchargée en Méditerranée — risques vitaux en mer',
  },
  {
    src: '/assets/aistudio/33296b50-f874-11ec-bfa6-89ae37be3a04.jpg_99f30919.webp',
    alt: 'Canot pneumatique en pleine mer — prévention des traversées clandestines',
  },
  {
    src: '/assets/aistudio/06dea42c0d8032a0c2112b1a11c76a216e8294a7_730ee3b6.jpg',
    alt: 'Carte des routes migratoires en Méditerranée (Tunisie, Libye vers l’Italie)',
  },
  {
    src: '/assets/aistudio/Migrants_0_8b34f395.jpg',
    alt: 'Personnes en déplacement le long des zones frontalières surveillées',
  },
  {
    src: '/assets/aistudio/long-road-with-migrants-walking-symbolizing-journey-better-life-international-migrants-day_89386-6837_76a3e740.jpg',
    alt: 'Longue route migratoire — comprendre les réalités et les alternatives sûres',
  },
  {
    src: '/assets/aistudio/groupe-personnes-marchent-route-sac-dos_913495-9257_a7be45d0.jpg',
    alt: 'Groupe de voyageurs à pied sur un trajet migratoire difficile',
  },
  {
    src: '/assets/aistudio/chauffage-clim-outils-numeriques_4cb7df67.jpg',
    alt: 'Utilisation des outils numériques gratuits pour vérifier sites, e-mails et offres',
  },
  {
    src: '/assets/aistudio/concept-systeme-gestion-documents-numeriques-interaction-mobile-portable-dans-contexte-creatif_670147-115709_65a747b1.jpg',
    alt: 'Vérification numérique de documents et contrats sur smartphone et ordinateur',
  },
  {
    src: '/assets/aistudio/93231943-09de-44f5-9a9f-75bc91af3d2e_f8734856.png',
    alt: 'Contrôle en ligne des adresses web, messageries et certificats de sécurité',
  },
  {
    src: '/assets/aistudio/filters_quality_90__0fe6b730.jpeg',
    alt: 'Classement documentaire et vérification des dossiers et registres officiels',
  },
  {
    src: '/assets/aistudio/istockphoto-1092338814-612x612_4a6b48f6.jpg',
    alt: 'Échanges communautaires et soutien entre pairs au sein du quartier',
  },
  {
    src: '/assets/aistudio/istockphoto-1167640487-612x612_539120a6.jpg',
    alt: 'Cercle de dialogue des femmes et familles sur la prévention des arnaques',
  },
  {
    src: '/assets/aistudio/istockphoto-1083847696-612x612_253a801f.jpg',
    alt: 'Causerie communautaire sous l’arbre à palabre — information fiable au village',
  },
  {
    src: '/assets/aistudio/istockphoto-1987156668-612x612_233c69eb.jpg',
    alt: 'Isolement et détresse psychologique — accueillir sans juger les personnes vulnérables',
  },
  {
    src: '/assets/aistudio/depressed-black-woman-dark-hallway-260nw-2791305741_8c203b48.jpg',
    alt: 'Repérer la détresse silencieuse chez une personne victime d’exploitation',
  },
  {
    src: '/assets/aistudio/medecin-noir-s-ouvre-cas-difficiles-patients-stress-post-traumatique_482257-119549_30c0c7d7.jpg',
    alt: 'Prise en charge du stress post-traumatique et orientation médicale et sociale',
  },
  {
    src: '/assets/aistudio/couple-pulling-luggage-hotel_482257-79704_0fe7ea86.jpg',
    alt: 'Accueil digne, hébergement sécurisé et réinsertion des migrants de retour',
  },
  {
    src: '/assets/aistudio/vue-laterale-groupe-diversifie-hommes-affaires-assistant-seminaire-dans-bureau_1308175-181285_d279dacc.jpg',
    alt: 'Participants réunis en atelier communautaire de prévention migratoire',
  },
  {
    src: '/assets/aistudio/abuja-nigeria-july-26-2021-260nw-2016339992_fccde7e3.jpg',
    alt: 'Causerie communautaire en plein air avec les habitants et relais locaux',
  },
  {
    src: '/assets/aistudio/photo-recadree-jeune-homme-serieux-assis-dans-coworking-bureau_171337-17650_8279d3fe.jpg',
    alt: 'Vérification d’une offre sur ordinateur avec des outils gratuits',
  },
  {
    src: '/assets/aistudio/equipe-activites-travaillant-ordinateur-portable_74855-1503_e2202da0.jpg',
    alt: 'Travail collaboratif de vérification et de coordination communautaire',
  },
  {
    src: '/assets/aistudio/dirigeants-entreprises-pointant-presse-papiers_1170-1767_fc766a51.jpg',
    alt: 'Élaboration collective du plan d’action et des fiches de suivi',
  },
  {
    src: '/assets/aistudio/04202024_FLvoterregistration_KC-22-1-1024x683_b409787b.jpg',
    alt: 'Lecture attentive d’un formulaire administratif avant signature',
  },
  {
    src: '/assets/aistudio/candidat-feminin-assis-dans-file-attente-recevant-fichiers-cv-attendant-commencer-entretien-embauche-opportunites-carriere-femme-se-prepare-assister-reunion-recrutement-employe-ressources-humaines_482257-40822_d9b917dc.jpg',
    alt: 'Préparation et vérification d’offres de recrutement professionnelles',
  },
  {
    src: '/assets/aistudio/images__48__cc6bac13.jpeg',
    alt: 'Usage responsable de l’intelligence artificielle gratuite pour analyser un texte',
  },
  {
    src: '/assets/aistudio/images__47__61f75ce8.jpeg',
    alt: 'Travailleurs agricoles — vigilance face aux fausses promesses d’emploi saisonnier',
  },
  {
    src: '/assets/aistudio/cyberattaque-service-public_bb4106a1.jpg',
    alt: 'Prévention des faux sites web et fraudes numériques liées aux visas',
  },
  {
    src: '/assets/aistudio/femme-hispanique-age-moyen-souffrant-violence-domestique-ecchymose-yeux-assis-sol-maison_839833-32724_765d0d01.jpg',
    alt: 'Reconnaissance bienveillante des situations de détresse et d’exploitation',
  },
  {
    src: '/assets/aistudio/help-hdr_8de9959c.jpg',
    alt: 'Écoute confidentielle et orientation sécurisée vers les services de protection',
  },
  {
    src: '/assets/aistudio/photo-1612203422773-0408be72796a_b464b852.jpeg',
    alt: 'Mobilité humaine et préparation d’un projet migratoire régulier et sûr',
  },
  {
    src: '/assets/aistudio/fa99813f9bbb85176bada1b3d4e6dadb927abd72_6f5ecb4b.jpg',
    alt: 'Sensibilisation communautaire sur les risques de la migration irrégulière',
  },
  {
    src: '/assets/aistudio/images__50__71854c83.jpeg',
    alt: 'Parcours migratoires vers l’Europe et prévention des traversées risquées',
  },
  {
    src: '/assets/training/sea_rescue_migrants.jpg',
    alt: 'Secours et protection de migrants en mer sur les routes migratoires périlleuses',
  },
  {
    src: '/assets/training/passport_stamps_jpg.jpg',
    alt: 'Passeport officiel et tampons de voyage — migration régulière et documents authentiques',
  },
  {
    src: '/assets/training/farmers_carrying_the_harvest_jpg.jpg',
    alt: 'Travailleurs agricoles lors des récoltes — vigilance face à l’exploitation saisonnière',
  },
  {
    src: '/assets/training/construction_worker_site.jpg',
    alt: 'Ouvrier sur un chantier de construction — vérification des contrats et salaires réels',
  },
  {
    src: '/assets/training/community_workshop_africa.jpg',
    alt: 'Atelier communautaire et échanges participatifs pour prévenir les risques migratoires',
  },
  {
    src: '/assets/training/community_discussion.jpg',
    alt: 'Discussion communautaire et dialogue local avec les familles et les jeunes',
  },
  {
    src: '/assets/training/community_kenya.jpg',
    alt: 'Rencontre associative et mobilisation citoyenne pour une information sûre',
  },
];

// Illustrations displayed on course pages & module cards use exclusively user-submitted /assets/aistudio/ assets
const imgByFrag = (frag: string) =>
  TRAINING_AUDIO_SLIDESHOW_IMAGES.find((img) => img.src.includes(frag)) ||
  TRAINING_AUDIO_SLIDESHOW_IMAGES[0];

export const TRAINING_ILLUSTRATIONS: Record<string, { src: string; alt: string }> = {
  hero_community: imgByFrag('istockphoto-1092338814'),
  prevention_workshop: imgByFrag('istockphoto-1083847696'),
  factcheck_study: imgByFrag('concept-systeme-gestion-documents-numeriques'),
  protection_solidarity: imgByFrag('help-hdr_'),
  action_plan: imgByFrag('filters_quality_90'),
  mod_01: imgByFrag('istockphoto-1335918312'),
  mod_02: imgByFrag('images__49__'),
  mod_03: imgByFrag('92bc8310-2585-11ee'),
  mod_04: imgByFrag('istockphoto-1092338814'),
  mod_05: imgByFrag('avocat-virginie-langlet'),
  mod_06: imgByFrag('44687527_605'),
  mod_07: imgByFrag('visa_schengen'),
  mod_08: imgByFrag('chauffage-clim-outils-numeriques'),
  mod_09: imgByFrag('93231943-09de-44f5'),
  mod_10: imgByFrag('passeport-png-carte-embarquement'),
  mod_11: imgByFrag('istockphoto-1987156668'),
  mod_12: imgByFrag('istockphoto-1167640487'),
  mod_13: imgByFrag('medecin-noir-s-ouvre'),
  mod_14: imgByFrag('istockphoto-1083847696'),
  mod_15: imgByFrag('33296b50-f874-11ec'),
  mod_16: imgByFrag('couple-pulling-luggage'),
  mod_17: imgByFrag('istockphoto-2194739313'),
  mod_18: imgByFrag('06dea42c0d8032a0'),
  mod_visual_alt: imgByFrag('istockphoto-621595930'),
};

export interface TrainingDayMeta {
  dayNumber: 1 | 2 | 3 | 4 | 5;
  label: string;
  title: string;
  summary: string;
  axisName: string;
  illustrationKey: string;
  moduleNumbers: number[];
}

export const TRAINING_DAYS: TrainingDayMeta[] = [
  {
    dayNumber: 1,
    label: 'SÉQUENCE 1',
    title: 'Comprendre l’exploitation moderne et les phénomènes migratoires',
    summary:
      'Bases claires et sourcées sur les migrations régulières et irrégulières, l’exploitation moderne, la traite des personnes et des situations vécues.',
    axisName: 'Axe 1 · Comprendre pour ne pas subir',
    illustrationKey: 'prevention_workshop',
    moduleNumbers: [1, 2, 3, 4],
  },
  {
    dayNumber: 2,
    label: 'SÉQUENCE 2',
    title: 'Identifier les tentatives d’exploitation et les risques migratoires',
    summary:
      'Repérer les signaux d’alerte dans les offres d’emploi, les propositions de voyage, les documents et les situations de vulnérabilité.',
    axisName: 'Axe 2 · Repérer les signaux d’alerte',
    illustrationKey: 'mod_05',
    moduleNumbers: [5, 6, 7],
  },
  {
    dayNumber: 3,
    label: 'SÉQUENCE 3',
    title: 'Maîtriser les outils gratuits de recherche et de vérification',
    summary:
      'Utiliser facilement des outils gratuits sur smartphone ou navigateur (Google Recherche, Google Lens, Google Maps, sites officiels, IA gratuite).',
    axisName: 'Axe 3 · Vérification pratique avec des outils gratuits',
    illustrationKey: 'factcheck_study',
    moduleNumbers: [8, 9, 10],
  },
  {
    dayNumber: 4,
    label: 'SÉQUENCE 4',
    title: 'Protection des personnes, signalement et orientation',
    summary:
      'Accueillir avec respect une personne vulnérable, animer la prévention au village ou en quartier, orienter sans jamais enquêter soi-même.',
    axisName: 'Axe 4 · Protection, écoute et orientation sécurisée',
    illustrationKey: 'mod_13',
    moduleNumbers: [11, 12, 13, 14],
  },
  {
    dayNumber: 5,
    label: 'SÉQUENCE 5',
    title: 'Mises en pratique, vérification des pays de destination et plans d’action',
    summary:
      'Simulations de cas (M15), plans d’action communautaires (M16), vérification des promesses et registres légaux gratuits (M17) et enquête documentaire sur les pays de destination (M18).',
    axisName: 'Axe 4 · Mise en œuvre communautaire, vérification pays et plans d’action',
    illustrationKey: 'action_plan',
    moduleNumbers: [15, 16, 17, 18],
  },
];

export const TRAINING_FOUR_AXES = [
  {
    number: '01',
    title: 'Comprendre pour ne pas subir',
    description:
      'Clarifier avec des sources officielles (OIM, OIT, ONU) les différences entre migration régulière, migration irrégulière, traite des personnes et exploitation moderne.',
  },
  {
    number: '02',
    title: 'Repérer les signaux d’alerte',
    description:
      'Savoir reconnaître les fausses promesses, les frais cachés, la rétention de documents et les signes de détresse autour de soi.',
  },
  {
    number: '03',
    title: 'Vérifier gratuitement par soi-même',
    description:
      'Manipuler des outils publics et accessibles sur téléphone ordinaire (Google Recherche, Lens, Maps, portails officiels, IA gratuite) avant tout paiement.',
  },
  {
    number: '04',
    title: 'Protéger, orienter et agir ensemble',
    description:
      'Construire des relais communautaires responsables qui informent, protègent et orientent vers les services compétents sans mise en danger.',
  },
];

export const TRAINING_RESOURCE_CATEGORIES: Array<{ id: TrainingResourceCategory; label: string }> = [
  { id: 'manuel_formation', label: 'Manuel de formation' },
  { id: 'guide_indicateurs_exploitation', label: 'Guide des indicateurs d’exploitation moderne' },
  { id: 'guide_prevention_arnaques', label: 'Guide de prévention des arnaques migratoires' },
  { id: 'fiche_verif_offres', label: 'Fiches de vérification des offres d’emploi' },
  { id: 'fiche_verif_agences', label: 'Fiches de vérification des agences' },
  { id: 'fiche_analyse_documentaire', label: 'Fiches d’analyse de documents simples' },
  { id: 'repertoire_protection', label: 'Répertoire des structures de protection' },
  { id: 'support_sensibilisation', label: 'Supports de sensibilisation communautaire' },
];

export const TRAINING_EXERCISE_TYPES: Array<{ id: TrainingExerciseType; label: string }> = [
  { id: 'analyse_documents', label: 'Analyse de documents simples' },
  { id: 'etudes_cas', label: 'Études de cas pratiques' },
  { id: 'identification_indicateurs', label: 'Identification d’indicateurs de risque' },
  { id: 'verification_offres_emploi', label: 'Vérification d’offres d’emploi' },
  { id: 'analyse_proposition_migratoire', label: 'Analyse d’une proposition migratoire' },
  { id: 'simulation_communautaire', label: 'Simulation de situations communautaires' },
  { id: 'construction_plan_action', label: 'Construction d’un plan d’action' },
];

function j<T>(v: T): string {
  return JSON.stringify(v);
}

export const DEFAULT_TRAINING_MODULES: TrainingModuleRecord[] = [
  // =========================================================
  // JOUR 1 : MODULES 1, 2, 3, 4
  // =========================================================
  {
    id: 'mod_01',
    dayNumber: 1,
    moduleNumber: 1,
    title: 'Compréhension des migrations internationales',
    axisName: 'Axe 1 · Comprendre pour ne pas subir',
    estimatedMinutes: 60,
    objectives: [
      'Comprendre les données mondiales et africaines réelles sur la migration internationale.',
      'Distinguer clairement migrant international, réfugié, migration régulière et migration irrégulière.',
      'Identifier les facteurs économiques, familiaux, géopolitiques et climatiques qui motivent un départ.',
      'Connaître le rôle des pays d’origine, de transit et de destination.',
    ],
    introduction:
      'Les migrations internationales désignent le déplacement de personnes qui franchissent une frontière nationale pour s’installer dans un autre pays que celui de leur résidence habituelle ou de leur nationalité. En 2024, l’Organisation internationale pour les migrations (OIM) et les Nations Unies recensaient environ 304 millions de migrants internationaux dans le monde, soit 3,7 % de la population mondiale, dont près de 48 % de femmes. Ce premier module pose des repères factuels pour comprendre la mobilité humaine sans idées reçues.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Ampleur réelle et distinctions clés',
        paragraphs: [
          'Contrairement aux idées reçues, la très grande majorité des habitants de la planète vivent dans leur pays de naissance : seuls 3,7 % de la population mondiale sont des migrants internationaux (304 millions de personnes en 2024, dont près de 48 % de femmes).',
          'En Afrique de l’Ouest et en Afrique centrale par exemple, environ 77 % des personnes qui voyagent restent dans les pays voisins d’Afrique : partir travailler dans un pays proche reste donc beaucoup plus courant que de traverser la mer, alors que les routes irrégulières vers le Maghreb (Tunisie, Maroc, Algérie, Libye) ou l’Europe (Italie, Espagne, France, Grèce) exposent souvent les voyageurs sans visa à de graves dangers.',
        ],
        bullets: [
          'Migrant international ou réfugié : un migrant part surtout pour travailler, étudier ou rejoindre sa famille. Le réfugié est une personne obligée de fuir la guerre ou des menaces graves dans son pays et qui est protégée par la loi internationale (Convention de Genève de 1951).',
          'Voyages proches vs routes dangereuses : travailler dans une ville voisine ou un pays voisin d’Afrique reste beaucoup plus fréquent et souvent plus sûr que les voyages cachés vers la Libye, la Tunisie, l’Algérie, le Maroc, l’Italie, l’Espagne ou la Grèce.',
        ],
        sources: [
          { label: 'OIM — Aspects fondamentaux de la migration (données 2024)', url: 'https://www.iom.int/fr/aspects-fondamentaux-de-la-migration' },
          { label: 'ONU — Enjeux mondiaux : Migration', url: 'https://www.un.org/fr/global-issues/migration' },
          { label: 'La Cimade — Pourquoi migre-t-on ?', url: 'https://www.lacimade.org/faq/pourquoi-migre-t-on/' },
        ],
      },
      {
        heading: '2. Migration régulière et migration irrégulière',
        paragraphs: [
          'La migration régulière respecte les lois des pays : passeport authentique, vrai visa délivré par l’ambassade ou le consulat, contrat de travail clair ou papier officiel d’école vérifié.',
          'La migration irrégulière, c’est quand une personne entre, traverse ou reste dans un pays sans papiers légaux (pas de visa, visa expiré, faux papiers ou passage caché).',
        ],
        bullets: [
          'Avec des papiers en règle, vous connaissez vos droits et vous pouvez demander de l’aide si un patron triche.',
          'Sans papiers, la peur d’être arrêté empêche souvent de porter plainte contre un patron malhonnête ou un passeur.',
        ],
        sources: [
          { label: 'OIM — Termes clés de la migration', url: 'https://www.iom.int/fr/termes-cles-de-la-migration' },
        ],
      },
      {
        heading: '3. Pourquoi les personnes partent-elles ?',
        paragraphs: [
          'Les départs s’expliquent souvent par plusieurs raisons en même temps : chercher du travail, aider la famille, étudier, fuir l’insécurité, ou faire face à la sécheresse, aux inondations et au manque de récoltes.',
          'Sur les réseaux sociaux, les vidéos montrent presque toujours une vie facile et de l’argent rapide, mais cachent les dettes, les galères, les mauvais traitements et la solitude.',
        ],
        sources: [
          { label: 'OIM — Rapport État de la migration dans le monde', url: 'https://worldmigrationreport.iom.int/' },
          { label: 'HCR (UNHCR) — Protection et déplacements forcés', url: 'https://www.unhcr.org/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Migration internationale',
        definition: 'Déplacement de personnes qui franchissent une frontière nationale pour vivre temporairement ou durablement dans un autre pays que celui de résidence habituelle.',
        sourceLabel: 'OIM — Termes clés de la migration',
        sourceUrl: 'https://www.iom.int/fr/termes-cles-de-la-migration',
      },
      {
        term: 'Réfugié (Convention de Genève 1951)',
        definition: 'Personne contrainte de fuir son pays en raison de persécutions, de conflits ou de violences graves et qui bénéficie d’une protection juridique internationale.',
        sourceLabel: 'HCR / Convention de 1951',
        sourceUrl: 'https://www.unhcr.org/fr',
      },
      {
        term: 'Migration régulière vs irrégulière',
        definition: 'La migration régulière s’effectue par les voies légales autorisées ; la migration irrégulière se produit sans documents ou autorisations requis.',
        sourceLabel: 'OIM — Aspects fondamentaux',
        sourceUrl: 'https://www.iom.int/fr/aspects-fondamentaux-de-la-migration',
      },
      {
        term: 'Pays de transit',
        definition: 'Pays traversé entre le pays d’origine et le pays de destination finale, où les voyageurs sans statut légal sont particulièrement exposés aux abus.',
        sourceLabel: 'OIM — Glossaire de la migration',
        sourceUrl: 'https://www.iom.int/fr/termes-cles-de-la-migration',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Partir avec un contrat vérifié vs partir avec une simple promesse orale',
        context: 'Comparaison concrète pour un jeune chercheur d’emploi.',
        alertLevel: 'prevention',
        points: [
          'Parcours sûr : offre écrite d’un employeur vérifiable, demande de visa déposée personnellement au consulat ou centre agréé, frais officiels publics.',
          'Parcours à risque : intermédiaire qui promet « un travail dès l’arrivée avec un visa touriste » ou un passage routier sans passeport.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M1-01',
        title: 'Le visa touristique présenté comme visa de travail',
        situation:
          'Un jeune reçoit la proposition d’un contact : « Prends un visa touristique de 15 jours, une fois là-bas je te trouve un emploi en hôtellerie et tu restes travailler. »',
        questions: [
          'Ce départ respecte-t-il les règles de la migration régulière pour travailler ?',
          'Que risque la personne une fois les 15 jours expirés ?',
        ],
        analysisElements: [
          'Un visa de court séjour/tourisme interdit formellement d’exercer un emploi salarié.',
          'Après 15 jours, la personne devient sans titre de séjour valide et s’expose au travail non déclaré sans protection.',
        ],
        recommendedOrientation:
          'Vérifier gratuitement sur le site officiel de l’ambassade du pays concerné les conditions réelles d’un visa de travail avant toute dépense.',
      },
    ]),
    illustrationKey: 'mod_01',
    illustrationCaption: 'Comprendre la réalité mondiale (3,7 % de la population) et les voies sûres de mobilité.',
    keyTakeaways: [
      'En 2024, environ 304 millions de migrants internationaux (3,7 % du monde, 48 % femmes) sont recensés par l’OIM.',
      'En Afrique de l’Ouest et du Centre, près de 77 % des voyages internationaux restent dans la sous-région ou les pays voisins.',
      'Un visa touristique ou une simple promesse orale ne donnent jamais le droit légal de travailler à l’étranger.',
    ],
    resourceLabels: ['Manuel de formation — Chapitre 1', 'Guide de prévention des arnaques migratoires'],
    audioScript:
      'Bienvenue dans le Module 1 de Migration Vigilance : Compréhension des migrations internationales. Vouloir travailler, étudier ou aider sa famille est un souhait légitime. Mais pour se protéger des pièges, il faut d’abord connaître les faits. Selon l’Organisation internationale pour les migrations et les Nations Unies, en 2024, on comptait environ 304 millions de migrants internationaux dans le monde. Cela représente seulement 3,7 pour cent de la population mondiale, et près de 48 pour cent sont des femmes. Autre réalité importante : en Afrique de l’Ouest et en Afrique centrale, environ 77 pour cent des déplacements se font à l’intérieur même de ces régions. Il faut aussi bien distinguer le migrant du réfugié. Un migrant choisit ou décide de partir pour des raisons économiques, familiales ou d’études. Un réfugié, protégé par la Convention de Genève de 1951, est contraint de fuir des persécutions ou des conflits armés. Enfin, retenons la différence entre migration régulière et migration irrégulière. La migration régulière respecte les lois des pays : passeport valide, visa officiel obtenu auprès d’une ambassade, contrat clair. À l’inverse, partir avec un visa touristique en espérant travailler sur place, ou franchir une frontière sans papiers avec un passeur, place la personne en situation irrégulière et la prive de ses droits en cas d’abus. Le point essentiel à retenir : avant tout projet de voyage, s’informer directement auprès des sources officielles protège votre avenir et les économies de votre famille.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_02',
    dayNumber: 1,
    moduleNumber: 2,
    title: 'Exploitation moderne',
    axisName: 'Axe 1 · Comprendre pour ne pas subir',
    estimatedMinutes: 60,
    objectives: [
      'Reconnaître ce qu’est l’exploitation moderne et le travail forcé selon les critères de l’OIT.',
      'Identifier ses formes concrètes : servitude pour dette, travail domestique abusif, confiscation de papiers.',
      'Comprendre l’engrenage progressif de l’emprise sur les travailleurs vulnérables.',
    ],
    introduction:
      'Selon l’Organisation internationale du Travail (OIT), près de 28 millions de personnes dans le monde sont victimes de travail forcé. L’exploitation moderne ne prend pas toujours la forme de chaînes physiques : elle s’installe par la tromperie, la dette fabriquée, les menaces et la confiscation des papiers d’identité.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Définition et formes principales de l’exploitation moderne',
        paragraphs: [
          'L’exploitation moderne désigne toute situation où une personne ne peut ni refuser ni quitter un travail ou un service en raison de menaces, de violences, d’endettement, de tromperie ou d’abus de pouvoir.',
        ],
        bullets: [
          'Travail forcé : imposition d’un travail sous la contrainte ou la menace d’une sanction (y compris dénonciation aux autorités).',
          'Servitude pour dette : remboursement sans fin d’un prétendu coût de transport, visa ou logement.',
          'Exploitation domestique : confinement au domicile de l’employeur, privation de repos et de salaire.',
          'Confiscation des documents : retrait illégal du passeport, carte d’identité ou téléphone pour bloquer tout départ.',
        ],
        sources: [
          { label: 'OIT / Walk Free / OIM — Estimations mondiales de l’esclavage moderne', url: 'https://www.ilo.org/fr' },
        ],
      },
      {
        heading: '2. Les 11 indicateurs officiels du travail forcé (OIT)',
        paragraphs: [
          'L’Organisation internationale du Travail retient 11 signes concrets permettant d’identifier une situation de travail forcé : même un seul indicateur ou une combinaison de plusieurs doit alerter.',
        ],
        bullets: [
          '1) Abus de vulnérabilité · 2) Tromperie sur le poste ou les conditions · 3) Restriction de mouvement · 4) Isolement · 5) Violence physique ou sexuelle.',
          '6) Intimidation et menaces · 7) Rétention des papiers d’identité · 8) Retenue des salaires · 9) Servitude pour dette · 10) Conditions de vie et travail abusives · 11) Heures supplémentaires excessives imposées.',
        ],
        sources: [
          { label: 'OIT — Les indicateurs du travail forcé (document officiel PDF)', url: 'https://www.ilo.org/fr/publications/les-indicateurs-du-travail-force-de-loit' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Travail forcé (Convention n° 29 de l’OIT)',
        definition: 'Tout travail ou service exigé d’un individu sous la menace d’une peine quelconque et pour lequel ledit individu ne s’est pas offert de plein gré.',
        sourceLabel: 'OIT — Convention n° 29 sur le travail forcé',
        sourceUrl: 'https://www.ilo.org/fr',
      },
      {
        term: 'Servitude pour dette',
        definition: 'Situation où la dette réclamée pour le voyage ou l’hébergement oblige le travailleur à travailler sans jamais pouvoir solder le montant dû.',
        sourceLabel: 'OIT — Indicateurs du travail forcé',
        sourceUrl: 'https://www.ilo.org/fr',
      },
      {
        term: 'Confiscation de documents d’identité',
        definition: 'Fait de retenir le passeport ou la pièce d’identité d’un travailleur afin de restreindre sa liberté de quitter l’emploi ou le pays.',
        sourceLabel: 'OIT — Principes de recrutement équitable',
        sourceUrl: 'https://www.ilo.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'La dette qui augmente chaque mois',
        context: 'Employée de maison recrutée avec promesse de « billet offert à rembourser en 3 mois ».',
        alertLevel: 'critique',
        points: [
          'Chaque mois, l’employeur retire de prétendues amendes pour vaisselle cassée, repas et chambre.',
          'Au bout d’un an, la salariée n’a touché aucun salaire et n’a toujours pas son passeport.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M2-01',
        title: 'Ouvrier agricole isolé sans papiers ni paie',
        situation:
          'Recruté pour un salaire de 600 €/mois, un ouvrier arrive dans une exploitation isolée : le gérant garde son passeport « pour sécurité », lui interdit de sortir seul et repousse la paie depuis quatre mois.',
        questions: [
          'Quels indicateurs parmi les 11 critères de l’OIT identifiez-vous ici ?',
          'Pourquoi la victime craint-elle de demander de l’aide ?',
        ],
        analysisElements: [
          'Cumul de 5 indicateurs de l’OIT : rétention de papiers, retenue de salaire, isolement, restriction de mouvement et tromperie.',
          'La peur d’être expulsé ou arrêté sans papiers entretient le silence.',
        ],
        recommendedOrientation:
          'Orientation discrète vers l’inspection du travail, les services consulaires ou une organisation de protection spécialisée.',
      },
    ]),
    illustrationKey: 'mod_02',
    illustrationCaption: 'Vigilance face au travail forcé, aux dettes abusives et à la rétention des salaires.',
    keyTakeaways: [
      'Aucun employeur ni intermédiaire n’a le droit de garder votre passeport contre votre gré.',
      'Une dette de voyage qui empêche de percevoir son salaire ou de partir est un signe direct d’exploitation moderne (OIT).',
      'Repérer les 11 indicateurs de l’OIT permet de distinguer un emploi difficile d’une véritable situation de travail forcé.',
    ],
    resourceLabels: ['Guide des indicateurs d’exploitation moderne'],
    audioScript:
      'Module 2 : Exploitation moderne. L’exploitation moderne ne se voit pas toujours avec des chaînes. Selon les estimations de l’Organisation internationale du Travail, près de 28 millions de personnes subissent le travail forcé dans le monde. Elle commence très souvent par une promesse séduisante de bon salaire, puis par des menaces, une dette impossible à rembourser ou le retrait du passeport. Pour aider à la repérer, l’Organisation internationale du Travail a défini onze indicateurs simples. Par exemple : retenir les papiers d’identité du travailleur, ne pas verser le salaire promis, isoler la personne loin de sa famille ou l’empêcher de sortir, la menacer de la dénoncer aux autorités, ou encore exiger des heures de travail épuisantes sous contrainte. Retenez bien le piège de la servitude pour dette : lorsque l’employeur affirme que vous devez travailler gratuitement plusieurs mois pour payer le billet d’avion ou le logement, et qu’il ajoute chaque mois des retenues ou des amendes, cette dette ne s’efface jamais. Souvenez-vous toujours de cette règle : personne n’a le droit de confisquer votre passeport, ni de vous empêcher de quitter un travail par la menace ou l’enfermement.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_03',
    dayNumber: 1,
    moduleNumber: 3,
    title: 'Traite des personnes et trafic illicite de migrants',
    axisName: 'Axe 1 · Comprendre pour ne pas subir',
    estimatedMinutes: 60,
    objectives: [
      'Distinguer rigoureusement la traite des personnes du trafic illicite de migrants selon les Protocoles de Palerme (ONU, 2000).',
      'Connaître les trois éléments constitutifs de la traite : l’acte, le moyen et le but.',
      'Comprendre pourquoi une personne victime de traite est une victime à protéger et non une coupable.',
    ],
    introduction:
      'Les termes « traite » et « trafic » sont souvent confondus, alors que les Protocoles de Palerme des Nations Unies (2000) définissent deux réalités distinctes. Comprendre cette différence est essentiel : la personne victime de traite a droit à une protection immédiate, même s’il n’y a eu aucun passage de frontière.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Le trafic illicite de migrants (passage payant d’une frontière)',
        paragraphs: [
          'Selon le Protocole de Palerme contre le trafic illicite de migrants (2000), le trafic consiste à faciliter l’entrée illégale d’une personne dans un État dont elle n’est ni ressortissante ni résidente, afin d’en tirer un profit financier ou matériel.',
          'Il implique nécessairement un franchissement irrégulier de frontière internationale.',
        ],
        sources: [
          { label: 'ONUDC (UNODC) — Protocole contre le trafic illicite de migrants (2000)', url: 'https://www.unodc.org/' },
        ],
      },
      {
        heading: '2. La traite des personnes (exploitation d’un être humain)',
        paragraphs: [
          'Selon l’article 3 du Protocole additionnel de Palerme (2000), la traite réunit trois éléments (pour les adultes) et peut exister à l’intérieur d’un même pays sans passage de frontière :',
        ],
        bullets: [
          'L’acte : recruter, transporter, transférer, héberger ou accueillir une personne.',
          'Le moyen : menace, recours à la force, enlèvement, fraude, tromperie, abus d’autorité ou d’une situation de vulnérabilité.',
          'Le but : l’exploitation (travail forcé, servitude, exploitation sexuelle, mendicité forcée, prélèvement d’organes).',
          'Cas des mineurs (< 18 ans) : le recrutement d’un enfant à des fins d’exploitation constitue toujours une traite, même sans recours aux moyens de tromperie ou de contrainte.',
        ],
        sources: [
          { label: 'ONU / ONUDC — Protocole de Palerme visant à prévenir et réprimer la traite des personnes (Art. 3)', url: 'https://www.unodc.org/' },
        ],
      },
      {
        heading: '3. Quand le trafic bascule en traite',
        paragraphs: [
          'Dans la pratique, de nombreux réseaux de passeurs retiennent ensuite les voyageurs en cours de route ou à l’arrivée pour leur extorquer des rançons ou les obliger à travailler gratuitement : la situation devient alors une traite des personnes.',
        ],
        sources: [
          { label: 'OIM / ONUDC — Synthèse Traite et Trafic de migrants', url: 'https://www.iom.int/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Traite des personnes',
        definition: 'Recrutement, transport, transfert ou hébergement d’une personne par tromperie, menace ou abus de vulnérabilité dans le but de l’exploiter.',
        sourceLabel: 'ONU — Protocole de Palerme, Article 3 (2000)',
        sourceUrl: 'https://www.unodc.org/',
      },
      {
        term: 'Trafic illicite de migrants',
        definition: 'Organisation, contre paiement ou avantage matériel, de l’entrée illégale d’une personne sur le territoire d’un État étranger.',
        sourceLabel: 'ONU — Protocole sur le trafic illicite (2000)',
        sourceUrl: 'https://www.unodc.org/',
      },
      {
        term: 'Consentement vicié',
        definition: 'Accord obtenu par mensonge sur le vrai travail ou sous pression financière : juridiquement, ce consentement n’efface pas l’infraction de traite.',
        sourceLabel: 'ONUDC — Loi type contre la traite',
        sourceUrl: 'https://www.unodc.org/',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Les 3 critères simples pour distinguer sur le terrain',
        context: 'Grille rapide des relais communautaires.',
        alertLevel: 'vigilance',
        points: [
          'Y a-t-il eu tromperie ou contrainte sur le vrai travail ou les conditions de vie ? -> Indice de traite.',
          'L’exploitation continue-t-elle après l’arrivée ? -> Traite des personnes.',
          'Même sans frontière traversée (village vers capitale), il peut y avoir traite des personnes.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M3-01',
        title: 'Promesse de formation en coiffure transformée en servitude',
        situation:
          'Une jeune femme quitte son village pour la capitale après qu’une connaissance lui a promis « un apprentissage gratuit en salon ». Sur place, on la force à travailler 14 heures par jour dans un maquis sans salaire pour rembourser son transport.',
        questions: [
          'S’agit-il de traite des personnes même si aucune frontière nationale n’a été franchie ?',
          'Quels sont ici l’acte, le moyen et le but ?',
        ],
        analysisElements: [
          'Oui : la traite ne requiert aucun franchissement de frontière internationale.',
          'Acte : transport et hébergement. Moyen : tromperie (faux apprentissage) et dette. But : travail forcé sans salaire.',
        ],
        recommendedOrientation:
          'Protéger sans juger et orienter vers le centre social local, les lignes d’alerte nationales contre la traite (ex. 1308 en Côte d’Ivoire, à adapter selon votre pays d’Afrique subsaharienne), l’OIM ou les associations spécialisées.',
      },
    ]),
    illustrationKey: 'mod_03',
    illustrationCaption: 'Distinguer le trafic aux frontières de l’exploitation humaine (traite).',
    keyTakeaways: [
      'Le trafic concerne le passage illégal d’une frontière ; la traite concerne l’exploitation humaine (avec ou sans frontière).',
      'Pour un mineur de moins de 18 ans, tout déplacement visant à l’exploiter est automatiquement qualifié de traite.',
      'La personne victime de traite doit être protégée et accompagnée, jamais culpabilisée.',
    ],
    resourceLabels: ['Manuel de formation — Fiche Traite vs Trafic'],
    audioScript:
      'Module 3 : Traite des personnes et trafic illicite de migrants. On confond souvent ces deux notions, pourtant les Nations Unies, à travers les Protocoles de Palerme de l’an 2000, posent une distinction très claire. Le trafic illicite de migrants consiste à payer un passeur pour franchir illégalement une frontière internationale. Une fois arrivé, le migrant et le passeur se séparent en principe, même si ce trajet expose souvent à des dangers mortels. La traite des personnes, elle, vise l’exploitation d’un être humain : travail forcé, servitude domestique, exploitation sexuelle ou mendicité imposée. Elle repose sur trois éléments : un acte comme recruter ou transporter ; un moyen comme la menace, la ruse ou l’abus de détresse ; et un but précis qui est d’exploiter la personne. Attention à deux vérités essentielles : d’abord, la traite peut avoir lieu à l’intérieur d’un même pays, entre un village et une grande ville, sans jamais passer de frontière. Ensuite, dès qu’il s’agit d’un mineur de moins de 18 ans, il y a traite même si l’enfant ou sa famille pensait avoir accepté. Souvenez-vous : une personne victime de traite n’est pas une délinquante, c’est une victime qu’il faut écouter et orienter vers les structures de protection.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_04',
    dayNumber: 1,
    moduleNumber: 4,
    title: 'Études de cas et retours d’expérience (Séquence 1)',
    axisName: 'Axe 1 · Comprendre pour ne pas subir',
    estimatedMinutes: 60,
    objectives: [
      'Appliquer les bases de la Séquence 1 sur des récits inspirés de situations réelles.',
      'Reconnaître comment les pressions familiales et l’urgence financière fragilisent le discernement.',
      'Valoriser la parole constructive et non stigmatisante des migrants de retour.',
    ],
    introduction:
      'Ce module de synthèse clôture la première séquence. En groupe, les participants analysent des situations complètes pour identifier à quel moment une opportunité apparemment intéressante bascule vers le risque d’escroquerie ou d’exploitation.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Méthode d’analyse collective en 4 questions',
        paragraphs: [
          'Devant chaque offre ou témoignage partagé dans la communauté, utilisez cette grille simple en quatre points :',
        ],
        bullets: [
          '1. Qui est à l’origine de la proposition et quel gain financier attend-il ?',
          '2. Quelle urgence ou promesse excessive cherche à bloquer la réflexion ?',
          '3. Quel document officiel ou quel interlocuteur reconnu fait défaut ?',
          '4. Quel conseil respectueux et concret protège la personne et ses proches ?',
        ],
        sources: [
          { label: 'OIM — Réintégration durable et dialogue communautaire', url: 'https://www.iom.int/fr' },
        ],
      },
      {
        heading: '2. Le rôle clé des migrants de retour dans la prévention',
        paragraphs: [
          'Selon l’OIM, l’écoute digne et sans jugement des migrants de retour permet de briser le tabou de l’échec et aide les jeunes à connaître les coûts réels et les voies légales avant de s’endetter.',
        ],
        sources: [
          { label: 'OIM Afrique de l’Ouest et du Centre — Appui à la réintégration', url: 'https://rodakar.iom.int/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Vulnérabilité avant le départ',
        definition: 'Situation où le besoin d’emploi rapide, le manque d’informations officielles et la pression sociale amènent à accepter une offre non vérifiée.',
        sourceLabel: 'OIM — Cadre sur les déterminants de la vulnérabilité des migrants',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Valoriser le vécu sans culpabiliser',
        context: 'Prise de parole communautaire avec un migrant de retour.',
        alertLevel: 'prevention',
        points: [
          'Parler des faits (coûts cachés, risques, réalités du travail) plutôt que de juger les choix passés.',
          'Rappeler les opportunités locales existantes (formations professionnelles, agences publiques de l’emploi).',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M4-01',
        title: 'L’offre urgente « départ sous 10 jours » par transfert mobile',
        situation:
          'Une annonce partagée dans un groupe local promet un emploi agricole saisonnier avec un départ sous 10 jours et demande 250 000 FCFA par transfert d’argent sur un numéro personnel pour « bloquer le visa ».',
        questions: [
          'Pourquoi un vrai visa de travail ne se « bloque » jamais en 10 jours via un transfert d’argent à un particulier ?',
          'Comment conseiller la famille avant qu’elle ne vende un bien ?',
        ],
        analysisElements: [
          'Accumulation de trois alarmes : urgence artificielle, paiement sur compte personnel, absence de dépôt personnel au consulat.',
        ],
        recommendedOrientation:
          'Différer tout paiement, vérifier les annonces publiques officielles et partager le réflexe de vérification en famille.',
      },
    ]),
    illustrationKey: 'mod_04',
    illustrationCaption: 'Dialogue collectif et partage d’expériences entre jeunes, familles et leaders.',
    keyTakeaways: [
      'La précipitation imposée (« dernière place ce soir ») sert toujours à empêcher la vérification.',
      'Écouter les migrants de retour avec respect renforce la vigilance de toute la communauté.',
    ],
    resourceLabels: ['Recueil des études de cas — Séquence 1'],
    audioScript:
      'Module 4 : Études de cas et retours d’expérience. Pour conclure cette première séquence, appliquons une méthode simple en quatre questions face à n’importe quelle histoire ou offre reçue dans le quartier. Premièrement : qui propose ce voyage et quel profit cherche-t-il ? Deuxièmement : quelle promesse paraît trop belle ou trop pressée ? Troisièmement : quel papier officiel manque à l’appel ? Et quatrièmement : quel conseil bienveillant protège la famille ? Souvent, les arnaques s’appuient sur la précipitation, comme « il reste deux places, payez 250 000 francs par mobile money avant demain ». Or un vrai visa demande toujours une procédure officielle transparente et un passage en personne au consulat ou au centre agréé. Ce module rappelle aussi l’importance des migrants de retour. Lorsqu’ils sont accueillis sans honte ni moquerie, leurs témoignages sincères montrent la vraie réalité des coûts et des dangers sur les routes clandestines. En unissant l’expérience vécue et l’information officielle, toute la communauté devient plus forte face aux fausses promesses.',
    published: true,
    createdBy: 'system_seed',
  },

  // =========================================================
  // JOUR 2 : MODULES 5, 6, 7
  // =========================================================
  {
    id: 'mod_05',
    dayNumber: 2,
    moduleNumber: 5,
    title: 'Indicateurs des tentatives d’exploitation moderne',
    axisName: 'Axe 2 · Repérer les signaux d’alerte',
    estimatedMinutes: 75,
    objectives: [
      'Détecter les signes précoces d’exploitation dans une offre d’emploi, de stage ou de formation.',
      'Connaître les principes internationaux du recrutement équitable (zéro frais de recrutement à la charge du travailleur).',
      'Repérer les clauses contractuelles abusives avant le départ.',
    ],
    introduction:
      'Une offre dangereuse laisse presque toujours des traces dès l’annonce ou les premiers messages. Selon les Principes généraux de l’OIT pour un recrutement équitable, aucun travailleur ne doit payer de frais de recrutement ni se voir imposer une dette pour obtenir un emploi.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Anomalies fréquentes dans l’offre et le contrat',
        paragraphs: [
          'Comparez systématiquement toute offre d’emploi à l’étranger aux repères suivants :',
        ],
        bullets: [
          'Salaire annoncé très élevé sans qualification ni entretien d’embauche réel.',
          'Absence de contrat écrit détaillé avant le voyage (« vous signerez à l’arrivée »).',
          'Clause prévoyant de « travailler pour rembourser » le billet d’avion, l’hébergement ou les frais de visa.',
          'Demande explicite de garder l’offre secrète ou de remettre son passeport à l’employeur.',
        ],
        sources: [
          { label: 'OIT — Principes généraux et directives opérationnelles pour un recrutement équitable', url: 'https://www.ilo.org/fr' },
        ],
      },
      {
        heading: '2. Signaux sur les paiements et la façon de contacter',
        paragraphs: [
          'Un vrai recruteur possède une vraie entreprise reconnue et des coordonnées professionnelles vérifiables :',
        ],
        bullets: [
          'La personne ne répond que sur WhatsApp, Telegram ou avec une adresse gratuite (@gmail.com / @yahoo.fr).',
          'Elle demande d’envoyer de l’argent sur le numéro ou le compte personnel d’un individu (Mobile Money, transfert express).',
          'Logo flou ou document copié sans vraie adresse physique ni numéro officiel d’entreprise.',
        ],
        sources: [
          { label: 'OIM — Initiative IRIS pour le recrutement éthique', url: 'https://iris.iom.int/' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Recrutement équitable (Principe « Employer Pays »)',
        definition: 'Norme de l’OIT et de l’OIM selon laquelle les frais et coûts liés au recrutement doivent être pris en charge par l’employeur et jamais facturés au travailleur.',
        sourceLabel: 'OIT / IRIS (OIM) — Recrutement équitable',
        sourceUrl: 'https://iris.iom.int/',
      },
      {
        term: 'Indicateur de risque d’exploitation',
        definition: 'Indice observable dans un contrat, un message ou une demande financière signalant un danger d’escroquerie ou de travail forcé.',
        sourceLabel: 'OIT — Indicateurs du travail forcé',
        sourceUrl: 'https://www.ilo.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Les 5 questions réflexes avant de répondre à une offre',
        context: 'Grille rapide sur téléphone ou papier.',
        alertLevel: 'vigilance',
        points: [
          '1. L’entreprise existe-t-elle vraiment à l’adresse écrite sur l’offre ?',
          '2. Ai-je reçu un contrat écrit clair précisant poste, salaire net, horaires et repos ?',
          '3. Me demande-t-on d’avancer de l’argent à un particulier ?',
          '4. Parle-t-on de rembourser le voyage sur mon futur salaire ?',
          '5. Me demande-t-on de remettre mon passeport à un tiers ?',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M5-01',
        title: 'Offre de travail domestique « tout pris en charge » sans contrat préalable',
        situation:
          'Une annonce promet un emploi de nounou à 1 200 $/mois avec billet offert, mais exige 150 000 FCFA sur un numéro WhatsApp pour la visite médicale et précise : « Contrat signé à l’aéroport d’arrivée. »',
        questions: ['Citez quatre indicateurs d’alerte immédiats dans cette proposition.'],
        analysisElements: [
          '1) Pas de contrat avant le départ. 2) Frais réclamés sur un numéro privé. 3) Salaire irréaliste sans entretien. 4) Risque majeur de servitude pour dette sur le billet prétendu gratuit.',
        ],
        recommendedOrientation:
          'Refuser tout versement et consulter gratuitement les agences publiques d’emploi ou des offres vérifiées.',
      },
    ]),
    illustrationKey: 'mod_05',
    illustrationCaption: 'Examiner attentivement toute proposition de recrutement avant de s’engager.',
    keyTakeaways: [
      'Selon l’OIT, aucun travailleur ne devrait payer des frais de recrutement qui l’endettent pour obtenir un emploi.',
      'Un contrat signé « uniquement à l’arrivée » vous laisse sans aucune garantie légale au départ.',
    ],
    resourceLabels: ['Guide des indicateurs d’exploitation moderne', 'Fiches de vérification des offres d’emploi'],
    audioScript:
      'Module 5 : Indicateurs des tentatives d’exploitation moderne. Avant même de monter dans un avion ou un car, une offre piégée laisse des signaux très clairs. Selon les directives de l’Organisation internationale du Travail et le programme IRIS de l’OIM sur le recrutement équitable, un travailleur ne devrait jamais payer de frais exorbitants ou s’endetter auprès d’un intermédiaire pour obtenir un poste. Soyez très vigilant devant cinq signaux classiques. Premier signal : un salaire très élevé promis sans diplôme ni vrai entretien. Deuxième signal : le refus d’envoyer un contrat écrit clair avant le départ, avec la phrase suspecte « vous signerez sur place ». Troisième signal : l’obligation de travailler plusieurs mois pour rembourser le billet ou le logement. Quatrième signal : un recruteur qui communique seulement sur WhatsApp ou avec une adresse gmail gratuite et réclame de l’argent sur un compte personnel. Cinquième signal : la promesse que l’employeur gardera votre passeport « pour le mettre en sécurité ». Dès que plusieurs de ces signes apparaissent ensemble, il faut suspendre immédiatement toute démarche et vérifier l’offre.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_06',
    dayNumber: 2,
    moduleNumber: 6,
    title: 'Indicateurs de migration irrégulière',
    axisName: 'Axe 2 · Repérer les signaux d’alerte',
    estimatedMinutes: 75,
    objectives: [
      'Reconnaître les discours trompeurs autour des visas et des passages de frontières.',
      'Identifier les risques mortels, financiers et juridiques des itinéraires clandestins.',
      'Vérifier les procédures officielles gratuites des consulats et ambassades.',
    ],
    introduction:
      'Les réseaux de migration irrégulière exploitent le manque d’information sur les vraies démarches de visa. Connaître les règles simples des ambassades permet de repérer immédiatement un faux démarcheur et d’éviter des trajets périlleux.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Discours mensongers sur les visas et passeports',
        paragraphs: [
          'Aucune personne privée n’a le pouvoir de délivrer un visa officiel en contournant les services consulaires :',
        ],
        bullets: [
          '« J’ai un contact à l’ambassade qui sort les visas pour la France, l’Italie ou l’Espagne sans rendez-vous » : faux. La prise d’empreintes biométriques et la remise du dossier sont strictement personnelles et encadrées.',
          '« Pars avec un visa touriste vers l’Europe ou passe d’abord par la Tunisie, le Maroc, l’Algérie ou la Libye pour entrer ensuite en Italie, en Espagne ou en Grèce » : expose à la perte de statut légal, à la détention, aux rançons et aux naufrages.',
          '« Prends ce passeport au nom d’une autre nationalité » : utiliser un faux papier est interdit par la loi et entraîne arrestation et poursuites.',
        ],
        sources: [
          { label: 'Portail officiel France-Visas — Avertissement contre les fraudes aux visas', url: 'https://france-visas.gouv.fr/' },
          { label: 'Portails officiels Italie / Espagne / Grèce (Vistoperitalia, Exteriores, Gov.gr)', url: 'https://vistoperitalia.esteri.it/' },
          { label: 'OIM — Projet Missing Migrants (dangers en Méditerranée et routes nord-africaines)', url: 'https://missingmigrants.iom.int/fr' },
        ],
      },
      {
        heading: '2. Signaux sur les trajets et maisons de passage',
        paragraphs: [
          'En cours de route, d’autres signes révèlent un réseau dangereux de passeurs :',
        ],
        bullets: [
          'Itinéraire opaque découpé en étapes sans billet nominatif ni garantie d’arrivée.',
          'Confiscation ou interdiction du téléphone portable et interdiction d’informer les parents.',
          'Hausses brutales de tarif à chaque poste-frontière et retenue dans des lieux fermés contre paiement d’une rançon familiale.',
        ],
        sources: [
          { label: 'OIM — Données sur les migrants disparus et risques en transit', url: 'https://missingmigrants.iom.int/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Démarcheur non agréé',
        definition: 'Intermédiaire informel qui vend des promesses de visa ou de voyage sans autorisation officielle ni agrément du ministère compétent.',
        sourceLabel: 'Portails consulaires & OIM',
        sourceUrl: 'https://france-visas.gouv.fr/',
      },
      {
        term: 'Document de voyage contrefait',
        definition: 'Faux visa, fausse attestation d’accueil ou faux passeport exposé au rejet immédiat aux frontières et à des poursuites pénales.',
        sourceLabel: 'OIM — Gestion des frontières et identité',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Comment démasquer un « contact VIP à l’ambassade »',
        context: 'Vérification gratuite en 1 minute.',
        alertLevel: 'critique',
        points: [
          'Consulter gratuitement le site officiel de l’ambassade ou du centre agréé (TLScontact, VFS Global, etc., listés uniquement sur le site gouvernemental).',
          'Une simple photo de passeport tamponné envoyée sur WhatsApp ne prouve jamais la réalité d’un visa.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M6-01',
        title: 'Le « forfait visa sans rendez-vous » à 800 000 FCFA',
        situation:
          'Un démarcheur de quartier réclame 800 000 FCFA pour « sortir le visa par filière rapide sans déposer son dossier au centre officiel », en montrant sur son smartphone des photos de passeports.',
        questions: [
          'Pourquoi des photos sur un smartphone ne garantissent-elles rien ?',
          'Quels risques financiers et juridiques court le candidat ?',
        ],
        analysisElements: [
          'Les photos sont souvent volées sur Internet ou fabriquées ; aucune voie légale ne supprime la démarche biométrique personnelle.',
          'Risque de perte totale des 800 000 FCFA et d’interdiction d’entrée sur le territoire visé en cas de faux visa.',
        ],
        recommendedOrientation:
          'Consulter directement le site public officiel du consulat concerné et refuser tout paiement hors guichet agréé.',
      },
    ]),
    illustrationKey: 'mod_06',
    illustrationCaption: 'Vérifier les procédures officielles gratuites pour éviter les faux visas.',
    keyTakeaways: [
      'Un vrai visa ne s’achète jamais sur WhatsApp ni dans la rue sans passer par la procédure consulaire officielle.',
      'Les routes clandestines exposent à l’extorsion, aux violences et aux risques vitaux documentés par l’OIM.',
    ],
    resourceLabels: ['Guide de prévention des arnaques migratoires', 'Fiches de vérification des agences'],
    audioScript:
      'Module 6 : Indicateurs de migration irrégulière. Les réseaux clandestins utilisent presque toujours les mêmes fausses promesses pour convaincre les candidats et leurs familles. Première fausse promesse : « J’ai un contact à l’ambassade qui délivre le visa sans rendez-vous ». C’est faux : selon tous les portails consulaires officiels, la demande de visa exige un dépôt personnel, des frais transparents au guichet officiel et une prise d’empreintes biométriques. Deuxième fausse promesse : partir avec un visa touristique en affirmant qu’on le changera facilement sur place en contrat de travail. Dans la grande majorité des pays, cela place rapidement la personne dans l’illégalité. Troisième signal majeur : les trajets clandestins sans billet clair, avec des étapes floues, l’interdiction d’appeler sa famille ou des maisons de passage où l’on réclame plus d’argent à la famille. Chaque année, le projet Missing Migrants de l’OIM documente des milliers de drames sur ces routes périlleuses. Retenons l’essentiel : vérifiez toujours gratuitement les règles sur le site officiel de l’ambassade et ne confiez jamais votre argent à un démarcheur qui promet de contourner la loi.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_07',
    dayNumber: 2,
    moduleNumber: 7,
    title: 'Identification des victimes potentielles et lecture critique de documents',
    axisName: 'Axe 2 · Repérer les signaux d’alerte',
    estimatedMinutes: 90,
    objectives: [
      'Reconnaître les signes physiques, comportementaux et sociaux chez une victime potentielle.',
      'S’exercer sur des documents fictifs et anonymisés à repérer à l’œil nu les incohérences majeures.',
      'Adopter une posture discrète et bienveillante qui ne met jamais la personne en danger.',
    ],
    introduction:
      'Une personne victime d’exploitation ou de traite ose rarement parler ouvertement par crainte de représailles, de honte ou de rejet. Ce module entraîne les participants à repérer ces signes de détresse avec respect et à analyser des documents exemples fictifs.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Signes comportementaux et indices de détresse',
        paragraphs: [
          'Sans jamais jouer au policier, soyez attentif aux situations suivantes dans le voisinage ou lors d’un accueil :',
        ],
        bullets: [
          'Peur visible de répondre librement lorsqu’un accompagnateur ou employeur est présent.',
          'Absence de documents d’identité personnels ou récit appris par cœur.',
          'Isolement extrême : la personne ignore l’adresse exacte où elle loge et ne dispose pas de téléphone.',
          'Signes d’épuisement, blessures non soignées, privation de nourriture ou de salaire.',
        ],
        sources: [
          { label: 'ONUDC / OIM — Guide pratique d’identification des victimes de traite', url: 'https://www.unodc.org/' },
        ],
      },
      {
        heading: '2. Lecture critique de documents fictifs / anonymisés en salle',
        paragraphs: [
          'En atelier, on examine uniquement des exemples fictifs anonymisés (fausses lettres d’invitation, faux contrats, reçus suspects) afin d’apprendre à repérer quatre anomalies simples : dates contradictoires, logos pixelisés, adresses e-mail gratuites au bas d’en-têtes prétendument ministériels et pression de paiement sous 24 ou 48 heures.',
        ],
        sources: [
          { label: 'OIM — Prévention documentaire et protection communautaire', url: 'https://www.iom.int/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Victime potentielle',
        definition: 'Personne présentant plusieurs indices crédibles d’exploitation, d’abus ou de traite et nécessitant une écoute protégée et une orientation spécialisée.',
        sourceLabel: 'ONUDC — Directives d’identification et de protection',
        sourceUrl: 'https://www.unodc.org/',
      },
      {
        term: 'Document anonymisé / fictif',
        definition: 'Support pédagogique dont les noms réels et numéros privés ont été remplacés pour exercer la vigilance sans jamais exposer de vraie personne.',
        sourceLabel: 'Standards de protection des données — OIM',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Repérer 5 défauts simples sur un document fictif d’exercice',
        context: 'Contrôle visuel sans matériel coûteux.',
        alertLevel: 'prevention',
        points: [
          'Logo flou ou étiré qui ne correspond pas à la vraie charte du ministère ou de l’entreprise.',
          'Adresse e-mail @gmail.com au lieu d’un nom de domaine institutionnel (.gouv, .gc.ca, entreprise).',
          'Incohérence entre le pays cité et la monnaie ou l’indicatif téléphonique.',
          'Fautes répétées d’orthographe et absence de nom précis de signataire.',
          'Urgence financière (« payer avant 17h »).',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M7-01',
        title: 'Adolescente placée « pour aider » et isolée du voisinage',
        situation:
          'Une mineure venue d’une autre région travaille dès 5 heures du matin, ne va pas à l’école, ne sort jamais seule et évite le regard dès qu’on lui parle de sa famille.',
        questions: [
          'Quels signaux doivent alerter un leader ou un membre de l’association ?',
          'Quelle erreur grave faut-il absolument éviter devant la logeuse ?',
        ],
        analysisElements: [
          'Travail excessif sur mineure, isolement, déscolarisation et peur.',
          'Ne jamais confronter publiquement la logeuse : cela risquerait d’entraîner des violences ou un déplacement caché de l’enfant.',
        ],
        recommendedOrientation:
          'Signaler en toute confidentialité aux services sociaux locaux ou à la ligne nationale de protection de l’enfance (ex. 116 en Côte d’Ivoire et dans de nombreux pays d’Afrique subsaharienne, ou service social de proximité).',
      },
    ]),
    illustrationKey: 'mod_07',
    illustrationCaption: 'Savoir observer les signes de détresse et analyser un document avec prudence.',
    keyTakeaways: [
      'Ne jamais juger ni questionner brutalement une victime potentielle : la peur bloque la parole.',
      'Un contrôle visuel simple (e-mail, date, adresse, logo, urgence de paiement) démasque la majorité des faux documents.',
    ],
    resourceLabels: ['Fiches d’analyse de documents simples', 'Répertoire des structures de protection'],
    audioScript:
      'Module 7 : Identification des victimes potentielles et lecture critique de documents. Une personne victime d’exploitation ou de traite ne dit presque jamais « aidez-moi » directement. Elle a peur, elle a parfois honte, ou elle pense qu’elle est en faute. Il faut donc observer avec tact certains signes : une peur visible dès qu’un employeur s’approche, l’absence de pièce d’identité, une fatigue extrême, ou un isolement complet sans accès au téléphone. Ce module vous entraîne aussi à lire calmement des documents fictifs d’exercice pour repérer à l’œil nu les fausses lettres. Regardez toujours cinq choses : la cohérence des dates, la netteté du logo, la vraie adresse e-mail en bas de page, la concordance entre le pays et la monnaie, et l’exigence d’un paiement urgent. Attention : si vous repérez une adolescente ou un travailleur isolé en danger dans votre quartier, n’accusez jamais l’hébergeur devant la victime. Gardez le calme et alertez discrètement les services sociaux ou la ligne d’aide compétente.',
    published: true,
    createdBy: 'system_seed',
  },

  // =========================================================
  // SÉQUENCE 3 : MODULES 8, 9, 10 (OUTILS NUMÉRIQUES ACCESSIBLES)
  // =========================================================
  {
    id: 'mod_08',
    dayNumber: 3,
    moduleNumber: 8,
    title: 'Recherche et vérification sur Internet avec des outils gratuits',
    axisName: 'Axe 3 · Vérification pratique avec des outils gratuits',
    estimatedMinutes: 90,
    objectives: [
      'Utiliser des outils publics et gratuits, faciles à manipuler sur un téléphone ordinaire sans compte payant.',
      'Maîtriser cinq outils concrets : Google Recherche, Google Lens, Google Maps, Cadenas HTTPS / Safe Browsing, et Google Fact Check + Sites officiels.',
      'Connaître les limites de chaque outil pour croiser au moins deux vérifications.',
    ],
    introduction:
      'Pas besoin de logiciels coûteux ni de compétences informatiques complexes pour vérifier une offre reçue sur WhatsApp ou Facebook. Avec un simple smartphone, cinq outils publics gratuits permettent en cinq minutes de vérifier une entreprise, une photo, une adresse et un lien web.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: 'Outil 1 : Google Recherche (google.com)',
        paragraphs: [
          'Moteur de recherche gratuit disponible sur tout téléphone ou navigateur pour contrôler l’existence d’une agence ou repérer d’anciens signalements d’arnaque.',
        ],
        toolCard: {
          toolName: 'Google Recherche',
          fonction: 'Rechercher en quelques secondes les pages officielles, avis et alertes liées à un nom, un numéro ou un e-mail.',
          utiliteMigratoire: 'Vérifier si une entreprise recrute réellement ou si son numéro WhatsApp a déjà servi à d’autres annonces trompeuses.',
          modeUtilisation: [
            'Ouvrez google.com sur votre téléphone.',
            'Tapez le nom exact entre guillemets suivi du mot "arnaque" ou "officiel" (ex : "Agence Soleil" arnaque).',
            'Tapez aussi le numéro de téléphone ou l’adresse e-mail pour voir s’ils apparaissent ailleurs.',
          ],
          exemplePratique: 'En tapant le numéro d’un supposé recruteur agricole, vous voyez le même numéro vendre des bourses médicales un mois avant : alerte immédiate.',
          limites: 'Une petite entreprise sérieuse nouvellement créée peut avoir peu de résultats : ne jamais conclure sur un seul résultat sans autre vérification.',
          toolUrl: 'https://www.google.com/',
          toolActionLabel: 'Ouvrir Google Recherche',
          extraLinks: [
            { label: 'Exemple requête "arnaque"', url: 'https://www.google.com/search?q=%22offre+emploi+etranger%22+arnaque' },
            { label: 'Conseils recherche exacte', url: 'https://support.google.com/websearch/answer/2466433?hl=fr' },
          ],
        },
        sources: [
          { label: 'Google Recherche — Accès direct gratuit', url: 'https://www.google.com/' },
          { label: 'Google — Conseils de recherche avancée gratuits', url: 'https://support.google.com/websearch/answer/2466433?hl=fr' },
        ],
      },
      {
        heading: 'Outil 2 : Google Lens (Recherche inversée par photo)',
        paragraphs: [
          'Icône appareil photo gratuite intégrée à Google sur Android et iPhone.',
        ],
        toolCard: {
          toolName: 'Google Lens (icône appareil photo dans Google)',
          fonction: 'Retrouver sur quels sites une photo a déjà été publiée sur Internet.',
          utiliteMigratoire: 'Contrôler si la photo d’un « chantier qui recrute », d’un « passeport avec visa » ou d’un « bureau d’agence » est une image volée.',
          modeUtilisation: [
            'Faites une capture d’écran ou enregistrez la photo reçue.',
            'Appuyez sur l’icône appareil photo (Google Lens) dans l’application Google.',
            'Sélectionnez la photo et consultez les sites d’origine affichés en dessous.',
          ],
          exemplePratique: 'La photo d’un bel hôtel présenté comme « votre futur lieu de travail » provient en réalité d’un article touristique datant de cinq ans.',
          limites: 'Une photo fortement coupée ou recouverte de gros textes peut être plus difficile à retrouver.',
          toolUrl: 'https://lens.google/',
          toolActionLabel: 'Ouvrir Google Lens',
        },
        sources: [
          { label: 'Google Lens — Ouvrir l’outil officiel gratuit', url: 'https://lens.google/' },
        ],
      },
      {
        heading: 'Outil 3 : Google Maps (Contrôle visuel d’adresse)',
        paragraphs: [
          'Application de carte gratuite permettant de voir si une adresse écrite sur un contrat existe réellement.',
        ],
        toolCard: {
          toolName: 'Google Maps (maps.google.com)',
          fonction: 'Localiser une adresse exacte sur une carte satellite ou vue rue et lire les avis publics.',
          utiliteMigratoire: 'Vérifier si le bureau annoncé par une agence correspond à de vrais locaux ou à un terrain vide ou une maison isolée.',
          modeUtilisation: [
            'Copiez l’adresse complète indiquée en pied de page du contrat.',
            'Collez-la dans Google Maps.',
            'Observez les commerces ou immeubles présents à cet emplacement.',
          ],
          exemplePratique: 'L’adresse d’une « grande société d’exportation » mène en réalité au milieu d’un carrefour ou d’une école.',
          limites: 'Certaines zones rurales ou rues récentes sont moins bien cartographiées.',
          toolUrl: 'https://maps.google.com/',
          toolActionLabel: 'Ouvrir Google Maps',
        },
        sources: [
          { label: 'Google Maps — Cartographie publique gratuite', url: 'https://maps.google.com/' },
        ],
      },
      {
        heading: 'Outil 4 : Lire le vrai nom du site (HTTPS) & Google Safe Browsing',
        paragraphs: [
          'Vérifier gratuitement un lien web avant d’y inscrire ses coordonnées ou d’envoyer une copie de passeport.',
        ],
        toolCard: {
          toolName: 'Barre d’adresse + Google Safe Browsing (Statut du site)',
          fonction: 'Observer le vrai nom de domaine juste avant le premier « / » et vérifier si le site est signalé dangereux.',
          utiliteMigratoire: 'Repérer les faux portails de visas qui copient le logo d’une ambassade sur une adresse en .xyz ou -rapide.com.',
          modeUtilisation: [
            'Lisez attentivement la fin de l’adresse avant le premier « / » (ex : .gouv.fr, .gc.ca, .gov).',
            'Collez l’adresse dans la page gratuite Transparency Report — Safe Browsing de Google.',
          ],
          exemplePratique: 'Un lien « visa-france-express.info » imite le drapeau français alors que le seul portail officiel est france-visas.gouv.fr.',
          limites: 'Le petit cadenas HTTPS prouve uniquement que la connexion est chiffrée ; un faux site tout neuf peut avoir un cadenas.',
          toolUrl: 'https://transparencyreport.google.com/safe-browsing/search',
          toolActionLabel: 'Vérifier un lien sur Safe Browsing',
          extraLinks: [
            { label: 'Portail officiel France-Visas', url: 'https://france-visas.gouv.fr/' },
            { label: 'Centre de sécurité Google', url: 'https://safety.google/' },
          ],
        },
        sources: [
          { label: 'Google Transparency Report — Statut de navigation sécurisée', url: 'https://transparencyreport.google.com/safe-browsing/search' },
        ],
      },
      {
        heading: 'Outil 5 : Google Fact Check Explorer & Portails officiels gratuits',
        paragraphs: [
          'Consulter gratuitement les démentis publiés par les journalistes et les ambassades.',
        ],
        toolCard: {
          toolName: 'Google Fact Check Explorer + Sites officiels des Ambassades / OIM / OIT',
          fonction: 'Rechercher si une rumeur virale (« 50 000 visas gratuits sans condition ») a déjà été démentie publiquement.',
          utiliteMigratoire: 'Comparer toute annonce virale aux communiqués gratuits publiés par les gouvernements.',
          modeUtilisation: [
            'Visitez toolbox.google.com/factcheck/explorer et tapez le titre de l’annonce.',
            'Consultez toujours la rubrique « Actualités / Visas » du site officiel de l’ambassade du pays visé.',
          ],
          exemplePratique: 'Une rumeur promettant des bourses gratuites sans dossier sur WhatsApp est formellement démentie sur le site du ministère concerné.',
          limites: 'Les petites annonces toutes nouvelles de quartier n’apparaissent pas encore dans les fact-checks publiés.',
          toolUrl: 'https://toolbox.google.com/factcheck/explorer',
          toolActionLabel: 'Ouvrir Fact Check Explorer',
          extraLinks: [
            { label: 'OIM (Organisation internationale pour les migrations)', url: 'https://www.iom.int/fr' },
            { label: 'OIT (Organisation internationale du Travail)', url: 'https://www.ilo.org/fr' },
          ],
        },
        sources: [
          { label: 'Google Fact Check Explorer (gratuit)', url: 'https://toolbox.google.com/factcheck/explorer' },
          { label: 'Google Safety Center — Éviter les escroqueries', url: 'https://safety.google/' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Recherche inversée d’image',
        definition: 'Méthode gratuite (par exemple via Google Lens) pour retrouver la vraie date et la source d’origine d’une photographie.',
        sourceLabel: 'Google Lens — Aide officielle',
        sourceUrl: 'https://lens.google/',
      },
      {
        term: 'Nom de domaine officiel',
        definition: 'Partie principale de l’adresse d’un site internet (.gouv.fr, .gc.ca, .iom.int) qui identifie l’institution ou l’organisme propriétaire.',
        sourceLabel: 'Centre de sécurité Google',
        sourceUrl: 'https://safety.google/',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Réflexe « 3 contrôles gratuits en 3 minutes » sur smartphone',
        context: 'Avant de payer ou d’envoyer une pièce d’identité.',
        alertLevel: 'prevention',
        points: [
          '1. Lire la fin de l’adresse web du site (est-ce un vrai domaine public officiel ?).',
          '2. Passer l’image de l’annonce dans Google Lens.',
          '3. Taper le nom de l’agence + "arnaque" dans Google Recherche et vérifier l’adresse sur Google Maps.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M8-01',
        title: 'Affiche virale illustrée par une photo volée',
        situation:
          'Une page sociale publie la photo d’un grand chantier moderne avec le texte : « Départ urgent vendredi — 30 places ouvertes sans diplôme — envoyez 120 000 FCFA pour l’inscription ».',
        questions: [
          'Quel outil gratuit utilisez-vous en premier pour tester la photo ?',
          'Que conclure si Google Lens retrouve cette image sur un article de journal d’un autre pays en 2020 ?',
        ],
        analysisElements: [
          'Google Lens prouve en 10 secondes que l’image a été détournée de son vrai contexte.',
          'L’urgence et la demande d’argent confirment le risque élevé d’escroquerie.',
        ],
        recommendedOrientation:
          'Ne rien verser et montrer aux proches comment faire le même contrôle gratuit sur téléphone.',
      },
    ]),
    illustrationKey: 'mod_08',
    illustrationCaption: 'Vérifier facilement photos, adresses et sites avec des outils accessibles sur smartphone.',
    keyTakeaways: [
      'Tous les outils de la Séquence 3 (Google Recherche, Google Lens, Google Maps, portails d’ambassades) sont accessibles librement sur smartphone.',
      'Le petit cadenas HTTPS ne garantit jamais qu’une offre soit honnête : vérifiez toujours le vrai nom du site.',
    ],
    resourceLabels: ['Fiches de vérification des offres d’emploi', 'Fiches de vérification des agences'],
    audioScript:
      'Module 8 : Recherche et vérification sur Internet avec des outils gratuits. Pour vérifier une annonce reçue sur téléphone, vous n’avez besoin d’aucun logiciel payant ni d’aucun matériel compliqué. Cinq outils gratuits suffisent largement. Premièrement, Google Recherche : tapez entre guillemets le nom de l’agence ou le numéro WhatsApp suivi du mot « arnaque » ou « avis » pour voir s’il existe déjà des alertes. Deuxièmement, Google Lens : cette petite icône appareil photo dans Google permet de savoir immédiatement si la photo d’un chantier, d’une usine ou d’un passeport a été volée sur un autre site. Troisièmement, Google Maps : collez l’adresse écrite sur un contrat pour vérifier si un vrai bureau existe à cet endroit. Quatrièmement, observez le nom du site internet et le cadenas : attention, le cadenas HTTPS chiffre la connexion mais ne prouve pas que le site est honnête. Vérifiez toujours si le vrai domaine officiel d’une ambassade ou d’une entreprise apparaît bien avant le premier slash. Cinquièmement, consultez gratuitement Google Fact Check Explorer et les sites officiels des ambassades et de l’OIM. Avec ces cinq réflexes gratuits, vous protégez déjà toute votre communauté.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_09',
    dayNumber: 3,
    moduleNumber: 9,
    title: 'Utilisation gratuite de l’intelligence artificielle pour vérifier et s’informer',
    axisName: 'Axe 3 · Vérification pratique avec des outils gratuits',
    estimatedMinutes: 75,
    objectives: [
      'Utiliser les versions gratuites de Google Gemini ou ChatGPT pour relire un texte, traduire ou repérer des contradictions.',
      'Protéger impérativement les données personnelles en supprimant noms, passeports et numéros avant de coller un texte.',
      'Appliquer la règle d’or : ne jamais croire l’IA sans vérifier auprès d’une source officielle.',
    ],
    introduction:
      'Les assistants d’intelligence artificielle accessibles gratuitement (Google Gemini ou ChatGPT en version gratuite) aident à traduire un contrat étranger ou à repérer les zones floues d’une annonce. Mais une IA peut inventer ou se tromper : elle sert d’aide à la lecture, jamais de preuve officielle.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Accès gratuit et protection stricte de la vie privée',
        paragraphs: [
          'Google Gemini (gemini.google.com) et ChatGPT (chatgpt.com) proposent une utilisation gratuite sur smartphone sans carte bancaire.',
          'Règle impérative de sécurité : avant de coller une lettre ou une offre dans une IA gratuite publique, effacez toujours les noms complets, photos, numéros de passeport et coordonnées privées des personnes.',
        ],
        sources: [
          { label: 'Google Gemini — Accès gratuit en ligne', url: 'https://gemini.google.com/' },
          { label: 'ChatGPT — Accès gratuit navigateur', url: 'https://chatgpt.com/' },
          { label: 'UNESCO — Recommandations pour un usage responsable et éthique de l’IA', url: 'https://www.unesco.org/fr' },
        ],
      },
      {
        heading: '2. Sept modèles de questions simples prêtes à copier',
        paragraphs: [
          'Copiez l’un des modèles ci-dessous puis contrôlez toujours la réponse sur les sites officiels :',
        ],
        aiPrompts: [
          {
            title: 'Modèle 1 — Repérer les signaux d’alerte dans une offre d’emploi',
            promptText:
              'Lis ce texte d’offre d’emploi. Dis en français très simple ce qui paraît normal, ce qui manque et ce qui ressemble à une arnaque ou à de l’exploitation (frais demandés, salaire irréaliste, dette, contrat absent) :\n[Coller l’offre sans aucun nom privé]',
            verificationRule: 'Contrôler ensuite l’entreprise sur Google Recherche et Google Maps.',
          },
          {
            title: 'Modèle 2 — Traduire et vérifier les clauses d’un contrat étranger',
            promptText:
              'Traduis ce passage en français facile et explique s’il contient des clauses dangereuses (retenue de salaire, dette de voyage, garde du passeport, horaires abusifs) :\n[Coller le texte anonymisé]',
            verificationRule: 'Faire relire le document original par un service d’aide juridique avant toute signature.',
          },
          {
            title: 'Modèle 3 — Liste de questions à poser au recruteur',
            promptText:
              'On me propose un emploi à l’étranger dans le secteur [préciser]. Donne-moi 6 questions simples et polies à poser par écrit pour vérifier si le recrutement est légal.',
            verificationRule: 'Comparer les réponses obtenues aux règles publiques de l’ambassade.',
          },
          {
            title: 'Modèle 4 — Vérifier une promesse de visa',
            promptText:
              'Quelqu’un affirme qu’on peut travailler légalement avec un visa touristique en payant une agence à l’arrivée. Explique en français simple pourquoi c’est vrai ou faux.',
            verificationRule: 'Confirmer obligatoirement sur le portail gouvernemental officiel du pays d’accueil.',
          },
          {
            title: 'Modèle 5 — Rédiger un court message de prévention WhatsApp',
            promptText:
              'Écris un message bienveillant et facile à lire pour un groupe communautaire expliquant 3 réflexes gratuits pour vérifier une offre avant d’envoyer de l’argent.',
            verificationRule: 'Relire avec les membres du comité local pour l’adapter au terrain.',
          },
          {
            title: 'Modèle 6 — Comparer deux messages contradictoires',
            promptText:
              'Compare ces deux messages du même interlocuteur et relève toutes les contradictions sur les dates, lieux et sommes demandées.',
            verificationRule: 'Conserver les captures d’écran originales pour l’orientation éventuelle.',
          },
          {
            title: 'Modèle 7 — Préparer un petit jeu de rôle de causerie',
            promptText:
              'Propose un dialogue court de 5 minutes entre un jeune qui hésite devant une offre et un relais communautaire calme qui lui montre comment vérifier gratuitement.',
            verificationRule: 'Rappeler qu’un relais oriente et informe sans jamais enquêter ni accuser.',
          },
        ],
        sources: [
          { label: 'OIM / UNESCO — Littératie numérique et vérification des sources', url: 'https://www.unesco.org/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Prompt (consigne simple)',
        definition: 'Question ou instruction écrite en français clair dans un assistant gratuit d’intelligence artificielle pour analyser ou résumer un texte.',
        sourceLabel: 'Guide pédagogique Migration Vigilance',
        sourceUrl: 'https://gemini.google.com/',
      },
      {
        term: 'Hallucination / Erreur d’IA',
        definition: 'Situation où un outil d’IA formule avec assurance une information fausse ou inventée ; d’où l’obligation absolue de vérifier auprès des sources officielles.',
        sourceLabel: 'UNESCO — Éthique et fiabilité de l’IA',
        sourceUrl: 'https://www.unesco.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Ce que l’IA gratuite sait faire vs ce qu’elle ne prouve pas',
        context: 'Usage prudent sur smartphone.',
        alertLevel: 'vigilance',
        points: [
          'Utile pour : résumer un long texte, traduire, lister les incohérences apparentes d’un discours.',
          'Incapable seule de prouver : si une entreprise existe physiquement aujourd’hui ou si un numéro de visa est authentique.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M9-01',
        title: 'Lettre bien rédigée mais entreprise fictive',
        situation:
          'Un participant copie une lettre très polie dans un assistant gratuit qui répond : « Le document est bien structuré et professionnel ». Peut-on conclure que l’offre est vraie ?',
        questions: [
          'Pourquoi une belle rédaction ne garantit-elle aucune authenticité ?',
          'Quels contrôles gratuits manuels restent indispensables ?',
        ],
        analysisElements: [
          'Des réseaux d’escroquerie utilisent eux-mêmes des outils automatiques pour écrire des lettres sans fautes.',
          'Il faut vérifier le vrai site de l’entreprise, son adresse sur Google Maps et les règles de visa de l’ambassade.',
        ],
        recommendedOrientation:
          'Toujours traiter la réponse d’une IA comme une simple aide de lecture, jamais comme une certification.',
      },
    ]),
    illustrationKey: 'mod_09',
    illustrationCaption: 'S’aider des outils gratuits d’IA tout en gardant un esprit critique et en vérifiant les sources officielles.',
    keyTakeaways: [
      'Utilisez uniquement les versions gratuites sur navigateur (aucun abonnement payant n’est utile).',
      'Effacez toujours les noms, téléphones et passeports avant de copier un texte dans un outil public.',
      'Vérifiez systématiquement la réponse sur le site officiel de l’ambassade ou de l’organisme cité.',
    ],
    resourceLabels: ['Guide des prompts gratuits Migration Vigilance'],
    audioScript:
      'Module 9 : Utilisation gratuite de l’intelligence artificielle pour vérifier et s’informer. Les outils gratuits comme Google Gemini ou ChatGPT accessibles sur navigateur peuvent rendre de grands services sur un simple téléphone : ils traduisent rapidement un contrat écrit dans une autre langue, repèrent les contradictions entre deux messages ou proposent de bonnes questions à poser à un recruteur. Cependant, retenez deux règles de sécurité absolues. Première règle : ne copiez jamais de passeport, de vrai nom ou de numéro privé d’une personne vulnérable dans un outil grand public, effacez toujours les données personnelles avant. Deuxième règle : une intelligence artificielle peut se tromper avec beaucoup d’assurance. De plus, des fraudeurs utilisent aussi ces outils pour rédiger de très belles lettres sans aucune faute. L’intelligence artificielle doit donc toujours rester un premier coup d’œil de lecture : la preuve finale vient toujours d’une source officielle, comme le site de l’ambassade, Google Maps ou une vérification directe.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_10',
    dayNumber: 3,
    moduleNumber: 10,
    title: 'Vérification pratique des offres d’emploi et opportunités migratoires',
    axisName: 'Axe 3 · Vérification pratique avec des outils gratuits',
    estimatedMinutes: 75,
    objectives: [
      'Appliquer la fiche pratique de vérification en 6 étapes avant tout engagement financier.',
      'Contrôler l’existence légale d’une agence ou d’un programme de bourse avec des outils gratuits.',
      'Télécharger et diffuser la fiche de contrôle dans sa communauté.',
    ],
    introduction:
      'Ce module rassemble les réflexes des Modules 5 à 9 dans une méthode complète en 6 étapes faciles à retenir et à cocher avant de payer le moindre frais.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. La méthode complète de contrôle en 6 étapes',
        paragraphs: [
          'Passez systématiquement toute offre d’emploi, de bourse ou de voyage par ces six vérifications simples :',
        ],
        bullets: [
          '1. Identifier l’employeur ou l’université : rechercher son nom officiel et son véritable site web institutionnel.',
          '2. Localiser le bureau physique : vérifier l’adresse écrite sur Google Maps et les annuaires publics gratuits.',
          '3. Lire tout le contrat avant départ : poste précis, salaire net, heures, jours de repos, prise en charge du billet et du retour.',
          '4. Contrôler les paiements : refuser tout envoi par transfert mobile à un particulier ou tout frais de recrutement illégal.',
          '5. Vérifier le visa sur le portail officiel du pays : comparer ce que dit l’intermédiaire avec les règles publiques de l’ambassade.',
          '6. Protéger ses documents : aucune remise de passeport à un tiers pour « garantie ».',
        ],
        sources: [
          { label: 'OIM — Préparation au départ et recrutement sûr', url: 'https://www.iom.int/fr' },
          { label: 'OIT — Directives sur le recrutement équitable', url: 'https://www.ilo.org/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Contrôle croisé gratuit',
        definition: 'Vérification d’une information à travers au moins deux sources publiques indépendantes (site officiel + carte Maps ou registre légal).',
        sourceLabel: 'OIT / OIM — Bonnes pratiques de vérification',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Télécharger la Fiche de vérification (PDF & Word)',
        context: 'Disponible gratuitement dans l’Espace documentaire.',
        alertLevel: 'prevention',
        points: [
          'Utilisable en papier lors des réunions d’associations ou enregistrée hors ligne sur téléphone.',
          'Permet à une famille entière d’évaluer calmement une proposition en 10 minutes.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M10-01',
        title: 'Offre de « bourse complète + travail 30h » contre frais urgents',
        situation:
          'Une publication promet une bourse universitaire couvrant 100 % des frais + un emploi salarié dès le premier jour, moyennant 120 000 FCFA de frais de dossier à payer avant vendredi.',
        questions: ['Quelles vérifications de la fiche en 6 étapes démasquent immédiatement l’annonce ?'],
        analysisElements: [
          'Les vraies bourses publiques officielles sont gratuites à la candidature et publiées uniquement sur les sites ministériels ou universitaires officiels.',
          'L’urgence et le paiement hors guichet universitaire confirment la fraude.',
        ],
        recommendedOrientation:
          'Consulter directement le site officiel de l’université citée et ne rien envoyer.',
      },
    ]),
    illustrationKey: 'mod_10',
    illustrationCaption: 'Vérifier méthodiquement chaque rubrique d’un dossier ou d’une offre avant signature.',
    keyTakeaways: [
      'Si une seule des 6 étapes soulève un doute sérieux, suspendez tout paiement et demandez un avis.',
      'Gardez toujours la Fiche pratique de vérification en PDF ou Word à portée de main.',
    ],
    resourceLabels: ['Fiches de vérification des offres d’emploi', 'Fiches de vérification des agences'],
    audioScript:
      'Module 10 : Vérification pratique des offres d’emploi et opportunités migratoires. Pour conclure cette troisième journée sur les outils gratuits, voici la fiche en six étapes simples à appliquer avant toute décision. Étape 1 : vérifiez l’identité exacte de l’entreprise ou de l’université sur son véritable site internet officiel, et méfiez-vous des contacts utilisant seulement WhatsApp ou gmail. Étape 2 : cherchez l’adresse physique sur Google Maps pour confirmer que le bureau existe. Étape 3 : exigez un contrat complet avant le départ mentionnant le salaire net, les horaires et le droit au repos. Étape 4 : refusez tout paiement urgent par transfert mobile à un particulier ; selon l’OIT, le recrutement légitime ne doit pas endetter le travailleur. Étape 5 : vérifiez la règle réelle du visa sur le site officiel de l’ambassade. Étape 6 : n’acceptez jamais de remettre votre passeport à l’employeur. Retenez cette règle d’or : si une seule de ces six vérifications bloque, ne payez rien et demandez conseil.',
    published: true,
    createdBy: 'system_seed',
  },

  // =========================================================
  // JOUR 4 : MODULES 11, 12, 13, 14 (NUMÉROTATION CONTINUE)
  // =========================================================
  {
    id: 'mod_11',
    dayNumber: 4,
    moduleNumber: 11,
    title: 'Accueillir et reconnaître les personnes vulnérables et migrants de retour',
    axisName: 'Axe 4 · Protection, écoute et orientation',
    estimatedMinutes: 60,
    objectives: [
      'Adopter une posture humaine d’accueil et d’écoute sans aucun jugement.',
      'Identifier les besoins urgents d’un migrant de retour ou d’une victime d’exploitation.',
      'Protéger strictement la confidentialité et l’identité de la personne.',
    ],
    introduction:
      'Qu’il s’agisse d’un migrant de retour éprouvé par son parcours ou d’une personne exploitée près de chez nous, la qualité du premier accueil détermine la confiance. Écouter dans le calme et le secret évite de blesser à nouveau la personne.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Les besoins prioritaires lors du premier contact',
        paragraphs: [
          'Selon les règles humanitaires de l’OIM et de la Croix-Rouge, une personne en détresse a d’abord besoin d’être en sécurité, d’être soignée et de se reposer dans un endroit sûr, puis de recevoir un soutien moral et familial.',
        ],
        sources: [
          { label: 'OIM — Principes d’assistance directe aux migrants vulnérables', url: 'https://www.iom.int/fr' },
        ],
      },
      {
        heading: '2. Règles d’or d’un accueil digne et confidentiel',
        paragraphs: [
          'Évitez les comportements qui stigmatisent ou mettent la personne en danger :',
        ],
        bullets: [
          'Parler dans un lieu discret : ne jamais poser de questions intimes devant des curieux.',
          'Ne jamais prendre ni diffuser de photo ou vidéo sur les réseaux sociaux.',
          'Respecter le rythme de la personne : ne pas l’obliger à tout raconter immédiatement.',
          'Rappeler qu’elle a droit au respect et à une aide gratuite sans reproche.',
        ],
        sources: [
          { label: 'UNODC — Accueil centré sur les victimes et approche tenant compte des traumatismes', url: 'https://www.unodc.org/' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Confidentialité stricte',
        definition: 'Engagement absolu de ne jamais révéler le nom, le visage ou le vécu d’une personne accompagnée à des tiers non autorisés.',
        sourceLabel: 'HCR / OIM — Standards de confidentialité',
        sourceUrl: 'https://www.unhcr.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Mots qui rassurent vs paroles qui blessent',
        context: 'Accueil d’un jeune revenu après un échec migratoire.',
        alertLevel: 'prevention',
        points: [
          'À dire : « Je suis heureux que vous soyez sain et sauf. Si vous voulez, nous pouvons voir ensemble qui peut vous soutenir discrètement. »',
          'À éviter : « Pourquoi es-tu parti sans réfléchir ? Tu as gaspillé l’argent de la famille ! »',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M11-01',
        title: 'Repli sur soi après un retour difficile',
        situation:
          'Un jeune revenu depuis deux semaines n’ose plus sortir de sa cour par peur des moqueries du quartier après avoir perdu ses économies.',
        questions: ['Comment un pair migrant de retour ou un leader local peut-il l’approcher avec respect ?'],
        analysisElements: [
          'Entretien individuel discret, reconnaissance de sa dignité et information sur les dispositifs locaux d’écoute et de réinsertion (AEJ, OIM, centres sociaux).',
        ],
        recommendedOrientation:
          'Proposer une écoute morale confidentielle et orienter vers une structure locale qui aide à trouver une formation ou un métier.',
      },
    ]),
    illustrationKey: 'mod_11',
    illustrationCaption: 'Accueillir avec dignité, écoute calme et confidentialité.',
    keyTakeaways: [
      'La confidentialité protège la réputation et la sécurité physique de la personne.',
      'Aucune photo, aucun jugement : la bienveillance permet à la personne d’accepter une aide adaptée.',
    ],
    resourceLabels: ['Répertoire des structures de protection'],
    audioScript:
      'Module 11 : Accueillir et reconnaître les personnes vulnérables et migrants de retour. Lorsqu’une personne revient d’un parcours difficile ou sort d’une situation d’exploitation, la première étape n’est pas de lui poser mille questions. Selon les protocoles de l’OIM et de la Croix-Rouge, il faut d’abord s’assurer de sa sécurité immédiate, de son besoin de soins ou de repos. Pour un accueil digne, retenez quatre règles simples. Premièrement : recevez la personne dans un endroit discret, jamais devant des voisins curieux. Deuxièmement : ne faites aucune photo ni vidéo pour les réseaux sociaux. Troisièmement : ne portez aucun jugement, ne dites jamais « tu n’aurais pas dû partir ». Quatrièmement : laissez-la parler à son rythme et garantissez-lui le secret absolu. Cette attitude calme et respectueuse redonne confiance et ouvre la porte vers un soutien médical, psychologique ou de réinsertion.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_12',
    dayNumber: 4,
    moduleNumber: 12,
    title: 'Techniques de prévention communautaire',
    axisName: 'Axe 4 · Protection, écoute et orientation',
    estimatedMinutes: 60,
    objectives: [
      'Adapter le message de prévention aux jeunes, aux femmes, aux familles et aux anciens.',
      'Animer des causeries participatives simples sans budget ni matériel technique lourd.',
      'Désamorcer les fausses rumeurs sans créer de tension.',
    ],
    introduction:
      'La meilleure barrière contre les réseaux frauduleux est une communauté bien informée. Des causeries de 30 minutes dans les associations, marchés, lycées ou radios locales suffisent pour transmettre les bons réflexes gratuits.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Adapter le discours à chaque public',
        paragraphs: [
          'Un message identique ne touche pas tout le monde de la même façon :',
        ],
        bullets: [
          'Jeunes : montrer comment vérifier gratuitement une annonce sur smartphone en 3 minutes et présenter les formations ou emplois locaux.',
          'Femmes et mères : sensibiliser sur les risques des offres de travail domestique à l’étranger ou du « placement » d’adolescentes.',
          'Parents et leaders : encourager le temps de vérification en famille avant d’emprunter ou de vendre une parcelle.',
        ],
        sources: [
          { label: 'OIM — Engagement communautaire et communication pour le développement (C4D)', url: 'https://www.iom.int/fr' },
        ],
      },
      {
        heading: '2. Format léger d’une causerie participative de 30 minutes',
        paragraphs: [
          'Aucun vidéoprojecteur n’est indispensable : commencez par lire un petit exemple fictif (5 min), invitez les participants à repérer ce qui semble suspect (15 min), puis partagez les 3 réflexes gratuits et les vrais numéros de protection locaux (10 min).',
        ],
        sources: [
          { label: 'UNESCO / OIM — Guides d’animation participative communautaire', url: 'https://www.unesco.org/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Causerie éducative communautaire',
        definition: 'Rencontre interactive en petit groupe fondée sur l’écoute, le jeu de questions-réponses et l’exemple concret plutôt que sur un long discours.',
        sourceLabel: 'OIM — Communication communautaire participative',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Déroulé prêt en 3 étapes pour un quartier ou village',
        context: 'Animation avec supports papier et téléphone ordinaire.',
        alertLevel: 'prevention',
        points: [
          '1. Accueillir sans juger le projet de voyage.',
          '2. Tester en direct un exemple fictif sur Google Lens ou Google Maps avec le téléphone.',
          '3. Distribuer les numéros gratuits d’aide et d’orientation.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M12-01',
        title: 'Répondre avec calme à la rumeur dans une assemblée',
        situation:
          'En réunion, quelqu’un lance : « Aujourd’hui, sans passer par un démarcheur payant, personne n’a de visa ». Comment réagir ?',
        questions: ['Comment corriger cette idée reçue sans humilier l’intervenant ?'],
        analysisElements: [
          'Valider son désir de réussite, montrer combien de familles ont perdu leurs économies, et montrer en direct le portail public gratuit d’un consulat.',
        ],
        recommendedOrientation:
          'Toujours prouver par l’exemple concret et positif plutôt que par la dispute.',
      },
    ]),
    illustrationKey: 'mod_12',
    illustrationCaption: 'Causerie communautaire accessible en plein air avec les habitants et jeunes.',
    keyTakeaways: [
      'Une bonne sensibilisation écoute les projets des participants au lieu de leur faire la morale.',
      'Des séances courtes de 30 minutes avec des cas concrets suffisent pour transformer les réflexes d’un quartier.',
    ],
    resourceLabels: ['Supports de sensibilisation communautaire'],
    audioScript:
      'Module 12 : Techniques de prévention communautaire. Pour faire passer les bons réflexes, il n’est pas nécessaire d’avoir une grande salle équipée ou du matériel coûteux. Une causerie participative de trente minutes sous un arbre, au marché ou dans un foyer de jeunes suffit largement. Le secret est d’adapter votre message au public : avec les jeunes, faites une démonstration directe de Google Lens ou Google Recherche sur un téléphone ; avec les femmes et les mères, insistez sur les offres de travail domestique ou de garde d’enfants ; avec les parents, rappelez l’importance de tout vérifier avant de vendre un bien ou d’emprunter de l’argent. Ne faites jamais de discours moralisateur : écoutez d’abord les rêves et les inquiétudes de chacun, puis partagez des faits simples et les vrais numéros de protection locaux.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_13',
    dayNumber: 4,
    moduleNumber: 13,
    title: 'Signalement et orientation sécurisée',
    axisName: 'Axe 4 · Protection, écoute et orientation',
    estimatedMinutes: 75,
    objectives: [
      'Respecter la limite stricte du rôle communautaire : ne JAMAIS enquêter ni confronter les suspects.',
      'Connaître les circuits et numéros gratuits officiels d’orientation et de protection.',
      'Appliquer le principe « Ne pas nuire » (Do No Harm) lors de chaque transmission.',
    ],
    introduction:
      'Protéger une personne ne veut pas dire remplacer la police ou la justice. Respecter la frontière entre l’orientation sécurisée et l’enquête protège à la fois la victime et les bénévoles communautaires contre tout risque de représailles.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Limite absolue : Informer et Orienter ≠ Enquêter',
        paragraphs: [
          'Le relais communautaire agit uniquement dans un cadre d’aide et de prévention :',
        ],
        bullets: [
          'Ce qu’il FAIT : écouter calmement, recueillir les besoins urgents avec le consentement de la personne, transmettre aux services qualifiés (services sociaux, protection de l’enfance, police/gendarmerie, ONG, consulat).',
          'Ce qu’il NE FAIT JAMAIS : interroger un suspect, perquisitionner un lieu, aller négocier ou affronter un passeur/employeur, publier des accusations nominatives sur Facebook ou WhatsApp.',
        ],
        sources: [
          { label: 'HCR — Principes « Ne pas nuire » (Do No Harm) et protection communautaire', url: 'https://www.unhcr.org/fr' },
        ],
      },
      {
        heading: '2. Repères concrets de contacts de protection en Afrique subsaharienne (Exemple Côte d’Ivoire & adaptation par pays)',
        paragraphs: [
          'Chaque comité de vigilance en Afrique subsaharienne (Sénégal, Mali, Burkina Faso, Guinée, Niger, Cameroun, Bénin, Togo, RDC, Côte d’Ivoire, etc.) doit tenir à jour sa fiche locale vérifiée avec les numéros gratuits nationaux. À titre d’exemple concret, les canaux gratuits en Côte d’Ivoire comprennent :',
        ],
        bullets: [
          'Lutte contre la traite des personnes : numéro vert national (ex. 1308 CNLTP en Côte d’Ivoire ; cellule ou comité national anti-traite dans chaque État subsaharien).',
          'Protection de l’enfance : ligne verte mineurs en danger (116 dans de nombreux pays d’Afrique de l’Ouest et du Centre, ou brigade des mineurs).',
          'Secours et forces de sécurité (Police / Gendarmerie nationale) en cas de danger immédiat (ex. 110 / 111 / 170 ou 17 / 117 selon le pays).',
          'Insertion professionnelle publique et agences nationales pour l’emploi des jeunes (ex. 1399 AEJ en Côte d’Ivoire, ANPE / FNE / ONEF selon le pays).',
          'Urgences médicales (ex. 185 SAMU ou 15), ainsi que les centres sociaux publics, les bureaux pays de l’OIM, le HCR et la Croix-Rouge / Croissant-Rouge.',
        ],
        sources: [
          { label: 'Portail officiel de référence (Exemple Côte d’Ivoire — Numéros verts & CNLTP)', url: 'https://www.gouv.ci/' },
          { label: 'OIM Afrique de l’Ouest, Centrale et de l’Est — Assistance et orientation', url: 'https://rodakar.iom.int/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Orientation sécurisée (Référencement)',
        definition: 'Mise en contact confidentielle et consentie d’une personne vulnérable avec l’institution ou l’association légalement habilitée à l’aider.',
        sourceLabel: 'OIM — Mécanismes nationaux d’orientation (MNO)',
        sourceUrl: 'https://www.iom.int/fr',
      },
      {
        term: 'Principe « Ne pas nuire » (Do No Harm)',
        definition: 'Obligation d’évaluer que toute parole ou démarche d’aide n’expose ni la victime ni ses proches à un danger supplémentaire.',
        sourceLabel: 'HCR / OIM — Standards humanitaires',
        sourceUrl: 'https://www.unhcr.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Les 4 éléments utiles à transmettre lors d’une orientation',
        context: 'Appel ou fiche remise au service partenaire.',
        alertLevel: 'critique',
        points: [
          '1. Nature du besoin urgent (hébergement sûr, soins, mineur en danger, aide juridique).',
          '2. Localité et moyen sûr de joindre la personne.',
          '3. Accord clair de la personne concernée (sauf urgence vitale sur un mineur).',
          '4. Aucune diffusion d’identité sur messagerie ou réseau social.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M13-01',
        title: 'Refuser la justice privée pour protéger la victime',
        situation:
          'Des jeunes apprennent qu’un démarcheur a escroqué une voisine et veulent aller chez lui le filmer et le menacer.',
        questions: ['Pourquoi cette action est-elle illégale et dangereuse pour la voisine ?'],
        analysisElements: [
          'Risque de violences physiques, de poursuites contre les jeunes et de représailles contre la plaignante.',
        ],
        recommendedOrientation:
          'Apaiser le groupe, aider la voisine à conserver ses reçus/captures d’écran et l’accompagner vers les services sociaux, le 1308 ou la gendarmerie/police.',
      },
    ]),
    illustrationKey: 'mod_13',
    illustrationCaption: 'Orienter vers les structures compétentes et numéros gratuits sans jamais enquêter soi-même.',
    keyTakeaways: [
      'Un relais communautaire écoute et oriente : il ne mène JAMAIS d’enquête judiciaire et ne confronte JAMAIS un suspect.',
      'Tenir toujours à jour l’annuaire gratuit du pays d’origine en Afrique subsaharienne (lutte contre la traite, protection de l’enfance 116, secours d’urgence, centres sociaux, OIM).',
    ],
    resourceLabels: ['Répertoire des structures de protection'],
    audioScript:
      'Module 13 : Signalement et orientation sécurisée. C’est l’un des modules les plus importants de cette formation. Quand une personne nous confie être victime d’une arnaque grave ou d’exploitation, la première règle est absolue : vous n’êtes ni policier, ni enquêteur, ni juge. Un relais communautaire écoute, informe et oriente en sécurité. Il ne confronte jamais un suspect, il ne se rend jamais chez un passeur pour le filmer ou l’intimider, et il ne publie jamais de noms sur les réseaux sociaux. Appliquez le principe « Ne pas nuire » : demandez l’accord de la personne et appelez les services compétents de votre pays en Afrique subsaharienne. À titre d’exemple, en Côte d’Ivoire existent le 1308 pour la lutte contre la traite, le 116 pour la protection de l’enfance, le 110 ou 170 pour les secours, le 185 pour le SAMU et le 1399 pour l’emploi des jeunes. Dans chaque pays — Sénégal, Mali, Burkina Faso, Guinée, Niger, Cameroun, Bénin, Togo ou RDC — notez les numéros officiels équivalents, les centres sociaux publics, les bureaux de l’OIM et la Croix-Rouge.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_14',
    dayNumber: 4,
    moduleNumber: 14,
    title: 'Élaboration d’un mécanisme communautaire de vigilance',
    axisName: 'Axe 4 · Protection, écoute et orientation',
    estimatedMinutes: 60,
    objectives: [
      'Organiser un petit comité local bénévole entre jeunes, femmes, migrants de retour et leaders.',
      'Mettre en place un fonctionnement simple, gratuit et durable.',
      'Tenir à jour un annuaire local fiable et des alertes préventives positives.',
    ],
    introduction:
      'Une seule personne s’épuise vite ; une équipe soudée de cinq à dix relais locaux rend la vigilance durable, coordonne les vérifications gratuites et maintient le lien avec les partenaires sociaux.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Composition simple d’un comité local de vigilance',
        paragraphs: [
          'Un mécanisme communautaire efficace peut réunir des profils complémentaires : un représentant de la jeunesse, une représentante des groupements de femmes, un migrant de retour volontaire, un leader communautaire ou chef de quartier, et un point focal orientation.',
        ],
        sources: [
          { label: 'OIM — Réseaux communautaires de vigilance et de prévention', url: 'https://www.iom.int/fr' },
        ],
      },
      {
        heading: '2. Règles pratiques de fonctionnement sans moyens lourds',
        paragraphs: [
          'Pour durer sans budget lourd, adoptez quatre habitudes simples :',
        ],
        bullets: [
          'Une courte rencontre mensuelle de 45 minutes pour partager les nouvelles rumeurs ou annonces suspectes observées.',
          'Un répertoire à jour sur papier et téléphone avec les coordonnées des services sociaux et autorités locales.',
          'Une règle de confidentialité signée ou engagée moralement par chaque membre.',
          'Des messages d’information positifs partagés dans les écoles, marchés et groupes locaux.',
        ],
        sources: [
          { label: 'UNODC — Partenariats communautaires de prévention', url: 'https://www.unodc.org/' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Mécanisme communautaire de vigilance',
        definition: 'Réseau local volontaire de personnes de confiance organisées pour informer, vérifier ensemble les fausses rumeurs et orienter vers les structures compétentes.',
        sourceLabel: 'OIM — Protection communautaire',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Fiche locale d’orientation en une seule page',
        context: 'À afficher dans les centres culturels et associations.',
        alertLevel: 'prevention',
        points: [
          'Numéros verts nationaux (traite, enfance, urgences).',
          'Adresse du centre social public du secteur.',
          'Contacts des points focaux locaux jeunesse et emploi.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M14-01',
        title: 'Vague de fausses affiches près d’un lycée professionnel',
        situation:
          'Des élèves reçoivent la même affiche promettant des stages payés à l’étranger sans entretien.',
        questions: ['Comment le comité local réagit-il efficacement sous 48 heures ?'],
        analysisElements: [
          'Deux membres vérifient gratuitement l’affiche avec Google Recherche et Google Maps, puis proposent au proviseur une courte séance d’information préventive avec les élèves.',
        ],
        recommendedOrientation:
          'Alerter la direction scolaire et distribuer la fiche de vérification gratuite aux élèves et parents.',
      },
    ]),
    illustrationKey: 'mod_14',
    illustrationCaption: 'Travail coordonné des relais locaux pour vérifier et orienter ensemble.',
    keyTakeaways: [
      'Un petit comité mixte (jeunes, femmes, migrants de retour, leaders) fonctionne mieux et protège plus de familles.',
      'Des règles claires de confidentialité et de non-enquête garantissent la crédibilité du comité.',
    ],
    resourceLabels: ['Répertoire des structures de protection', 'Supports de sensibilisation communautaire'],
    audioScript:
      'Module 14 : Élaboration d’un mécanisme communautaire de vigilance. Une personne seule ne peut pas répondre à toutes les fausses rumeurs qui circulent dans un village ou un grand quartier. En revanche, une petite équipe locale de cinq à dix volontaires fiables peut faire une grande différence sans aucun budget lourd. Réunissez des profils complémentaires : des jeunes, des responsables d’associations de femmes, des migrants de retour prêts à témoigner, et un leader respecté. Comment fonctionne ce comité ? Une courte réunion par mois pour faire le point, un répertoire vérifié des numéros d’urgence et centres sociaux gardé sur papier et téléphone, et le respect absolu du secret pour toute personne aidée. Lorsque de nouvelles fausses offres apparaissent près d’un lycée ou d’un marché, deux membres prennent cinq minutes pour vérifier gratuitement en ligne, puis informent calmement les habitants et les chefs d’établissement.',
    published: true,
    createdBy: 'system_seed',
  },

  // =========================================================
  // JOUR 5 : MODULES 15, 16 (NUMÉROTATION STRICTEMENT CONTINUE)
  // =========================================================
  {
    id: 'mod_15',
    dayNumber: 5,
    moduleNumber: 15,
    title: 'Simulation générale (Cas 1 à 4)',
    axisName: 'Axe 4 · Mise en pratique et plans d’action',
    estimatedMinutes: 120,
    objectives: [
      'Mobiliser tous les acquis des Séquences 1 à 4 sur quatre cas complets réalistes (Cas 1 à 4).',
      'Repérer les indicateurs, évaluer les risques, choisir les outils gratuits de vérification et définir l’orientation sûre.',
      'S’exercer à dialoguer calmement avec une personne vulnérable ou un candidat tenté par une offre suspecte.',
    ],
    introduction:
      'Cette séance centrale de la Séquence 5 met les participants en situation réelle à travers quatre dossiers complets (CAS 1 à CAS 4). Chaque équipe présente son analyse sur cinq points : situation, indicateurs, risques, vérifications gratuites et orientation.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Consigne de travail en sous-groupes pour les Cas 1 à 4',
        paragraphs: [
          'Pour chaque cas ci-dessous, répondez successivement aux cinq questions : 1) Quelle est la situation observée ? 2) Quels indicateurs d’alerte sont présents ? 3) Quels risques court la personne ? 4) Quelles vérifications gratuites faire sur smartphone ? 5) Quelle orientation sécurisée proposer sans jamais enquêter ?',
        ],
        sources: [
          { label: 'OIT / OIM — Études de cas pratiques de protection et de prévention', url: 'https://www.ilo.org/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Grille de simulation en 5 points',
        definition: 'Méthode d’entraînement structurée (Faits → Indicateurs → Risques → Vérifications gratuites → Orientation) avant l’action sur le terrain.',
        sourceLabel: 'Manuel pédagogique Migration Vigilance',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Grille de restitution commune en salle',
        context: 'Présentation rapide en 5 minutes par groupe.',
        alertLevel: 'prevention',
        points: [
          '1. Résumé factuel de la situation.',
          '2. Indicateurs repérés (exploitation ou migration irrégulière).',
          '3. Risques pour la personne et sa famille.',
          '4. Vérifications gratuites effectuées (Google, Lens, Maps, site officiel).',
          '5. Orientation sûre vers la structure compétente.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS 1',
        title: 'CAS 1 : Offre d’emploi en France, Italie ou Espagne avec frais demandés avant le départ',
        situation:
          'Un jeune reçoit sur WhatsApp une prétendue lettre d’embauche agricole ou logistique en Italie, en Espagne ou en France avec un logo flou, une adresse @gmail.com et une demande de frais de dossier par transfert mobile sous 48h pour « activer visa et billet ».',
        questions: [
          'Quels indicateurs d’alerte identifiez-vous ?',
          'Quelles vérifications gratuites réaliser sur téléphone (registres d’entreprises et portails consulaires) ?',
          'Quelle réponse et orientation proposer ?',
        ],
        analysisElements: [
          'Indicateurs : transfert mobile à un particulier, délai d’urgence (48h), e-mail @gmail.com, promesse de visa hors consulat.',
          'Vérifications gratuites : Annuaire des Entreprises / Infogreffe (France), Registro Imprese (Italie), Google Recherche, Google Maps et portail consulaire officiel (France-Visas, Vistoperitalia, Exteriores).',
        ],
        recommendedOrientation:
          'Déconseiller tout versement, montrer comment vérifier gratuitement et orienter vers les services nationaux officiels de l’emploi.',
      },
      {
        caseCode: 'CAS 2',
        title: 'CAS 2 : Passage clandestin vers la Grèce, l’Italie ou l’Espagne via la Libye, la Tunisie, l’Algérie ou le Maroc',
        situation:
          'Un démarcheur propose à trois jeunes d’Afrique subsaharienne de traverser le désert puis la Méditerranée par la Libye, la Tunisie, l’Algérie ou le Maroc pour entrer en Grèce, en Italie ou en Espagne « sans passeport ni visa », avec paiement échelonné en route et consigne de ne rien dire aux parents.',
        questions: [
          'Quels risques vitaux et d’exploitation menacent ces jeunes en transit et à l’arrivée ?',
          'Comment prévenir les jeunes et leurs familles avec tact ?',
        ],
        analysisElements: [
          'Signaux : absence de documents officiels, secret imposé vis-à-vis de la famille, risques documentés par l’OIM de détention arbitraire, extorsion, travail forcé et naufrage en mer.',
        ],
        recommendedOrientation:
          'Dialogue respectueux en impliquant une personne de confiance familiale et orientation vers les agences publiques d’emploi et de formation du pays.',
      },
      {
        caseCode: 'CAS 3',
        title: 'CAS 3 : Migrant de retour victime de confiscation de passeport et travail forcé',
        situation:
          'Une femme revenue récemment raconte que son employeur en Tunisie ou en Europe du Sud avait gardé son passeport dès le premier jour, l’empêchait de sortir et ne lui a versé que le quart du salaire promis.',
        questions: [
          'Quels indicateurs OIT de travail forcé et de traite sont caractérisés ?',
          'Quelle posture d’accueil et quelle orientation mettre en œuvre ?',
        ],
        analysisElements: [
          'Rétention de documents, restriction de mouvement et retenue de salaire.',
          'Accueil confidentiel sans jugement, évaluation des besoins médicaux et psychologiques immédiats.',
        ],
        recommendedOrientation:
          'Orientation confidentielle vers les services sociaux locaux, la cellule nationale anti-traite (ex. 1308 en Côte d’Ivoire ou service équivalent en Afrique subsaharienne), l’OIM et l’aide juridique gratuite.',
      },
      {
        caseCode: 'CAS 4',
        title: 'CAS 4 : Double arnaque ciblant un migrant de retour déjà escroqué',
        situation:
          'Un migrant revenu après avoir perdu ses économies est abordé par un inconnu qui lui demande 100 000 FCFA « d’honoraires d’avocat » en promettant de récupérer son argent et de lui trouver un contrat au Canada le mois suivant.',
        questions: [
          'Pourquoi les personnes déjà escroquées sont-elles vulnérables à une seconde arnaque ?',
          'Quelles vérifications gratuites et quelle orientation appliquer ?',
        ],
        analysisElements: [
          'Arnaque dite « à la récupération » exploitant l’espoir de réparer une perte financière.',
          'Aucun avocat ni programme public canadien officiel ne recrute par transfert mobile.',
        ],
        recommendedOrientation:
          'Soutien bienveillant, vérification sur le site officiel du gouvernement canadien (canada.ca) et orientation vers un accompagnement local de réinsertion.',
      },
    ]),
    illustrationKey: 'mod_15',
    illustrationCaption: 'Mise en situation pratique sur les quatre cas de terrain.',
    keyTakeaways: [
      'Croiser toujours indicateurs observés et vérifications gratuites avant de conseiller une décision.',
      'Protéger les migrants de retour contre les doubles arnaques en diffusant les voies d’aide officielles.',
    ],
    resourceLabels: ['Livret de simulation Cas 1 à 4'],
    audioScript:
      'Module 15 : Simulation générale, Cas 1 à 4. Cette grande séance de la cinquième journée rassemble tout ce que nous avons appris sur quatre situations réelles. Dans le Cas 1, un jeune reçoit une offre d’emploi en Europe avec logo flou, adresse gmail et demande urgente d’argent par mobile money : on vérifie gratuitement l’entreprise sur Google et Google Maps et on conseille de ne rien payer. Dans le Cas 2, un démarcheur propose un voyage clandestin sans papiers en demandant de le cacher aux parents : on alerte sur les dangers vitaux et les risques d’extorsion en route, tout en orientant vers des formations locales. Dans le Cas 3, une femme de retour raconte qu’on lui a confisqué son passeport et retenu son salaire : il s’agit clairement d’exploitation moderne selon l’OIT, et la priorité est un accueil confidentiel puis l’orientation sociale et psychologique. Enfin dans le Cas 4, un inconnu réclame 100 000 francs à un migrant de retour en promettant de récupérer son argent perdu : c’est une double arnaque, il faut l’en protéger et l’orienter vers une vraie structure de réinsertion.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_16',
    dayNumber: 5,
    moduleNumber: 16,
    title: 'Élaboration des plans d’action communautaires',
    axisName: 'Axe 4 · Mise en pratique et plans d’action',
    estimatedMinutes: 90,
    objectives: [
      'Transformer les acquis de la formation en un plan d’action réaliste adapté à sa localité ou association.',
      'Définir des activités concrètes gratuites ou très peu coûteuses réalisables sur 3 à 6 mois.',
      'Renseigner, exporter et partager son plan d’action complet en format PDF ou Word.',
    ],
    introduction:
      'Ce seizième et dernier module conclut le programme : chaque participant ou comité repart avec un Plan d’action communautaire complet en huit rubriques, prêt à être mis en œuvre dès la semaine suivante dans son quartier ou village.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Les 8 rubriques du Plan d’action communautaire',
        paragraphs: [
          'Rendez-vous dans l’onglet « Exercices pratiques » pour remplir le constructeur interactif et télécharger votre plan finalisé en PDF ou Word :',
        ],
        bullets: [
          '1. Problème prioritaire identifié dans la localité.',
          '2. Publics visés (jeunes, femmes, parents, migrants de retour, élèves).',
          '3. Objectifs concrets et réalistes.',
          '4. Activités prévues (causeries, ateliers smartphone gratuit, affichage des contacts).',
          '5. Partenaires locaux associés (centres sociaux, associations, radios, écoles, chefferies).',
          '6. Calendrier simple sur 3 à 6 mois.',
          '7. Moyens accessibles sur place (salle communautaire, copies papier, téléphones).',
          '8. Résultats attendus et suivi trimestriel.',
        ],
        sources: [
          { label: 'OIM — Méthodologie d’engagement des leaders et plans communautaires', url: 'https://www.iom.int/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Plan d’action communautaire',
        definition: 'Feuille de route opérationnelle précisant qui agit, pour quel public, quand et avec quels partenaires locaux pour prévenir les risques migratoires.',
        sourceLabel: 'Guide de planification communautaire — OIM',
        sourceUrl: 'https://www.iom.int/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Exemple de mini-plan sur 3 mois sans budget lourd',
        context: 'Association de jeunes ou groupement de femmes.',
        alertLevel: 'prevention',
        points: [
          'Mois 1 : Réunion de restitution avec 20 membres + affichage de l’annuaire d’orientation.',
          'Mois 2 : Deux ateliers pratiques « Vérifier gratuitement une offre avec son téléphone ».',
          'Mois 3 : Point d’étape avec le centre social et partage des expériences réussies.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M16-01',
        title: 'Finalisation et téléchargement du plan de localité',
        situation:
          'Chaque groupe complète les 8 rubriques du constructeur de Plan d’action dans l’espace Exercices pratiques afin de disposer d’un document propre pour son comité local.',
        questions: [
          'Vos activités sont-elles réalisables avec les moyens locaux disponibles ?',
          'Avez-vous bien inscrit les contacts vérifiés des structures d’orientation ?',
        ],
        analysisElements: [
          'Un plan simple, concret et partagé avec les partenaires locaux a beaucoup plus d’impact qu’un grand projet théorique.',
        ],
        recommendedOrientation:
          'Exporter le plan en PDF ou Word depuis l’onglet « Exercices pratiques » et planifier la première causerie sous 15 jours.',
      },
    ]),
    illustrationKey: 'mod_16',
    illustrationCaption: 'Construction collaborative d’un plan d’action local réaliste et téléchargeable.',
    keyTakeaways: [
      'Un plan simple réellement mis en œuvre chaque mois vaut mieux qu’un long rapport oublié.',
      'N’oubliez pas de télécharger également le Guide général de formation (PDF/Word) pour vos animations futures.',
    ],
    resourceLabels: ['Modèle de Plan d’action communautaire (PDF & Word)'],
    audioScript:
      'Module 16 : Élaboration des plans d’action communautaires. Pour que cette formation transforme durablement la prévention dans votre quartier ou village, chaque participant ou comité prépare son Plan d’action communautaire en huit rubriques concrètes : problème prioritaire, publics visés, objectifs atteignables, activités gratuites de sensibilisation et de vérification sur smartphone, partenaires locaux, calendrier réaliste sur trois à six mois, moyens simples disponibles et résultats attendus. Téléchargez ce formulaire en PDF ou Word et complétez le parcours avec les modules 17 et 18 sur la vérification des registres officiels et des pays de destination.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_17',
    dayNumber: 5,
    moduleNumber: 17,
    title: 'Vérification des informations sur les pays de destination et des promesses migratoires',
    axisName: 'Axe 3 · Vérification légale gratuite et protection',
    estimatedMinutes: 90,
    objectives: [
      'Identifier avec précision l’émetteur d’une proposition (passeur, rabatteur à commission, agence, ou connaissance à l’étranger) et vérifier sa localisation réelle.',
      'Maîtriser gratuitement les registres officiels d’entreprises et d’agences (OpenCorporates, Annuaire des Entreprises / Infogreffe, Registro Imprese, VIES, Corporations Canada, UAE NER, RCCM).',
      'Confronter toute promesse aux réalités juridiques et économiques officielles des pays clés (France, Italie, Espagne, Grèce, Tunisie, Maroc, Algérie, Libye, Canada, pays du Golfe).',
      'Détecter les 4 signaux d’alarme critiques avant tout paiement et remplir la Grille de vérification d’une proposition migratoire.',
    ],
    introduction:
      'Dans ce module pratique, vous apprenez à vérifier facilement et gratuitement les promesses faites par un passeur, un démarcheur, une agence ou un proche déjà à l’étranger. Trois règles simples nous guident : prévenir les risques (sans jamais encourager un voyage illégal), séparer la vraie loi d’une simple rumeur, et respecter toujours les migrants sans jamais les juger.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Identifier qui parle vraiment et garder le respect',
        paragraphs: [
          'Avant d’accepter une offre d’emploi ou un projet de voyage, regardez d’abord qui parle et quel est son intérêt. Trois principes simples guident chaque vérification : protéger sans faciliter un départ caché, vérifier les vrais textes officiels plutôt que les « on-dit », et ne jamais se moquer d’un migrant ou d’une famille.',
        ],
        bullets: [
          'Qui propose l’offre : un passeur qui organise un passage sans papiers, un rabatteur payé pour recruter du monde, une agence ou un proche/ami déjà parti.',
          'Vérifier où se trouve vraiment la personne : regardez l’indicatif téléphonique (+33 France, +39 Italie, +34 Espagne, +30 Grèce, +216 Tunisie, +212 Maroc, +213 Algérie, +218 Libye, +1 Canada), l’heure d’envoi et le décor pendant un appel vidéo.',
          'Vrai conseiller ou simple avis : une vraie agence a un numéro légal qu’on peut vérifier ; un cousin déjà à l’étranger raconte souvent seulement ses bons moments et pas les lois actuelles.',
        ],
        sources: [
          { label: 'OIM — Cadre de prévention des fraudes au recrutement et information des migrants', url: 'https://iris.iom.int/' },
          { label: 'ONUDC — Risques liés aux intermédiaires et rabatteurs non agréés', url: 'https://www.unodc.org/' },
        ],
      },
      {
        heading: '2. Répertoire gratuit des registres d’entreprises, d’immatriculation et d’organismes officiels',
        paragraphs: [
          'Un employeur ou une agence de placement légitime figure obligatoirement dans un registre public national gratuit accessible depuis un simple navigateur de smartphone. S’il n’existe aucune trace légale dans ces bases officielles, il ne faut envoyer ni argent ni copie de passeport :',
        ],
        bullets: [
          'Registre mondial gratuit : OpenCorporates (opencorporates.com) pour rechercher la dénomination exacte d’une société dans plus de 140 pays.',
          'France : Annuaire des Entreprises (annuaire-entreprises.data.gouv.fr) et Infogreffe (infogreffe.fr) via le numéro SIREN/SIRET et le statut actif ou radié.',
          'Italie : Registro Imprese (registroimprese.it) et portail européen e-Justice (e-justice.europa.eu) + vérification TVA intracommunautaire VIES (ec.europa.eu/taxation_customs/vies).',
          'Espagne : Portail VIES européen, registre mercantile (rmc.es) et Bulletin Officiel de l’État (boe.es) pour vérifier les entreprises et conventions collectives.',
          'Grèce : Registre public GEMI (businessportal.gr) et portail officiel Gov.gr (gov.gr) pour les démarches légales et licences.',
          'Canada & Québec : Corporations Canada (ised-isde.gc.ca), Registraire des entreprises du Québec (registreentreprises.gouv.qc.ca) et Collège des consultants en immigration (college-ic.ca — CCIC) obligatoire pour tout conseiller rémunéré.',
          'Émirats arabes unis / Golfe : National Economic Register (ner.economy.gov.ae) et vérification des permis de travail gratuits du ministère (mohre.gov.ae).',
          'Afrique subsaharienne (espace OHADA & CEDEAO) : Registre du Commerce et du Crédit Mobilier (RCCM), greffes des tribunaux de commerce et listes publiques des ministères du Travail.',
        ],
        sources: [
          { label: 'OpenCorporates (Base mondiale gratuite des sociétés)', url: 'https://opencorporates.com/' },
          { label: 'Annuaire officiel des entreprises (France · État français)', url: 'https://annuaire-entreprises.data.gouv.fr/' },
          { label: 'Infogreffe (Registre du commerce · France)', url: 'https://www.infogreffe.fr/' },
          { label: 'Registro Imprese (Registre officiel · Italie)', url: 'https://www.registroimprese.it/' },
          { label: 'Portail européen e-Justice (Registres UE)', url: 'https://e-justice.europa.eu/' },
          { label: 'Vérification TVA UE VIES (Commission européenne)', url: 'https://ec.europa.eu/taxation_customs/vies/' },
          { label: 'Registre mercantile central & BOE (Espagne)', url: 'https://www.boe.es/' },
          { label: 'Registre GEMI & Gov.gr (Grèce)', url: 'https://www.businessportal.gr/' },
          { label: 'Corporations Canada (ISED)', url: 'https://ised-isde.gc.ca/' },
          { label: 'Registraire des entreprises du Québec', url: 'https://www.registreentreprises.gouv.qc.ca/' },
          { label: 'Collège des consultants en immigration du Canada (CCIC)', url: 'https://college-ic.ca/' },
          { label: 'UAE National Economic Register (Golfe)', url: 'https://ner.economy.gov.ae/' },
          { label: 'MOHRE Émirats arabes unis (Permis & contrats)', url: 'https://www.mohre.gov.ae/' },
        ],
      },
      {
        heading: '3. Réalités comparées des principaux couloirs (Europe, Maghreb, Canada, Golfe)',
        paragraphs: [
          'Même lorsque l’entreprise existe, toute promesse migratoire doit être confrontée gratuitement aux lois officielles d’entrée, au salaire minimum net, au coût du logement et aux risques sur la route via quatre familles de sources publiques : portails consulaires officiels (France-Visas, Vistoperitalia, Exteriores España, Gov.gr, IRCC Canada, Portail UE immigration), OIM / Missing Migrants, OIT (droits au travail) et indices de coût de la vie (Numbeo).',
        ],
        bullets: [
          'France, Italie, Espagne, Grèce (Espace Schengen / UE) : un visa touristique ou court séjour (90 jours) NE permet JAMAIS de travailler légalement ni d’obtenir automatiquement un titre salarié sur place. En Italie (secteur agricole / caporalato) et en Espagne ou Grèce (récoltes saisonnières, hôtellerie), les travailleurs sans contrat déclaré subissent de graves abus salariaux et aucun accès au logement régulier sans justificatif.',
          'Tunisie, Maroc, Algérie et Libye (Transit & destination en Afrique du Nord) : la circulation sans passeport ni titre de séjour valide expose à l’exploitation économique, à l’absence totale de recours juridique et, particulièrement sur la route libyenne ou maritime vers l’Italie, l’Espagne ou la Grèce, aux enlèvements, à la détention arbitraire, aux rançons et aux naufrages documentés par l’OIM et le HCR.',
          'Canada : seul le gouvernement fédéral (canada.ca) délivre visas et permis après enrôlement biométrique officiel ; un recruteur ou « avocat » exigeant de l’argent par mobile money ou promettant un visa sans entretien est frauduleux.',
          'Pays du Golfe (Émirats, Arabie saoudite, Qatar) : certains intermédiaires promettent des visas de visite convertibles ou confisquent le passeport à l’arrivée malgré l’interdiction légale — toujours exiger un contrat authentifié et enregistrer ses coordonnées au consulat.',
        ],
        sources: [
          { label: 'Portail officiel UE sur l’immigration légale (27 États membres)', url: 'https://immigration-portal.ec.europa.eu/' },
          { label: 'France-Visas (Portail officiel France)', url: 'https://france-visas.gouv.fr/' },
          { label: 'Vistoperitalia (Ministère italien des Affaires étrangères)', url: 'https://vistoperitalia.esteri.it/' },
          { label: 'Exteriores España (Visas & consulats Espagne)', url: 'https://www.exteriores.gob.es/' },
          { label: 'Gov.gr (Portail officiel Grèce)', url: 'https://www.gov.gr/' },
          { label: 'IRCC Canada (Portail gouvernemental gratuit)', url: 'https://www.canada.ca/fr/services/immigration-citoyennete.html' },
          { label: 'OIM — Projet Missing Migrants (données publiques sur les routes à risque)', url: 'https://missingmigrants.iom.int/fr' },
          { label: 'Numbeo — Comparateur coût de la vie et loyers', url: 'https://www.numbeo.com/cost-of-living/' },
        ],
      },
      {
        heading: '4. Les 4 signaux d’alarme critiques et la Grille de vérification',
        paragraphs: [
          'Utilisez systématiquement l’outil interactif « Grille de vérification d’une proposition migratoire » en bas de ce module avant d’accepter ou de relayer une offre :',
        ],
        bullets: [
          'Signal 1 — « Pas d’entretien ni dépôt officiel, visa envoyé par WhatsApp » : contradiction totale avec la biométrie consulaire obligatoire.',
          'Signal 2 — « Salaire très élevé pour un poste non qualifié » : par exemple 3 000 € nets en Europe pour un travail agricole ou d’entrepôt alors que le salaire légal local et les charges laissent un revenu net bien inférieur face au loyer.',
          'Signal 3 — « Silence total sur le statut légal, le logement ou la retenue de papiers » : refus de préciser quel visa exact sera délivré ou qui finance/déduit le billet et le logement.',
          'Signal 4 — « Pression financière et urgence artificielle » : exigence de virement mobile personnel « avant demain soir pour ne pas perdre la place ».',
        ],
        sources: [
          { label: 'OIT — Directives sur le recrutement équitable et détection des fraudes', url: 'https://www.ilo.org/fr' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Immatriculation officielle d’entreprise',
        definition: 'Numéro légal public attestant qu’une entreprise ou agence existe juridiquement dans son pays (ex. SIREN/SIRET en France, Codice Fiscale / REA en Italie, NIF/CIF en Espagne, GEMI en Grèce, RCCM en Afrique de l’Ouest et centrale).',
        sourceLabel: 'Portail européen e-Justice / OHADA',
        sourceUrl: 'https://e-justice.europa.eu/',
      },
      {
        term: 'Caporalato / Exploitation saisonnière',
        definition: 'Système d’intermédiation illégale dans le travail agricole ou du bâtiment (notamment documenté par l’OIT et en Italie) où un intermédiaire prélève une part du salaire et contrôle les documents ou déplacements.',
        sourceLabel: 'OIT — Rapports sur le travail forcé dans l’agriculture',
        sourceUrl: 'https://www.ilo.org/fr',
      },
      {
        term: 'Conseiller réglementé (CCIC)',
        definition: 'Pour le Canada, seul un avocat membre d’un barreau canadien, un notaire du Québec ou un consultant inscrit au registre public gratuit du CCIC (college-ic.ca) est autorisé à facturer un accompagnement.',
        sourceLabel: 'Gouvernement du Canada (IRCC)',
        sourceUrl: 'https://college-ic.ca/',
      },
      {
        term: 'Salaire brut vs Salaire net et reste à vivre',
        definition: 'Le salaire annoncé (brut) subit des impôts et cotisations ; le reste à vivre correspond au salaire net moins le loyer, l’alimentation, le transport et les éventuels remboursements.',
        sourceLabel: 'Numbeo / Données OIT sur les salaires',
        sourceUrl: 'https://www.ilo.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Contrôler une agence en 3 étapes gratuites sur smartphone',
        context: 'Avant toute prise de contact payante ou envoi de passeport.',
        alertLevel: 'prevention',
        points: [
          '1. Relever la dénomination exacte, le pays, l’indicatif téléphonique et le prétendu numéro d’enregistrement.',
          '2. Chercher l’entreprise sur l’annuaire public officiel du pays cible (Annuaire des Entreprises, Registro Imprese, OpenCorporates, CCIC, UAE NER ou RCCM local).',
          '3. Vérifier sur le portail consulaire gratuit (France-Visas, Vistoperitalia, Exteriores, Gov.gr, IRCC) si le type de visa promis existe réellement.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M17-01',
        title: 'Offre de cueillette en Italie ou en Espagne avec « régularisation rapide »',
        situation:
          'Un rabatteur demande 450 000 FCFA à un candidat pour rejoindre l’Italie (ou l’Espagne) via la Tunisie avec un simple visa de court séjour ou en barque, affirmant : « Là-bas les fermes donnent directement les papiers en 2 semaines et paient 2 400 € par mois. »',
        questions: [
          'Quelles affirmations contredisent les règles officielles italiennes et espagnoles ?',
          'Quels deux outils gratuits permettent de prouver ce mensonge au candidat en 3 minutes ?',
        ],
        analysisElements: [
          'En Italie (Decreto Flussi) comme en Espagne, un visa de travail saisonnier s’obtient avant le départ via un employeur déclaré ; un court séjour ne donne aucun droit au travail ni papier automatique.',
          'En comparant sur Vistoperitalia / Exteriores et l’OIM / Numbeo, les salaires agricoles nets légaux n’atteignent pas 2 400 € après déduction du logement et le passage irrégulier via la Tunisie expose aux réseaux d’exploitation.',
        ],
        recommendedOrientation:
          'Refuser tout départ irrégulier, montrer ensemble le portail officiel Vistoperitalia / Portail UE et orienter vers les offres officielles nationales du pays d’origine.',
      },
      {
        caseCode: 'CAS M17-02',
        title: 'Fausse société canadienne au logo gouvernemental',
        situation:
          'Une « agence de mobilité Québec » utilise un numéro WhatsApp +237 ou +225, une adresse gmail et facture 300 000 FCFA de frais d’inscription sans figurer sur Corporations Canada ni au CCIC.',
        questions: [
          'Que révèle l’indicatif téléphonique et l’absence au CCIC / REQ ?',
          'Quelle règle d’IRCC invalide cette promesse ?',
        ],
        analysisElements: [
          'Incohérence immédiate entre le prétendu siège au Québec et un numéro mobile d’Afrique de l’Ouest/Centrale sur WhatsApp + absence au Registraire des entreprises (REQ) et au registre CCIC.',
        ],
        recommendedOrientation:
          'Ne rien payer, vérifier gratuitement sur college-ic.ca et canada.ca, et conserver les captures si d’autres personnes du quartier sont sollicitées.',
      },
      {
        caseCode: 'CAS M17-03',
        title: 'Témoignage embelli d’un cousin sur TikTok depuis la France ou la Grèce',
        situation:
          'Un proche publie des vidéos devant de belles voitures à Paris ou Athènes et dit : « Viens même sans visa par la route, ici il y a du travail partout pour 2 000 € dès la première semaine. »',
        questions: [
          'Pourquoi faut-il écouter avec respect sans juger la personne, tout en vérifiant les faits ?',
          'Quelle est la vraie situation quand on vit sans papiers en France ou en Grèce ?',
        ],
        analysisElements: [
          'Sans juger le cousin, son récit occulte le coût réel de la vie (loyer, transports), l’impossibilité légale d’obtenir un contrat déclaré sans titre de séjour (CESEDA en France / code grec) et le risque d’exploitation au noir.',
        ],
        recommendedOrientation:
          'Compléter la Grille de vérification (Module 17) sur les portails France-Visas / Gov.gr et échanger posément en famille.',
      },
      {
        caseCode: 'CAS M17-04',
        title: 'Contrat d’hôtellerie à Dubaï avec « visa touriste puis transfert »',
        situation:
          'Un recruteur propose un poste de serveur aux Émirats avec départ sur visa touristique de 30 jours, passeport confié à l’arrivée et frais de billet retenus pendant 6 mois.',
        questions: [
          'Quels indicateurs du UAE NER / MOHRE et de l’OIT apparaissent ici ?',
        ],
        analysisElements: [
          'Travailler sous visa touristique aux EAU est illégal ; confisquer un passeport et retenir 6 mois de salaire pour rembourser le billet constitue des indicateurs graves de travail forcé (OIT).',
        ],
        recommendedOrientation:
          'Exiger l’immatriculation UAE NER de l’employeur et un contrat officiel MOHRE avant tout départ, sinon renoncer à l’offre.',
      },
    ]),
    illustrationKey: 'mod_17',
    illustrationCaption: 'Vérifier gratuitement les registres légaux d’entreprises et les réalités consulaires avant tout engagement.',
    keyTakeaways: [
      'Toute promesse sérieuse doit survivre à 3 contrôles gratuits : registre officiel de l’entreprise, portail consulaire public et calcul réaliste salaire net moins coût de la vie.',
      'Ne confiez jamais d’argent à un intermédiaire non immatriculé et gardez toujours la maîtrise de votre passeport.',
    ],
    resourceLabels: ['Répertoire gratuit des registres d’entreprises et portails consulaires'],
    audioScript:
      'Module 17 : Vérification des informations sur les pays de destination et des promesses migratoires. Ce module vous donne des réflexes 100 pour cent gratuits pour vérifier par vous-même toute proposition venue d’un passeur, d’un rabatteur, d’une agence ou d’un proche déjà à l’étranger. Commencez par vérifier qui vous parle : un vrai conseiller doit avoir une immatriculation publique. Contrôlez l’indicatif téléphonique : +33 pour la France, +39 pour l’Italie, +34 pour l’Espagne, +30 pour la Grèce, +216 pour la Tunisie, +212 pour le Maroc ou +1 pour le Canada. Ensuite, vérifiez gratuitement l’entreprise sur OpenCorporates, l’Annuaire des Entreprises en France, Registro Imprese en Italie, VIES et e-Justice en Europe, Gov.gr en Grèce, le CCIC et Corporations Canada, UAE NER dans le Golfe ou le RCCM en Afrique subsaharienne. Sur le plan juridique, retenez un chiffre clé : dans 100 pour cent des pays cités, un visa touristique de 90 jours ne permet pas de travailler légalement ni de régulariser facilement sur place. Restez vigilant face à 4 signaux d’alarme : zéro entretien officiel, salaire irréaliste de 3 000 euros sans diplôme, silence sur le statut légal, et urgence de paiement sous 24 ou 48 heures. Utilisez la grille interactive ci-dessous avant toute décision.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'mod_18',
    dayNumber: 5,
    moduleNumber: 18,
    title: 'Enquête documentaire et vérification des réalités du pays de destination',
    axisName: 'Axe 3 · Enquête citoyenne et décryptage factuel',
    estimatedMinutes: 90,
    objectives: [
      'Réaliser une enquête documentaire structurée sur n’importe quel pays cible ou de transit en couvrant les 5 domaines obligatoires (A à E).',
      'Décrypter méthodiquement les 8 affirmations types d’intermédiaires en suivant le protocole en 7 étapes.',
      'Maîtriser les 7 familles de portails officiels et gratuits et produire la fiche « Analyse d’un pays de destination » avec avertissement éthique.',
      'Résoudre 5 études de cas pratiques réalistes couvrant Europe, Afrique du Nord, Canada et Golfe.',
    ],
    introduction:
      'Savoir qu’une rumeur circule ne suffit pas : il faut pouvoir la confronter document par document aux textes publics du pays visé. Ce dix-huitième module propose une méthode d’enquête citoyenne accessible sur tout téléphone : cinq domaines de contrôle obligatoire, le décryptage en 7 étapes des huit affirmations les plus fréquentes des intermédiaires, et une fiche de synthèse téléchargeable en PDF et Word.',
    detailedContentJson: j<TrainingSectionBlock[]>([
      {
        heading: '1. Les 5 domaines de vérification obligatoire (A à E)',
        paragraphs: [
          'Toute personne envisageant un départ depuis l’Afrique subsaharienne vers un pays cible (France, Italie, Espagne, Grèce, Canada, Golfe) ou traversant un pays de transit (Tunisie, Maroc, Algérie, Libye) doit renseigner cinq domaines factuels :',
        ],
        bullets: [
          'Domaine A — Entrée et séjour régulier : visas existants, autorité émettrice officielle (ambassade/consulat uniquement), biométrie obligatoire, durée et conditions de renouvellement.',
          'Domaine B — Travail, contrat et rémunération : besoin d’un contrat préalable et d’une autorisation de travail, salaire minimum net légal, durée maximale hebdomadaire et interdiction stricte des frais de recrutement à charge du travailleur (OIT).',
          'Domaine C — Vie quotidienne, logement et santé : loyer moyen réel d’une chambre ou studio, coût du transport et de l’alimentation, conditions pour louer un logement (garant/titre de séjour), accès réel aux soins d’urgence.',
          'Domaine D — Risques juridiques, sécuritaires et routes de transit : conséquences du séjour sans titre ou du travail non déclaré (amendes, rétention, expulsion, exploitation agricole/domestique) et risques graves dans les zones de transit en Libye, Tunisie, Algérie ou Maroc.',
          'Domaine E — Voies de protection, recours et contacts utiles : ambassade ou consulat de son pays d’origine, bureaux OIM et HCR, syndicats et ONG d’aide juridique gratuite, numéros d’urgence gratuits locaux (112 en Union européenne, 911 au Canada).',
        ],
        sources: [
          { label: 'Portail UE de l’immigration légale (Fiches par pays : France, Italie, Espagne, Grèce)', url: 'https://immigration-portal.ec.europa.eu/' },
          { label: 'OIM — Protection des migrants et centres d’assistance', url: 'https://www.iom.int/fr' },
        ],
      },
      {
        heading: '2. Décryptage des 8 affirmations types d’intermédiaires (Méthode en 7 étapes)',
        paragraphs: [
          'Pour chaque phrase entendue, l’enquête citoyenne en 7 étapes répond systématiquement à : (1) Règle officielle générale, (2) Ce que dit l’affirmation, (3) Vérification factuelle, (4) Écart réel, (5) Risques concrets, (6) Où vérifier gratuitement, (7) Verdict de vigilance. Retrouvez le décryptage complet interactif des 8 affirmations les plus courantes dans l’outil ci-dessous :',
        ],
        bullets: [
          'Affirmation 1 : « Pars avec un visa touriste et transforme-le facilement en permis de travail sur place. » (Faux dans la quasi-totalité des États : France, Italie, Espagne, Grèce, Canada, EAU).',
          'Affirmation 2 : « Rentre sans visa par la route ou la mer, au bout de 6 mois tu obtiens tes papiers. » (Faux : aucune régularisation automatique n’existe en 6 mois ; risques majeurs d’expulsion, rétention et exploitation).',
          'Affirmation 3 : « Billet et logement sont avancés, tu rembourses doucement sur ton salaire. » (Indicateur OIT majeur de servitude pour dette et retenue abusive de paie).',
          'Affirmation 4 : « Ton employeur garde ton passeport au coffre pour ta sécurité. » (Illégal : rétention de document d’identité prohibée par le droit international du travail).',
          'Affirmation 5 : « Dis simplement que tu fuis ton pays pour avoir l’asile garanti en une semaine. » (Faux : l’asile relève d’une procédure stricte selon la Convention de 1951 ; les demandes infondées sont rejetées).',
          'Affirmation 6 : « Sans diplôme ni langue locale, tu gagneras 3 000 € nets dès le premier mois. » (Irréaliste : contraste avec les salaires minima nets officiels et le coût du loyer).',
          'Affirmation 7 : « Mon contact à l’ambassade ou un avocat WhatsApp règle le visa sans rendez-vous. » (Arnaque caractérisée : la biométrie personnelle au guichet officiel ne s’achète pas).',
          'Affirmation 8 : « La traversée depuis la Tunisie, la Libye, l’Algérie ou le Maroc vers l’Italie, l’Espagne ou la Grèce est aujourd’hui 100 % sûre en bateau organisé. » (Mensonge mortel : risques graves de naufrage, détention, torture et extorsion documentés par l’OIM et le HCR).',
        ],
        sources: [
          { label: 'HCR / Convention de Genève 1951 — Critères réels de la demande d’asile', url: 'https://www.unhcr.org/fr' },
          { label: 'OIM — Missing Migrants & prévention des passages clandestins', url: 'https://missingmigrants.iom.int/fr' },
        ],
      },
      {
        heading: '3. Les 7 familles de portails officiels et gratuits standardisés',
        paragraphs: [
          'Chaque enquête documentaire du Module 18 s’appuie sur sept catégories de sources publiques gratuites sans abonnement ni compte payant :',
        ],
        bullets: [
          '1. Portails consulaires officiels du pays visé (France-Visas, Vistoperitalia, Exteriores España, Gov.gr, IRCC Canada, MOHRE EAU).',
          '2. Portail européen de l’immigration (immigration-portal.ec.europa.eu) pour comparer les voies légales en Europe.',
          '3. Registres publics d’entreprises et de conseillers (Annuaire des Entreprises, Registro Imprese, e-Justice, OpenCorporates, CCIC, RCCM).',
          '4. Rapports OIM / Missing Migrants et HCR sur la sécurité des trajets et l’accueil dans les pays de transit (Tunisie, Maroc, Algérie, Libye).',
          '5. Conventions et normes OIT sur les contrats de travail, salaires minima et interdiction du travail forcé.',
          '6. Bases publiques comparatives du coût de la vie et du logement (Numbeo, offices statistiques nationaux INSEE / ISTAT / INE / StatCan).',
          '7. Annuaires officiels des ambassades et consulats de votre pays d’origine à l’étranger et numéros d’urgence (112 UE, 911 Amérique du Nord).',
        ],
        sources: [
          { label: 'Eurostat / INSEE / ISTAT / INE — Statistiques publiques européennes', url: 'https://ec.europa.eu/eurostat' },
          { label: 'OIT — Normes internationales du travail et droits des travailleurs migrants', url: 'https://www.ilo.org/fr' },
          { label: 'Numbeo — Coût de la vie & loyers par ville', url: 'https://www.numbeo.com/cost-of-living/' },
          { label: 'Campus France (Procédure officielle études en France)', url: 'https://www.campusfrance.org/fr' },
          { label: 'Portail UE immigration légale', url: 'https://immigration-portal.ec.europa.eu/' },
        ],
      },
    ]),
    definitionsJson: j<TrainingDefinitionItem[]>([
      {
        term: 'Enquête documentaire citoyenne',
        definition: 'Collecte méthodique d’informations publiques vérifiées (lois officielles, tarifs consulaires, registres d’entreprises, données humanitaires) permettant d’éclairer une décision de mobilité sans se substituer aux autorités juridiques.',
        sourceLabel: 'Guide pédagogique MIGRATION VIGILANCE',
        sourceUrl: 'https://www.iom.int/fr',
      },
      {
        term: 'Pays de transit à risque',
        definition: 'Pays situés sur les couloirs irréguliers (notamment Libye, Tunisie, Algérie, Maroc) où l’absence de statut légal expose les personnes en mobilité aux arrestations, violences, rançons ou naufrages.',
        sourceLabel: 'OIM / HCR — Suivi des corridors méditerranéens et sahariens',
        sourceUrl: 'https://missingmigrants.iom.int/fr',
      },
      {
        term: 'Avertissement important (règle d’honnêteté)',
        definition: 'Chaque fiche faite pendant cette formation sert uniquement à s’informer et à éviter les pièges : elle ne remplace jamais la réponse officielle d’un avocat, d’un consulat ou d’une ambassade.',
        sourceLabel: 'Règles de prudence MIGRATION VIGILANCE',
        sourceUrl: 'https://www.unhcr.org/fr',
      },
    ]),
    practicalExamplesJson: j<TrainingPracticalExample[]>([
      {
        title: 'Comparer salaire promis vs réalité en 2 minutes (Exemple Europe du Sud & France)',
        context: 'Vérification économique Domaine B & Domaine C.',
        alertLevel: 'prevention',
        points: [
          'Un salaire brut annoncé de 1 500 € laisse environ 1 200 € nets selon le pays ; or une chambre ou studio coûte souvent 450 € à 750 € en ville.',
          'Ajouter transports, alimentation et impôts montre qu’épargner « 1 500 € par mois » dès l’arrivée pour un emploi non qualifié est mathématiquement impossible.',
          'Utiliser la fiche « Analyse d’un pays de destination » ci-dessous pour consigner chaque constat avec sa source officielle.',
        ],
      },
    ]),
    caseStudiesJson: j<TrainingCaseStudy[]>([
      {
        caseCode: 'CAS M18-01',
        title: 'Cas 1 — Recrutement agricole ou chantier en Italie / Grèce sous promesse de titre rapide',
        situation:
          'On propose à un jeune de partir en Italie ou en Grèce sans contrat écrit préalable avec l’argument : « Une fois sur les champs de tomates ou d’oliviers, le patron fait le séjour en un mois. »',
        questions: [
          'Que disent les domaines A (Entrée) et B (Travail) pour l’Italie et la Grèce ?',
          'Quel risque décrit le domaine D en cas de travail non déclaré ?',
        ],
        analysisElements: [
          'Correction attendue : sans quota légal préalable (Nulla Osta en Italie / invitation approuvée en Grèce), l’employeur ne peut pas obtenir un titre salarié en 1 mois ; le travailleur sans papier est exposé à l’exploitation salariale, aux horaires extrêmes sans protection médicale et au contrôle policier.',
        ],
        recommendedOrientation:
          'Compléter les 5 domaines sur immigration-portal.ec.europa.eu et vistoperitalia.esteri.it, puis renoncer à tout départ sans visa de travail écrit avant le voyage.',
      },
      {
        caseCode: 'CAS M18-02',
        title: 'Cas 2 — Promesse d’études et job à 2 500 €/mois en France ou en Espagne',
        situation:
          'Un intermédiaire facture 900 000 FCFA pour une prétendue inscription en école privée en France ou en Espagne, assurant que l’étudiant travaillera à temps plein dès le premier jour pour tout payer.',
        questions: [
          'Quelle est la limite légale du travail étudiant en France / Espagne (Domaine B) ?',
          'Comment vérifier l’école et le visa étudiant officiellement (Domaine A) ?',
        ],
        analysisElements: [
          'Correction attendue : en France, la démarche passe obligatoirement par Études en France / Campus France et France-Visas ; le travail étudiant est plafonné à temps partiel (environ 60 % d’un temps plein / 964h par an) et ne finance jamais à lui seul frais de scolarité privés et loyer.',
        ],
        recommendedOrientation:
          'Vérifier l’établissement gratuitement via Campus France / SEPIE Espagne et annuaire-entreprises.data.gouv.fr avant tout versement.',
      },
      {
        caseCode: 'CAS M18-03',
        title: 'Cas 3 — Transit présenté comme « sans risque » par l’Algérie, la Tunisie, le Maroc ou la Libye',
        situation:
          'Un réseau assure à une famille qu’une étape de 10 jours en Tunisie, Algérie, Maroc ou Libye permet d’obtenir du travail bien payé puis un passage sûr vers l’Espagne ou l’Italie.',
        questions: [
          'Quelles données factuelles (Domaine D & E) contredisent ce discours ?',
        ],
        analysisElements: [
          'Correction attendue : les rapports OIM et HCR documentent des risques vitaux élevés sur ces routes (détention, extorsion financière contre les familles au village, violences, naufrages). Aucune voie légale européenne ne s’achète dans les ports nord-africains.',
        ],
        recommendedOrientation:
          'Partager les rapports publics OIM Missing Migrants avec la famille et orienter vers des projets professionnels locaux ou des bourses publiques vérifiées.',
      },
      {
        caseCode: 'CAS M18-04',
        title: 'Cas 4 — Promesse d’emploi hôtelier au Canada avec frais avancés à rembourser',
        situation:
          'Un recruteur promet un permis fermé au Canada à condition de payer 250 000 FCFA de « frais médicaux anticipés » à un agent local et de rembourser le reste une fois arrivé.',
        questions: [
          'Quels éléments des Domaines A et B révèlent une fraude et un risque de servitude pour dette ?',
        ],
        analysisElements: [
          'Correction attendue : au Canada, l’employeur doit obtenir une EIMT officielle et les frais gouvernementaux d’IRCC se paient en ligne sur canada.ca avec un reçu officiel — jamais par mobile money à un particulier.',
        ],
        recommendedOrientation:
          'Consulter IRCC (canada.ca) et vérifier si la personne figure sur le registre gratuit du CCIC (college-ic.ca).',
      },
      {
        caseCode: 'CAS M18-05',
        title: 'Cas 5 — Emploi d’aide-ménagère dans un pays du Golfe avec garde du passeport',
        situation:
          'Une jeune femme reçoit une offre de travail domestique déclarant que son employeur gardera son passeport pendant deux ans et déduira trois mois de salaire pour le billet d’avion.',
        questions: [
          'Quelles protections et alertes apparaissent aux Domaines B, D et E ?',
        ],
        analysisElements: [
          'Correction attendue : double violation des normes OIT (rétention de papiers d’identité + servitude pour dette / retenue sur salaire). La personne perd toute autonomie de déplacement et de recours.',
        ],
        recommendedOrientation:
          'Refuser toute clause de rétention de passeport ou de retenue salariale ; exiger l’enregistrement consulaire et la vérification sur UAE NER / MOHRE.',
      },
    ]),
    illustrationKey: 'mod_18',
    illustrationCaption: 'Conduire une enquête documentaire structurée en 5 domaines (A à E) sur les réalités du pays de destination.',
    keyTakeaways: [
      'Croiser systématiquement les 5 domaines (Entrée, Travail, Vie quotidienne, Risques, Protection) avec des sources officielles gratuites.',
      'Décrypter les 8 affirmations types des intermédiaires protège toute la communauté contre les promesses irréalistes et les routes mortelles.',
    ],
    resourceLabels: ['Guide d’enquête documentaire sur les pays de destination et pays de transit'],
    audioScript:
      'Module 18 : Enquête documentaire et vérification des réalités du pays de destination. Dans ce dernier module pratique, vous apprenez à mener une enquête citoyenne complète sur n’importe quel pays de destination ou de transit avant tout projet de départ. Retenez une méthode en 5 domaines de vérification obligatoire : A pour les règles réelles d’entrée et de visa, B pour le contrat de travail et le salaire minimum net, C pour le coût du loyer et la vie quotidienne, D pour les risques juridiques ou sécuritaires notamment en Libye, Tunisie, Algérie ou Maroc, et E pour les voies de protection comme l’OIM, le HCR, le 112 en Europe ou votre consulat. Nous passons aussi au crible les 8 affirmations les plus fréquentes des intermédiaires en 7 étapes précises, depuis le faux changement de visa touriste en permis de travail jusqu’aux fausses promesses d’asile garanti en une semaine ou de traversée sans danger vers l’Italie, la Grèce ou l’Espagne. Tous les contrôles reposent sur 7 portails gratuits accessibles sur téléphone. Complétez la fiche d’enquête pays ci-dessous et téléchargez-la en PDF ou en Word pour accompagner votre communauté en toute sécurité.',
    published: true,
    createdBy: 'system_seed',
  },
];

export const DEFAULT_TRAINING_RESOURCES: TrainingResourceRecord[] = [
  {
    id: 'res_01',
    title: 'Manuel complet de formation communautaire (18 modules)',
    category: 'manuel_formation',
    dayNumber: 0,
    fileFormat: 'PDF',
    summary: 'Synthèse structurée des 18 modules avec petites explications, repères sourcés et guide d’animation.',
    contentBody:
      'SOUS-TITRE: Guide de référence des formateurs, relais et apprenants (Programme Migration Vigilance)\n' +
      'EN BREF: Ce manuel accompagne pas à pas les migrants de retour, jeunes, femmes et leaders communautaires dans la prévention des fraudes migratoires, de l’exploitation et du travail forcé. Il réunit les chiffres clés (OIM 2024 : 304 millions de migrants ; OIT : 28 millions en travail forcé) et les méthodes de vérification simples sur téléphone.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Comprendre les réalités migratoires (Séquence 1) : distinguer migration régulière, migration irrégulière, statut de réfugié (Convention de Genève 1951) et traite des personnes (Protocoles de Palerme).\n' +
      'Étape 2 — Repérer les signaux d’alerte (Séquence 2) : analyser les promesses salariales irréalistes, les paiements urgents par transfert mobile et les faux documents.\n' +
      'Étape 3 — Vérifier par soi-même sur smartphone (Séquence 3) : utiliser Google Recherche, Google Lens, Google Maps, les registres d’entreprises et l’IA anonymisée.\n' +
      'Étape 4 — Protéger et orienter sans enquêter (Séquence 4) : appliquer le principe « ne pas nuire » et orienter vers les structures compétentes (1308, 116, OIM, HCR).\n' +
      'Étape 5 — Vérifier les pays de destination et agir en communauté (Séquence 5) : contrôler promesses, salaires réels, registres officiels et bâtir le plan d’action local.\n' +
      'JE RETIENS:\n' +
      '- Toujours croiser au moins deux sources officielles avant de valider une offre ou un voyage.\n' +
      '- Ne jamais verser d’argent à un particulier ni remettre son passeport original.\n' +
      '- Les relais informent et orientent en toute confidentialité : ils ne remplacent ni la police ni les consulats.\n' +
      'SOURCES: OIM (iom.int/fr), OIT (ilo.org/fr), HCR (unhcr.org/fr), ONUDC (unodc.org), France-Visas & Portage UE.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_02',
    title: 'Guide pratique des indicateurs d’exploitation moderne (OIT)',
    category: 'guide_indicateurs_exploitation',
    dayNumber: 2,
    fileFormat: 'PDF',
    summary: 'Reconnaître clairement les 11 indicateurs du travail forcé dans les offres, les dettes et les conditions de travail.',
    contentBody:
      'SOUS-TITRE: Grille pratique d’identification basée sur les normes officielles de l’OIT\n' +
      'EN BREF: L’exploitation moderne et le travail forcé commencent souvent par une offre présentée comme généreuse (billet avancé, logement gratuit). Ce guide permet de détecter rapidement si une proposition bascule vers l’emprise et la servitude pour dette.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Examiner les frais et dettes annoncés : repérer toute avance de billet ou de visa remboursable sur les futurs salaires (indicateur de servitude pour dette).\n' +
      'Étape 2 — Vérifier le sort des documents d’identité : refuser immédiatement si l’employeur prévoit de « garder le passeport au coffre par sécurité ».\n' +
      'Étape 3 — Contrôler la liberté de circulation : s’assurer qu’il n’existe ni isolement imposé, ni confiscation du téléphone, ni surveillance excessive.\n' +
      'Étape 4 — Comparer les conditions réelles promises : vérifier la clarté du salaire, des horaires, des congés et la présence d’un contrat écrit légal.\n' +
      'Étape 5 — Réagir et orienter : en présence de deux signaux ou plus, stopper toute démarche et orienter vers le dispositif anti-traite ou l’OIM.\n' +
      'JE RETIENS:\n' +
      '- Aucun employeur légal n’a le droit de retenir votre passeport ou votre pièce d’identité originale.\n' +
      '- Un recrutement équitable (normes OIT / IRIS) interdit de faire payer des frais de recrutement au travailleur.\n' +
      '- La combinaison dette de voyage + rétention de passeport + menaces caractérise le travail forcé.\n' +
      'SOURCES: Organisation internationale du Travail (ilo.org/fr) — Les 11 indicateurs du travail forcé ; OIM IRIS (iris.iom.int).',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_03',
    title: 'Guide de prévention des arnaques migratoires',
    category: 'guide_prevention_arnaques',
    dayNumber: 1,
    fileFormat: 'PDF',
    summary: 'Déjouer les faux visas, fausses bourses d’études, faux avocats sur WhatsApp et escroqueries à la récupération.',
    contentBody:
      'SOUS-TITRE: Réflexes de défense face aux faux intermédiaires et aux rumeurs virales\n' +
      'EN BREF: Les fraudeurs exploitent l’urgence (« dernière place vendredi ») et l’espoir de régularisation rapide. Ce guide démonte les pièges les plus courants et décrit comment vérifier chaque promesse en moins de cinq minutes.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Identifier le canal utilisé : un vrai consulat ou ministère n’accorde jamais de visa via WhatsApp, Facebook ou un e-mail @gmail.com.\n' +
      'Étape 2 — Rejeter la transformation de visa touriste : un visa touristique ou court séjour interdit de travailler légalement et ne se transforme pas sur place.\n' +
      'Étape 3 — Vérifier le mode de paiement exigé : refuser tout envoi Mobile Money (Wave, Orange, MTN) ou transfert vers un particulier.\n' +
      'Étape 4 — Contrôler les fausses « aides à la récupération » : ne jamais payer de prétendus « frais d’avocat ou de déblocage » pour récupérer l’argent d’une première arnaque.\n' +
      'Étape 5 — Confirmer sur le portail officiel : consulter le site gouvernemental officiel (.gouv.fr, .gc.ca, vistoperitalia.esteri.it, etc.).\n' +
      'JE RETIENS:\n' +
      '- La biométrie personnelle au consulat ou au centre officiel mandaté est toujours obligatoire.\n' +
      '- La pression d’urgence (« payez sous 24h ou la place est perdue ») est un signal quasi certain de fraude.\n' +
      '- Vérifier prend 5 minutes ; se faire piéger détruit des années d’épargne familiale.\n' +
      'SOURCES: France-Visas (france-visas.gouv.fr), Vistoperitalia (vistoperitalia.esteri.it), IRCC Canada (canada.ca), OIM (iom.int/fr).',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_04',
    title: 'Fiche de vérification des offres d’emploi à l’étranger',
    category: 'fiche_verif_offres',
    dayNumber: 3,
    fileFormat: 'DOCX',
    summary: 'Parcours en 6 contrôles simples sur smartphone avant d’accepter un poste ou d’envoyer vos papiers.',
    contentBody:
      'SOUS-TITRE: Méthode pratique en 6 étapes avant de répondre à une annonce\n' +
      'EN BREF: Une offre authentique mentionne un employeur vérifiable, un poste précis, un entretien structuré et respecte le salaire réel du pays. Suivez ces 6 étapes simples avant de transmettre copie de passeport ou argent.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Tester le nom de l’entreprise sur Google Recherche : taper « "Nom exact" arnaque » ou « officiel ».\n' +
      'Étape 2 — Localiser l’adresse sur Google Maps : vérifier que les locaux existent physiquement à l’adresse écrite.\n' +
      'Étape 3 — Inspecter l’adresse e-mail et l’indicatif téléphonique : un recruteur basé à Rome (+39) ou Paris (+33) n’écrit pas depuis @gmail.com ni avec un indicatif incohérent.\n' +
      'Étape 4 — Contrôler les photos avec Google Lens : vérifier si l’image du chantier ou de l’usine provient d’un ancien site volé.\n' +
      'Étape 5 — Comparer le salaire promis au salaire réel : contrôler sur Eurostat ou Numbeo le vrai niveau de vie et loyer.\n' +
      'Étape 6 — Vérifier le visa requis sur le portail consulaire : aucun emploi légal sans procédure consulaire régulière.\n' +
      'JE RETIENS:\n' +
      '- Pas d’entretien sérieux + salaire deux fois supérieur au marché = danger élevé.\n' +
      '- Si une seule vérification majeure échoue, suspendez immédiatement vos démarches.\n' +
      '- Gardez toujours une capture d’écran de l’annonce et des échanges.\n' +
      'SOURCES: Google Recherche & Lens, Annuaire des Entreprises (annuaire-entreprises.data.gouv.fr), Eurostat, Numbeo.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_05',
    title: 'Fiche de vérification des agences et intermédiaires',
    category: 'fiche_verif_agences',
    dayNumber: 3,
    fileFormat: 'PDF',
    summary: 'Contrôler en quelques clics si une agence de placement, cabinet ou conseiller est légalement enregistré.',
    contentBody:
      'SOUS-TITRE: Comment contrôler l’existence juridique et l’agrément d’un cabinet ou recruteur\n' +
      'EN BREF: N’importe qui peut imprimer une belle enseigne ou créer une page sociale. Cette fiche explique comment vérifier l’immatriculation officielle d’une société avant de lui faire confiance.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Exiger les coordonnées légales exactes : raison sociale complète, numéro d’immatriculation (RCCM, SIREN, P.IVA, NEQ) et adresse physique.\n' +
      'Étape 2 — Consulter le registre public du pays concerné : Annuaire des Entreprises / Infogreffe (France), Registro Imprese (Italie), OpenCorporates (Monde), UAE NER (Émirats), CCIC (consultants Canada).\n' +
      'Étape 3 — Vérifier la date de création et les dirigeants : se méfier d’une société créée quelques jours avant l’offre ou sans activité concordante.\n' +
      'Étape 4 — Exiger la transparence financière : tout paiement officiel passe par un compte bancaire institutionnel avec facture fiscale claire, jamais sur un téléphone personnel.\n' +
      'JE RETIENS:\n' +
      '- Une agence introuvable dans les registres publics du pays cité ne doit recevoir aucun document ni argent.\n' +
      '- Pour le Canada, seul un consultant inscrit au CCIC (college-ic.ca) ou un avocat autorisé peut vous représenter contre rémunération.\n' +
      '- La détention d’un site web joli (même avec cadenas HTTPS) ne remplace jamais une immatriculation officielle.\n' +
      'SOURCES: OpenCorporates (opencorporates.com), Annuaire des Entreprises (data.gouv.fr), CCIC (college-ic.ca), Portail UE e-Justice.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_06',
    title: 'Fiche d’analyse de documents simples (Modules 7 & 10)',
    category: 'fiche_analyse_documentaire',
    dayNumber: 2,
    fileFormat: 'PDF',
    summary: 'Repérer à l’œil nu et via le décodeur QR les défauts courants d’une fausse lettre, promesse d’embauche ou attestation.',
    contentBody:
      'SOUS-TITRE: Méthode d’examen visuel et technique d’un contrat ou d’une lettre d’invitation\n' +
      'EN BREF: Les faux contrats circulant en ligne comportent presque toujours des incohérences visibles (devise erronée, logo pixélisé, faute sur le nom du ministère, faux QR code). Apprenez à les repérer méthodiquement.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Contrôler la forme visuelle : vérifier la netteté du logo, la qualité de la signature, les tampons collés numériquement et les fautes d’orthographe.\n' +
      'Étape 2 — Vérifier la cohérence géographique et monétaire : par exemple, un contrat au Canada payé en euros (€) au lieu du dollar canadien ($) révèle immédiatement une copie falsifiée.\n' +
      'Étape 3 — Lire les coordonnées en pied de page : adresse physique précise, domaine web officiel et e-mail professionnel concordance.\n' +
      'Étape 4 — Scanner le QR code avec l’outil intégré du cours : vérifier si le QR renvoie vers un domaine officiel ou vers un faux site (.xyz, -visa.com).\n' +
      'Étape 5 — Anonymiser avant toute lecture IA : masquer nom, numéro de passeport et téléphone avant d’utiliser Gemini ou ChatGPT pour résumer.\n' +
      'JE RETIENS:\n' +
      '- Un beau cachet rouge ou un QR code ne prouve jamais qu’un document est authentique.\n' +
      '- Ne diffusez pas les copies de vos pièces personnelles sur les réseaux ni sans masquage dans une IA.\n' +
      '- Croisez toujours le document avec l’organisme émetteur officiel.\n' +
      'SOURCES: Modules 7, 9 et 10 Migration Vigilance ; Décodeur QR du Laboratoire pratique.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_07',
    title: 'Répertoire des structures de protection et d’orientation (Afrique subsaharienne)',
    category: 'repertoire_protection',
    dayNumber: 4,
    fileFormat: 'DOCX',
    summary: 'Annuaire pratique adaptable dans chaque pays d’Afrique subsaharienne pour orienter en sécurité sans enquêter soi-même.',
    contentBody:
      'SOUS-TITRE: Procédure d’écoute bienveillante et carnet de numéros d’urgence (Modèle adaptable par pays)\n' +
      'EN BREF: Face à une personne de retour ou victime potentielle d’abus ou de menace, le rôle du relais communautaire est d’écouter sans juger, préserver le secret et orienter rapidement vers les services habilités.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Mettre en sécurité et écouter au calme : accueillir la personne dans un endroit discret, sans téléphone qui filme ni témoins indiscrets.\n' +
      'Étape 2 — Recueillir uniquement les besoins immédiats : soins médicaux, mise à l’abri, aide alimentaire, appui juridique ou psychologique — jamais d’interrogatoire policier.\n' +
      'Étape 3 — Contacter les dispositifs d’urgence adaptés (ex. Côte d’Ivoire, à adapter localement) :\n' +
      '  • Lutte contre la traite des personnes : 1308 (CNLTP) ou ligne nationale anti-traite.\n' +
      '  • Protection de l’enfance (< 18 ans) : 116 (Allô Enfance) ou brigade des mineurs.\n' +
      '  • Police / Gendarmerie : 110 / 111 / 170 (ou 17 / 117 selon le pays) ; SAMU : 185 (ou 15).\n' +
      '  • Emploi jeunes & réintégration : 1399 (AEJ / ANPE / FNE), Bureaux OIM, HCR, Croix-Rouge et Centres sociaux.\n' +
      'Étape 4 — Assurer le consentement éclairé : expliquer à la personne où elle est orientée avant tout transfert de ses coordonnées.\n' +
      'JE RETIENS:\n' +
      '- Principe « Ne pas nuire » : aucune photo ni publication sur les réseaux sociaux ne doit exposer une victime.\n' +
      '- Les relais communautaires n’enquêtent pas et ne négocient jamais avec des passeurs ou auteurs d’abus.\n' +
      '- Adaptez toujours l’annuaire aux numéros d’urgence officiels de votre pays et région.\n' +
      'SOURCES: OIM Protection & Assistance (iom.int/fr), HCR (unhcr.org/fr), Dispositifs nationaux de protection.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_08',
    title: 'Kit de supports de sensibilisation communautaire',
    category: 'support_sensibilisation',
    dayNumber: 5,
    fileFormat: 'PDF',
    summary: 'Conducteur de causerie de quartier, messages radio clairs et capsules WhatsApp prêtes à diffuser.',
    contentBody:
      'SOUS-TITRE: Messages clés vérifiés pour réunions de quartier, radios locales et groupes familiaux\n' +
      'EN BREF: Informer tôt autour de soi évite le surendettement familial et les départs dangereux. Ce kit propose un format court d’animation en français simple et des phrases clés faciles à mémoriser.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Commencer par les faits réels : rappeler que la majorité des Africains qui bougent restent dans les pays voisins, et qu’un voyage régulier passe toujours par un dossier officiel.\n' +
      'Étape 2 — Partager les 4 messages essentiels prêts à lire :\n' +
      '  1) « Un vrai visa de travail ne s’achète jamais dans la rue ni par transfert mobile : vérifiez toujours auprès de l’ambassade. »\n' +
      '  2) « Personne n’a le droit de garder votre passeport original ni de vous endetter pour un billet (OIT). »\n' +
      '  3) « Avant de payer pour une offre vue en ligne, prenez 5 minutes pour la vérifier sur Google Recherche, Lens, Maps et les registres publics. »\n' +
      '  4) « En cas de détresse au retour, écoutez avec respect et orientez vers les structures de protection. »\n' +
      'Étape 3 — Faire une démonstration pratique en direct sur un téléphone lors de la causerie.\n' +
      'Étape 4 — Distribuer les contacts de vérification et d’orientation locale.\n' +
      'JE RETIENS:\n' +
      '- Parler vrai sans juger ni faire peur encourage les jeunes et familles à vérifier avant d’agir.\n' +
      '- Un exemple concret analysé ensemble marque beaucoup plus qu’un long discours théorique.\n' +
      'SOURCES: Programme Migration Vigilance — Modules 12, 15 et 16.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_09',
    title: 'Répertoire officiel des registres d’entreprises et portails consulaires (Module 17)',
    category: 'fiche_verif_agences',
    dayNumber: 5,
    fileFormat: 'PDF',
    summary: 'Liens officiels pour vérifier entreprises, conseillers et visas (France, Italie, Espagne, Grèce, Canada, Golfe, Afrique).',
    contentBody:
      'SOUS-TITRE: Annuaire complet des registres d’immatriculation et portails gouvernementaux\n' +
      'EN BREF: Plutôt que de croire un démarcheur sur parole, consultez directement les registres légaux publics des pays d’accueil et de transit pour savoir si une entreprise, un conseiller ou une procédure existe réellement.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Recherche mondiale d’entreprise : OpenCorporates (opencorporates.com).\n' +
      'Étape 2 — Vérification en Europe :\n' +
      '  • France : Annuaire des Entreprises (annuaire-entreprises.data.gouv.fr), Infogreffe (infogreffe.fr), France-Visas (france-visas.gouv.fr).\n' +
      '  • Italie : Registro Imprese (registroimprese.it), VIES TVA UE (ec.europa.eu/taxation_customs/vies), Vistoperitalia (vistoperitalia.esteri.it).\n' +
      '  • Espagne & Grèce : Portail e-Justice UE (e-justice.europa.eu), Exteriores España, BOE (boe.es), GEMI & Gov.gr (businessportal.gr / gov.gr).\n' +
      'Étape 3 — Vérification au Canada, dans le Golfe et en Afrique :\n' +
      '  • Canada : Corporations Canada (ised-isde.gc.ca), Registraire Québec, CCIC (college-ic.ca), IRCC (canada.ca).\n' +
      '  • Émirats arabes unis : UAE NER (ner.economy.gov.ae), MOHRE (mohre.gov.ae).\n' +
      '  • Afrique subsaharienne : RCCM, greffes des tribunaux de commerce et ministères du Travail.\n' +
      'JE RETIENS:\n' +
      '- Vérifiez toujours le nom exact du domaine avant le premier slash (ex : .gouv.fr, .gc.ca, .gov.ae).\n' +
      '- Complétez la Grille du Module 17 avec les résultats obtenus avant toute signature.\n' +
      'SOURCES: Portails gouvernementaux et registres officiels listés ci-dessus (Module 17).',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'res_10',
    title: 'Guide d’enquête documentaire sur les pays de destination et de transit (Module 18)',
    category: 'guide_prevention_arnaques',
    dayNumber: 5,
    fileFormat: 'DOCX',
    summary: 'Méthode en 5 domaines (A à E) et décryptage en 7 étapes des 8 affirmations trompeuses les plus fréquentes.',
    contentBody:
      'SOUS-TITRE: Confrontation méthodique des promesses migratoires à la réalité juridique et économique\n' +
      'EN BREF: Ce guide permet d’évaluer objectivement un pays cible (France, Italie, Espagne, Grèce, Canada, Golfe) ou de transit (Tunisie, Maroc, Algérie, Libye) à travers 5 domaines documentés, sans préjugés ni rumeurs.\n' +
      'ÉTAPES:\n' +
      'Étape 1 — Domaine A (Entrée et séjour régulier) : contrôler les types de visas existants et l’interdiction du travail sous visa touriste.\n' +
      'Étape 2 — Domaine B (Travail, contrat et salaire net) : comparer le salaire promis aux salaires nets réels et aux directives sur les frais de recrutement.\n' +
      'Étape 3 — Domaine C (Vie quotidienne, logement et santé) : soustraire le coût réel d’une chambre ou d’un logement (Numbeo / statistiques locales) du salaire annoncé.\n' +
      'Étape 4 — Domaine D (Risques juridiques, sécurité et transit) : consulter OIM Missing Migrants et rapports HCR sur les dangers réels des routes irrégulières (Libye, Tunisie, Algérie, Maroc).\n' +
      'Étape 5 — Domaine E (Protection, recours et contacts utiles) : identifier ambassade/consulat du pays d’origine, OIM, HCR et numéros d’urgence (112 en Europe).\n' +
      'JE RETIENS:\n' +
      '- Une promesse sans preuve écrite officielle dans les 5 domaines doit être rejetée.\n' +
      '- Aucune régularisation automatique après 6 mois ni traversée maritime sans danger n’existe.\n' +
      '- Avertissement obligatoire : ce document est un outil d’orientation citoyenne qui ne remplace jamais un avis juridique officiel.\n' +
      'SOURCES: Portail UE Immigration (immigration-portal.ec.europa.eu), Eurostat, OIM Missing Migrants, HCR, OIT.',
    published: true,
    createdBy: 'system_seed',
  },
];

export const DEFAULT_TRAINING_EXERCISES: TrainingExerciseRecord[] = [
  {
    id: 'exo_01',
    title: 'Exercice 1 : Analyser une fausse lettre de recrutement (Document fictif)',
    exerciseType: 'analyse_documents',
    dayNumber: 2,
    moduleNumber: 7,
    durationMinutes: 25,
    scenarioText:
      'DOCUMENT FICTIF D’EXERCICE — « GROUPE LOGISTIQUE ATLANTIQUE »\nObjet : Confirmation d’embauche immédiate à Montréal\nNous avons le plaisir de vous retenir comme agent polyvalent (salaire : 3 400 € / mois). Aucun entretien n’est nécessaire. Pour activer votre visa de travail en 72 heures, veuillez envoyer 185 000 FCFA par transfert mobile au responsable M. Kouassi (+225 07 XX XX XX) avant jeudi 16h. Contact officiel : recrutement.canada.rapide2026@gmail.com. Adresse du bureau : 12 Rue Principale, Zone Nord.',
    questionsJson: j([
      'Relevez au moins 5 anomalies visibles à l’œil nu dans ce document fictif.',
      'Pourquoi la devise en euros (3 400 €) pour un emploi au Canada pose-t-elle question ?',
      'Quel conseil simple donneriez-vous à la personne qui a reçu ce document ?',
    ]),
    correctionGuide:
      'Éléments attendus : 1) Adresse e-mail gratuite @gmail.com. 2) Demande de transfert mobile sur un numéro personnel. 3) Délai d’urgence (72h / jeudi 16h). 4) Absence d’entretien. 5) Monnaie incohérente (euro au Canada, au lieu du dollar canadien) et adresse vague non vérifiable sur Google Maps.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_02',
    title: 'Exercice 2 : Repérer les indicateurs de risque sur une offre domestique',
    exerciseType: 'identification_indicateurs',
    dayNumber: 2,
    moduleNumber: 5,
    durationMinutes: 20,
    scenarioText:
      '« Cherche jeune femme sérieuse 18-25 ans pour travailler chez une famille riche à l’étranger. Logée, nourrie, billet offert à rembourser sur les 8 premiers mois de salaire. Passeport gardé par Madame pendant le contrat pour sécurité. Interdiction de sortir seule le soir. »',
    questionsJson: j([
      'Identifiez les indicateurs de tentative d’exploitation moderne (OIT) présents dans cette annonce.',
      'Pourquoi la mention « billet offert à rembourser sur 8 mois » combinée à « passeport gardé » est-elle très dangereuse ?',
    ]),
    correctionGuide:
      'Indicateurs clés (OIT) : servitude pour dette (billet à rembourser sur le salaire), rétention de documents d’identité (passeport gardé), restriction de liberté de mouvement et ciblage de personnes vulnérables.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_03',
    title: 'Exercice 3 : Vérifier une offre avec les outils gratuits du téléphone',
    exerciseType: 'verification_offres_emploi',
    dayNumber: 3,
    moduleNumber: 8,
    durationMinutes: 30,
    scenarioText:
      'Un habitant du quartier vous montre une affiche partagée sur Facebook : « Programme spécial d’immigration agricole — 500 places — Inscription sur www.visa-agricole-rapide-2026.xyz ». L’affiche montre la photo d’un champ moderne avec des ouvriers souriants.',
    questionsJson: j([
      'Quel outil gratuit utilisez-vous pour vérifier si la photo des ouvriers a été prise ailleurs ?',
      'Que vous indique la fin de l’adresse du site (.xyz) par rapport à un vrai site gouvernemental ?',
      'Comment utiliser Google Recherche pour vérifier ce programme en 2 minutes ?',
    ]),
    correctionGuide:
      '1) Google Lens (gratuit) pour vérifier l’origine de la photo. 2) Un vrai programme public utilise le domaine officiel du pays (.gouv, .gc.ca, .gov) et non une extension .xyz. 3) Taper le nom du programme + "officiel" ou "arnaque" sur Google Recherche.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_04',
    title: 'Exercice 4 : Analyser une proposition de visa avec une IA gratuite (et la vérifier)',
    exerciseType: 'analyse_proposition_migratoire',
    dayNumber: 3,
    moduleNumber: 9,
    durationMinutes: 25,
    scenarioText:
      'Un intermédiaire propose : « On prend un visa pèlerinage ou tourisme ensemble, puis sur place on le change directement en permis de travail permanent contre un petit supplément à l’arrivée. »',
    questionsJson: j([
      'Rédigez une question simple à poser à Gemini gratuit ou ChatGPT gratuit pour comprendre les risques de cette proposition.',
      'Une fois la réponse obtenue, sur quelle source officielle devez-vous obligatoirement vérifier l’information ?',
    ]),
    correctionGuide:
      'Prompt simple : « Explique en français simple si l’on peut transformer un visa touristique en permis de travail sur place dans tel pays et quels sont les risques. » Vérification obligatoire : portail officiel de l’ambassade ou des services d’immigration du pays d’accueil.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_05',
    title: 'Exercice 5 : Études de cas comparées (Traite vs Trafic vs Migration régulière)',
    exerciseType: 'etudes_cas',
    dayNumber: 1,
    moduleNumber: 3,
    durationMinutes: 25,
    scenarioText:
      'Comparez trois situations courtes :\nA) Ali paie un passeur 400 000 FCFA pour traverser une frontière de nuit en camion sans papiers.\nB) Awa accepte une promesse de formation en couture dans une autre ville ; sur place, la patronne l’enferme et l’oblige à travailler 15h/jour sans paie.\nC) Moussa reçoit une bourse universitaire officielle, obtient son visa à l’ambassade et achète son billet d’avion.',
    questionsJson: j([
      'Classez les situations A, B et C (migration régulière, trafic illicite de migrants, traite des personnes).',
      'Dans la situation B, Awa est-elle coupable ou victime ?',
    ]),
    correctionGuide:
      'A = Trafic illicite de migrants (passage payant d’une frontière sans papiers). B = Traite des personnes (tromperie + exploitation/travail forcé, même sans frontière internationale, Protocole de Palerme). C = Migration régulière. Awa est victime et doit être protégée.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_06',
    title: 'Exercice 6 : Simulation communautaire — Réagir face à une victime potentielle (Cas 1 à 4)',
    exerciseType: 'simulation_communautaire',
    dayNumber: 5,
    moduleNumber: 15,
    durationMinutes: 45,
    scenarioText:
      'Jeu de rôle à deux ou en sous-groupe basé sur les Cas 1 à 4 du Module 15 : un habitant ou un migrant de retour vient vous montrer une offre douteuse ou vous confie qu’on lui a retenu son passeport.',
    questionsJson: j([
      'Montrez comment vous écoutez la personne en toute confidentialité sans la juger.',
      'Expliquez pourquoi vous n’allez pas confronter vous-même le démarcheur ou l’employeur.',
      'Indiquez vers quelle structure compétente vous l’orientez concrètement.',
    ]),
    correctionGuide:
      'Validation des points clés : posture calme et respectueuse, zéro prise de photo, rappel de la règle stricte (pas d’enquête judiciaire ni de confrontation directe), remise des coordonnées locales vérifiées (lutte anti-traite nationale ex. 1308, protection enfance 116, centres sociaux, OIM).',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_07',
    title: 'Exercice 7 : Construire le Plan d’action communautaire de sa localité (Module 16)',
    exerciseType: 'construction_plan_action',
    dayNumber: 5,
    moduleNumber: 16,
    durationMinutes: 50,
    scenarioText:
      'Utilisez le constructeur interactif ci-dessous (rubrique « Plan d’action communautaire ») pour préparer la feuille de route de votre quartier, village ou association sur les 3 prochains mois, puis exportez-la en PDF ou Word.',
    questionsJson: j([
      'Quel problème prioritaire avez-vous choisi dans votre localité ?',
      'Quelles activités gratuites ou à faible coût allez-vous organiser en premier ?',
      'Quels partenaires locaux (associations, centres sociaux, autorités locales) seront impliqués dès le premier mois ?',
    ]),
    correctionGuide:
      'Un plan complet contient les 8 rubriques renseignées de façon réaliste, inclut au moins une action de sensibilisation avec des outils gratuits et cite les contacts locaux d’orientation.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_08',
    title: 'Exercice 8 : Contrôler une agence et une promesse salariale dans un registre gratuit (Module 17)',
    exerciseType: 'analyse_proposition_migratoire',
    dayNumber: 5,
    moduleNumber: 17,
    durationMinutes: 35,
    scenarioText:
      'Un candidat reçoit un message WhatsApp depuis le numéro +221 ou +225 proposant un poste en logistique à Milan (Italie) ou à Madrid (Espagne) payé 2 900 € nets par mois, sans entretien préalable, avec envoi de 320 000 FCFA sous 24 heures à un particulier pour « bloquer le contrat ».',
    questionsJson: j([
      'Quels contrôles gratuits effectuez-vous sur Registro Imprese / e-Justice / Vistoperitalia ?',
      'Citez les 3 signaux d’alarme critiques présents dans cette proposition et rédigez le verdict.',
    ]),
    correctionGuide:
      '1) Indicatif téléphonique hors UE malgré la prétendue agence européenne ; 2) Pas d’entretien et promesse de visa hors consulat ; 3) Salaire irréaliste pour un poste sans qualification ; 4) Urgence de paiement (24h) par mobile money. Verdict : offre à haut risque frauduleux — ne rien payer.',
    published: true,
    createdBy: 'system_seed',
  },
  {
    id: 'exo_09',
    title: 'Exercice 9 : Conduire une enquête pays en 5 domaines et décrypter une rumeur (Module 18)',
    exerciseType: 'etudes_cas',
    dayNumber: 5,
    moduleNumber: 18,
    durationMinutes: 45,
    scenarioText:
      'Un jeune vous explique qu’un intermédiaire lui conseille de passer par la Tunisie ou la Libye pour rejoindre l’Italie ou la Grèce : « Tu entres sans visa, après 6 mois on te donne directement la carte de séjour et tu travailles dans le bâtiment. »',
    questionsJson: j([
      'Complétez les domaines A (Entrée) et D (Risques de transit et sécurité) à partir des sources officielles UE / OIM.',
      'Appliquez la grille de décryptage en 7 étapes à cette affirmation et formulez un conseil protecteur.',
    ]),
    correctionGuide:
      'Règle officielle : aucune régularisation automatique après 6 mois en UE ; le passage irrégulier via Libye/Tunisie expose à la détention, l’extorsion et aux naufrages (OIM Missing Migrants). Conseil : renoncer au trajet clandestin et privilégier les démarches régulières ou projets locaux.',
    published: true,
    createdBy: 'system_seed',
  },
];

export const DEFAULT_ONLINE_MODULE_SOURCES: Record<number, TrainingExtractedSource[]> = {
  1: [
    {
      title: 'OIM — Aspects fondamentaux de la migration (304 millions en 2024)',
      uri: 'https://www.iom.int/fr/aspects-fondamentaux-de-la-migration',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Chiffres mondiaux 2024 (3,7 % de la population mondiale, 48 % de femmes) et distinction migrant / réfugié.',
    },
    {
      title: 'ONU — Enjeux mondiaux : Migration',
      uri: 'https://www.un.org/fr/global-issues/migration',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Données démographiques et cadre international des migrations humaines.',
    },
    {
      title: 'HCR (UNHCR) — Protection des réfugiés (Convention de 1951)',
      uri: 'https://www.unhcr.org/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Définition juridique du statut de réfugié et protection internationale.',
    },
  ],
  2: [
    {
      title: 'OIT — Les 11 indicateurs officiels du travail forcé',
      uri: 'https://www.ilo.org/fr/publications/les-indicateurs-du-travail-force-de-loit',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Rétention des papiers, servitude pour dette, retenue de salaire et restriction de mouvement.',
    },
  ],
  3: [
    {
      title: 'ONUDC (UNODC) — Protocoles de Palerme (2000) : Traite et Trafic',
      uri: 'https://www.unodc.org/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Textes internationaux distinguant la traite des personnes du trafic illicite de migrants.',
    },
  ],
  4: [
    {
      title: 'OIM Afrique de l’Ouest et du Centre — Réintégration durable',
      uri: 'https://rodakar.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Témoignages constructifs, appui psychosocial et prévention de la stigmatisation communautaire.',
    },
  ],
  5: [
    {
      title: 'OIT / IRIS — Recrutement équitable et détection des fraudes à l’emploi',
      uri: 'https://iris.iom.int/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Aucun travailleur ne devrait payer de frais de recrutement exorbitants ou subir une dette de voyage.',
    },
  ],
  6: [
    {
      title: 'France-Visas & portails consulaires officiels — Prévention fraude aux visas',
      uri: 'https://france-visas.gouv.fr/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Vérifier gratuitement les étapes réelles, les délais et les tarifs publics des visas.',
    },
    {
      title: 'OIM — Projet Missing Migrants (risques des routes irrégulières)',
      uri: 'https://missingmigrants.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Données publiques sur les risques vitaux le long des itinéraires clandestins.',
    },
  ],
  7: [
    {
      title: 'ONUDC / OIT — Identification bienveillante et lecture critique',
      uri: 'https://www.ilo.org/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Critères d’alerte sans enquête policière : isolement, rétention des papiers, dettes abusives.',
    },
  ],
  8: [
    {
      title: 'Google Lens — Recherche inversée gratuite des photos sur smartphone',
      uri: 'https://lens.google/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Outil gratuit permettant de vérifier si une photo d’affiche ou de contrat a été détournée.',
    },
    {
      title: 'Google Maps — Vérifier gratuitement une adresse déclarée',
      uri: 'https://maps.google.com/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Contrôle visuel gratuit de l’existence d’un immeuble, bureau ou agence indiqué dans une offre.',
    },
    {
      title: 'Google Safe Browsing — Vérification gratuite de liens suspects',
      uri: 'https://transparencyreport.google.com/safe-browsing/search',
      sourceType: 'moteur_recherche',
      excerpt: 'Vérifier si un site web inconnu a déjà été signalé pour hameçonnage ou fraude.',
    },
  ],
  9: [
    {
      title: 'Google Gemini (accès gratuit navigateur) & UNESCO — Usage responsable de l’IA',
      uri: 'https://gemini.google.com/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Assistant gratuit pour analyser un texte tout en vérifiant chaque réponse sur une source officielle.',
    },
  ],
  10: [
    {
      title: 'OIM — Checklist de préparation au départ pour candidats à la mobilité',
      uri: 'https://www.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Contrôle croisé gratuit entre contrat, adresse sur Maps et consulat compétent.',
    },
  ],
  11: [
    {
      title: 'OIM / UNODC — Accueil confidentiel et centré sur la personne vulnérable',
      uri: 'https://www.unodc.org/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Ne jamais juger, garantir la confidentialité et orienter selon les besoins urgents.',
    },
  ],
  12: [
    {
      title: 'OIM — Communication communautaire et causeries participatives',
      uri: 'https://www.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Méthodes simples et gratuites pour animer une séance de prévention au village ou en quartier.',
    },
  ],
  13: [
    {
      title: 'OIM Afrique / Mécanismes nationaux d’orientation (Exemple Côte d’Ivoire 1308, 116, 110 — adaptable par pays)',
      uri: 'https://www.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Rôle d’orientation sans enquête judiciaire ni confrontation, en lien avec les services compétents de chaque pays d’Afrique subsaharienne.',
    },
  ],
  14: [
    {
      title: 'OIM — Mise en réseau des comités locaux de vigilance',
      uri: 'https://www.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Structurer un réseau mixte durable avec un annuaire de protection à jour.',
    },
  ],
  15: [
    {
      title: 'OIT / OIM — Études de cas et simulations communautaires',
      uri: 'https://www.ilo.org/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Mise en application complète sur quatre scénarios réels d’exploitation et de double arnaque.',
    },
  ],
  16: [
    {
      title: 'OIM — Engagement des leaders communautaires et plans d’action locaux',
      uri: 'https://www.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Méthodologie en 8 rubriques pour conduire des actions de prévention durables.',
    },
  ],
  17: [
    {
      title: 'Annuaire des Entreprises (France) / Infogreffe & OpenCorporates',
      uri: 'https://annuaire-entreprises.data.gouv.fr/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Registres publics gratuits pour vérifier l’existence légale des employeurs et agences.',
    },
    {
      title: 'Portail européen e-Justice, VIES & Vistoperitalia (UE / Italie / Espagne / Grèce)',
      uri: 'https://e-justice.europa.eu/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Accès gratuit aux registres d’entreprises européens et aux vérifications consulaires officielles.',
    },
    {
      title: 'IRCC Canada & Collège des consultants en immigration (CCIC)',
      uri: 'https://college-ic.ca/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Registre gratuit des consultants agréés et procédures officielles sans intermédiaire illégal.',
    },
  ],
  18: [
    {
      title: 'Portail UE sur l’immigration légale (France, Italie, Espagne, Grèce)',
      uri: 'https://immigration-portal.ec.europa.eu/',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Fiches officielles gratuites sur les voies légales d’entrée, de travail et de séjour dans l’UE.',
    },
    {
      title: 'OIM — Missing Migrants Project & HCR (routes Tunisie, Maroc, Algérie, Libye, Méditerranée)',
      uri: 'https://missingmigrants.iom.int/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Données factuelles sur les risques vitaux et droits à la protection sur les couloirs de transit.',
    },
    {
      title: 'OIT — Normes internationales du travail et droits des migrants',
      uri: 'https://www.ilo.org/fr',
      sourceType: 'ressource_en_ligne',
      excerpt: 'Salaires légaux, interdiction du travail forcé et des frais de recrutement à charge du travailleur.',
    },
  ],
};
