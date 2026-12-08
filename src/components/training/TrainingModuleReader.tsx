import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileDown,
  LayoutGrid,
  ListOrdered,
  ShieldAlert,
} from 'lucide-react';
import {
  DEFAULT_ONLINE_MODULE_SOURCES,
  TRAINING_DAYS,
  TRAINING_ILLUSTRATIONS,
} from '../../data/trainingCatalog';
import {
  CountryRealityInquiryDraft,
  DestinationProposalVerificationDraft,
  LabStationId,
  TrainingCaseStudy,
  TrainingDefinitionItem,
  TrainingExtractedSource,
  TrainingModuleRecord,
  TrainingPracticalExample,
  TrainingResourceRecord,
  TrainingSectionBlock,
} from '../../types/domain';
import {
  exportCountryInquiryPdf,
  exportDestinationVerificationPdf,
  exportTrainingResourcePdf,
} from '../../services/pdfService';
import {
  exportCountryInquiryWord,
  exportDestinationVerificationWord,
  exportTrainingResourceWord,
} from '../../services/wordExportService';
import { ModuleAudioPlayer } from './ModuleAudioPlayer';
import { ToolsPracticeLab } from './ToolsPracticeLab';

interface TrainingModuleReaderProps {
  module: TrainingModuleRecord;
  allModules: TrainingModuleRecord[];
  resources: TrainingResourceRecord[];
  completedModules?: number[];
  onCompleteModule?: (moduleNumber: number, openCertificateIfLast?: boolean) => void;
  onSelectModule: (moduleId: string) => void;
  onBackToDays: (dayNumber?: number) => void;
  onOpenLibrary: () => void;
  onOpenLab?: (station?: LabStationId) => void;
  onOpenCertificate?: () => void;
}

type ModuleStep =
  | { kind: 'audio'; title: string; shortTitle: string }
  | { kind: 'objectives_intro'; title: string; shortTitle: string }
  | {
      kind: 'sections_group';
      title: string;
      shortTitle: string;
      sectionIndices: number[];
      includeDefinitions?: boolean;
    }
  | { kind: 'definitions_examples'; title: string; shortTitle: string }
  | { kind: 'cases_practice'; title: string; shortTitle: string }
  | { kind: 'takeaways_resources'; title: string; shortTitle: string };

const KNOWN_TOOL_DOMAINS = [
  'annuaire-entreprises.data.gouv.fr',
  'ec.europa.eu/taxation_customs/vies',
  'toolbox.google.com/factcheck/explorer',
  'immigration-portal.ec.europa.eu',
  'registreentreprises.gouv.qc.ca',
  'missingmigrants.iom.int/fr',
  'ec.europa.eu/eurostat',
  'vistoperitalia.esteri.it',
  'ner.economy.gov.ae',
  'france-visas.gouv.fr',
  'e-justice.europa.eu',
  'opencorporates.com',
  'registroimprese.it',
  'businessportal.gr',
  'ised-isde.gc.ca',
  'gemini.google.com',
  'maps.google.com',
  'infogreffe.fr',
  'college-ic.ca',
  'mohre.gov.ae',
  'iris.iom.int',
  'unhcr.org/fr',
  'chatgpt.com',
  'numbeo.com',
  'google.com',
  'ilo.org/fr',
  'canada.ca',
  'gov.gr',
  'boe.es',
  'rmc.es',
];

const LINK_PATTERN = new RegExp(
  `(https?:\\/\\/[^\\s),;]+|www\\.[^\\s),;]+|${KNOWN_TOOL_DOMAINS.map((d) =>
    d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  ).join('|')})`,
  'gi'
);

function renderClickableLinks(text: string): React.ReactNode {
  if (!text) return text;
  const parts = text.split(LINK_PATTERN);
  return parts.map((part, idx) => {
    if (!part) return null;
    const lower = part.toLowerCase();
    const isKnown =
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('www.') ||
      KNOWN_TOOL_DOMAINS.some((d) => lower === d);

    if (!isKnown) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    const cleanPart = part.replace(/[.,;:!?]+$/, '');
    const trailing = part.slice(cleanPart.length);
    const href = /^https?:\/\//i.test(cleanPart) ? cleanPart : `https://${cleanPart}`;
    return (
      <React.Fragment key={idx}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 max-w-full break-all sm:break-words text-[#0369A1] dark:text-sky-300 underline decoration-sky-400 underline-offset-2 font-semibold hover:text-[#0C4A6E] dark:hover:text-sky-200"
        >
          <span className="break-all sm:break-words">{cleanPart}</span>
          <ExternalLink className="w-3.5 h-3.5 inline shrink-0" />
        </a>
        {trailing}
      </React.Fragment>
    );
  });
}

function getEmbeddedStationForModule(moduleNumber: number): LabStationId | null {
  switch (moduleNumber) {
    case 5:
    case 18:
      return 'offer_salary';
    case 6:
    case 8:
      return 'url';
    case 7:
      return 'qr_lens';
    case 9:
      return 'phone_email';
    case 10:
      return 'file_text';
    case 17:
      return 'registry_maps';
    default:
      return null;
  }
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function truncateLabel(text: string, maxLen = 38): string {
  if (!text) return '';
  return text.length > maxLen ? `${text.slice(0, maxLen - 1).trim()}…` : text;
}

const EIGHT_CLAIMS_7_STEPS = [
  {
    claim: '1. « Pars avec un visa touriste et transforme-le directement en permis de travail sur place. »',
    steps: [
      '1) Règle officielle : un visa court séjour (90 jours) interdit le travail salarié et ne donne pas droit à une conversion automatique.',
      '2) Ce que dit l’affirmation : promesse de transformation rapide sans rentrer au pays d’origine.',
      '3) Vérification factuelle : France-Visas, Vistoperitalia, Exteriores España, Gov.gr et IRCC imposent une demande préalable de visa de travail.',
      '4) Écart réel : contradiction totale avec les codes de l’entrée et du séjour.',
      '5) Risques concrets : séjour irrégulier après 90 jours, travail au noir sans salaire minimum, amende ou éloignement.',
      '6) Où vérifier gratuitement : immigration-portal.ec.europa.eu & canada.ca.',
      '7) Verdict : AFFIRMATION FAUSSE — Ne pas partir pour travailler sous visa touriste.',
    ],
  },
  {
    claim: '2. « Rentre sans visa par la route ou la mer : après 6 mois sur place tu obtiens automatiquement tes papiers. »',
    steps: [
      '1) Règle officielle : aucun pays européen ou nord-américain n’accorde une régularisation automatique après 6 mois.',
      '2) Ce que dit l’affirmation : promesse de carte de séjour rapide dès l’entrée clandestine.',
      '3) Vérification factuelle : textes nationaux européens (CESEDA France, Testo Unico Italie, Ley de Extranjería Espagne) et rapports OIM.',
      '4) Écart réel : les rares régularisations exigent de nombreuses années, des contrats anciens et des critères exceptionnels.',
      '5) Risques concrets : précarité prolongée, détention, expulsion et vulnérabilité face aux réseaux d’exploitation.',
      '6) Où vérifier gratuitement : portails ministériels nationaux et immigration-portal.ec.europa.eu.',
      '7) Verdict : RUMEUR DANGEREUSE — Risque élevé de mise en danger.',
    ],
  },
  {
    claim: '3. « Billet d’avion et logement sont avancés par le patron : tu rembourses doucement sur ton salaire. »',
    steps: [
      '1) Règle officielle : normes OIT sur le recrutement équitable (zéro frais de recrutement imposés au travailleur).',
      '2) Ce que dit l’affirmation : prétendue facilité d’avance financière transformée en dette à l’arrivée.',
      '3) Vérification factuelle : les indicateurs officiels de l’OIT classent ce mécanisme en servitude pour dette.',
      '4) Écart réel : le coût réel réclamé dépasse souvent plusieurs fois le prix du billet, rendant le remboursement interminable.',
      '5) Risques concrets : retenue complète de salaire, travail forcé et chantage.',
      '6) Où vérifier gratuitement : ilo.org/fr & iris.iom.int.',
      '7) Verdict : SIGNAL D’EXPLOITATION GRAVE — Refuser toute dette de voyage.',
    ],
  },
  {
    claim: '4. « Ton employeur garde ton passeport au coffre pour le mettre en sécurité pendant le contrat. »',
    steps: [
      '1) Règle officielle : le passeport reste la propriété personnelle incessible du titulaire (droit international & OIT).',
      '2) Ce que dit l’affirmation : présentation trompeuse de la confiscation comme une protection.',
      '3) Vérification factuelle : indicateur OIT n° 6 du travail forcé (rétention de documents d’identité).',
      '4) Écart réel : l’employeur peut conserver une simple photocopie, jamais l’original.',
      '5) Risques concrets : impossibilité de se déplacer librement, de changer d’emploi ou de contacter son consulat.',
      '6) Où vérifier gratuitement : ilo.org/fr et consulat du pays d’origine.',
      '7) Verdict : PRATIQUE ILLÉGALE — Ne remettez jamais votre passeport original.',
    ],
  },
  {
    claim: '5. « Dis juste que tu es menacé dans ton pays et on te donne l’asile en une semaine avec salaire et appartement. »',
    steps: [
      '1) Règle officielle : Convention de Genève de 1951 — l’asile protège uniquement contre des persécutions réelles et prouvées.',
      '2) Ce que dit l’affirmation : fausse présentation de l’asile comme une filière économique rapide.',
      '3) Vérification factuelle : procédures OFPRA (France), CND (Italie), OAR (Espagne), Asylum Service (Grèce), IRB (Canada).',
      '4) Écart réel : l’instruction prend des mois ; les demandes économiques infondées aboutissent à un rejet et une obligation de quitter le territoire.',
      '5) Risques concrets : épuisement psychologique, vie en centre saturé ou dans la rue, rejet définitif.',
      '6) Où vérifier gratuitement : unhcr.org/fr et portails officiels nationaux d’asile.',
      '7) Verdict : TROMPERIE JURIDIQUE — Ne déposez jamais un faux récit suggéré par un passeur.',
    ],
  },
  {
    claim: '6. « Même sans diplôme ni parler la langue locale, tu gagneras 3 000 € nets par mois dès ton arrivée. »',
    steps: [
      '1) Règle officielle : grilles publiques des salaires minima nets en France, Italie, Espagne ou Grèce.',
      '2) Ce que dit l’affirmation : promesse de revenu mensuel très supérieur au marché local.',
      '3) Vérification factuelle : statistiques publiques Eurostat, INSEE, ISTAT, INE et indice coût de la vie Numbeo.',
      '4) Écart réel : un salaire net d’entrée dépasse rarement 1 100 à 1 450 € avant loyer (500 à 800 €) et alimentation.',
      '5) Risques concrets : déception brutale, surendettement familial et acceptation de travaux dangereux au noir.',
      '6) Où vérifier gratuitement : ec.europa.eu/eurostat & numbeo.com.',
      '7) Verdict : PROMESSE IRRÉALISTE — Signe classique d’arnaque au recrutement.',
    ],
  },
  {
    claim: '7. « Mon contact à l’ambassade ou un avocat sur WhatsApp sort ton visa sans rendez-vous ni empreintes. »',
    steps: [
      '1) Règle officielle : dépôt biométrique personnel obligatoire au consulat ou prestataire officiel mandaté.',
      '2) Ce que dit l’affirmation : prétendue filière parallèle contre envoi d’argent mobile.',
      '3) Vérification factuelle : avis antifraude officiels sur France-Visas, Vistoperitalia, IRCC et ministères étrangers.',
      '4) Écart réel : aucun agent consulaire ni avocat (même au CCIC) ne contourne la biométrie ni les guichets officiels.',
      '5) Risques concrets : perte d’argent immédiate et remise de faux visa conduisant au refoulement aux frontières.',
      '6) Où vérifier gratuitement : france-visas.gouv.fr, vistoperitalia.esteri.it, canada.ca.',
      '7) Verdict : ARNAQUE CARACTÉRISÉE — Ne payez jamais hors guichet officiel.',
    ],
  },
  {
    claim: '8. « Passer par la Libye, la Tunisie, l’Algérie ou le Maroc vers l’Italie, l’Espagne ou la Grèce est devenu sûr et garanti. »',
    steps: [
      '1) Règle officielle : aucune autorisation maritime clandestine n’existe en Méditerranée ou aux frontières terrestres.',
      '2) Ce que dit l’affirmation : minimisation des dangers mortels pour encaisser le prix du trajet.',
      '3) Vérification factuelle : données publiques OIM Missing Migrants et rapports HCR.',
      '4) Écart réel : milliers de décès et disparitions documentés en mer et dans le désert, enlèvements contre rançons et travail forcé en transit.',
      '5) Risques concrets : mort par noyade ou déshydratation, torture, extorsion des familles au pays d’origine.',
      '6) Où vérifier gratuitement : missingmigrants.iom.int/fr et unhcr.org/fr.',
      '7) Verdict : MENSONGE MORTEL — Refuser tout départ clandestin.',
    ],
  },
];

export const TrainingModuleReader: React.FC<TrainingModuleReaderProps> = ({
  module,
  allModules,
  resources,
  completedModules = [],
  onCompleteModule,
  onSelectModule,
  onBackToDays,
  onOpenLibrary,
  onOpenLab,
  onOpenCertificate,
}) => {
  const embeddedStation = getEmbeddedStationForModule(module.moduleNumber);
  const [stepIndex, setStepIndex] = useState(0);
  const [showStepMenu, setShowStepMenu] = useState(false);
  const [copiedPromptIdx, setCopiedPromptIdx] = useState<string | null>(null);
  const [revealedCaseAnalysis, setRevealedCaseAnalysis] = useState<Record<number, boolean>>({});
  const [openClaimIdx, setOpenClaimIdx] = useState<number | null>(0);

  // Module 17 Interactive Verification Grid State
  const [m17Draft, setM17Draft] = useState<DestinationProposalVerificationDraft>({
    participantName: '',
    issuerIdentity: '',
    targetCountry: 'Italie',
    companyOrAgencyName: '',
    registryChecked: '',
    consularPortalChecked: '',
    phoneIndicativeMatch: '',
    promisedSalaryVsMarket: '',
    upfrontFeesOrPassportRetention: '',
    redFlagsDetected: '',
    verdict: 'Proposition suspecte — Ne pas payer et vérifier davantage',
  });

  // Module 18 Interactive Country Inquiry Worksheet State
  const [m18Draft, setM18Draft] = useState<CountryRealityInquiryDraft>({
    participantName: '',
    targetCountry: 'France',
    domainAEntryStay: '',
    domainBWorkContract: '',
    domainCDailyLifeHousing: '',
    domainDLegalSecurityRisks: '',
    domainEProtectionRecourse: '',
    sourcesConsulted: 'France-Visas, Portail UE immigration, Annuaire des Entreprises, OIM, OIT',
    conclusionSummary: '',
  });

  useEffect(() => {
    setStepIndex(0);
    setOpenClaimIdx(0);
    setRevealedCaseAnalysis({});
    setShowStepMenu(false);
  }, [module.id]);

  const ordered = [...allModules].sort((a, b) => a.moduleNumber - b.moduleNumber);
  const currentIdx = ordered.findIndex((m) => m.id === module.id);
  const prevModule = currentIdx > 0 ? ordered[currentIdx - 1] : null;
  const nextModule = currentIdx >= 0 && currentIdx < ordered.length - 1 ? ordered[currentIdx + 1] : null;

  const dayMeta = TRAINING_DAYS.find((d) => d.dayNumber === module.dayNumber);
  const sections = useMemo(
    () => safeParseJson<TrainingSectionBlock[]>(module.detailedContentJson, []),
    [module.detailedContentJson]
  );
  const definitions = useMemo(
    () => safeParseJson<TrainingDefinitionItem[]>(module.definitionsJson, []),
    [module.definitionsJson]
  );
  const examples = useMemo(
    () => safeParseJson<TrainingPracticalExample[]>(module.practicalExamplesJson, []),
    [module.practicalExamplesJson]
  );
  const cases = useMemo(
    () => safeParseJson<TrainingCaseStudy[]>(module.caseStudiesJson, []),
    [module.caseStudiesJson]
  );
  const customExtractedSources = useMemo(
    () => safeParseJson<TrainingExtractedSource[]>(module.extractedSourcesJson || '[]', []),
    [module.extractedSourcesJson]
  );
  const extractedSources =
    customExtractedSources.length > 0
      ? customExtractedSources
      : DEFAULT_ONLINE_MODULE_SOURCES[module.moduleNumber] || [];
  const illustration = TRAINING_ILLUSTRATIONS[module.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community;

  const matchedResources = resources.filter(
    (r) =>
      r.dayNumber === module.dayNumber ||
      module.resourceLabels.some((lbl) =>
        r.title.toLowerCase().includes(lbl.toLowerCase().slice(0, 14))
      )
  );

  // Build sequential multi-title syllabus combining 2 to 3 related sections per step:
  // 1: Audio only -> 2: Objectifs & Introduction -> 3+: Grouped Sections (2-3 titles together) -> Définitions & Exemples -> Études de cas & Atelier -> Illustration, Points essentiels & Ressources
  const steps = useMemo<ModuleStep[]>(() => {
    const list: ModuleStep[] = [
      { kind: 'audio', title: 'Audio du cours', shortTitle: 'Audio du cours' },
      {
        kind: 'objectives_intro',
        title: 'Objectifs pédagogiques & Introduction',
        shortTitle: 'Objectifs & Introduction',
      },
    ];

    let defsBundledIntoSection = false;
    if (sections.length === 1) {
      const onlyTitle = sections[0]?.heading || 'Approfondissement du cours';
      const hasDefs = definitions.length > 0;
      if (hasDefs) defsBundledIntoSection = true;
      list.push({
        kind: 'sections_group',
        title: hasDefs ? `${onlyTitle} & définitions clés` : onlyTitle,
        shortTitle: hasDefs ? 'Approfondissement & Définitions' : onlyTitle,
        sectionIndices: [0],
        includeDefinitions: hasDefs,
      });
    } else if (sections.length === 2 || sections.length === 3) {
      const indices = sections.map((_, idx) => idx);
      list.push({
        kind: 'sections_group',
        title: `Comprendre les notions clés (${sections.length} parties)`,
        shortTitle: sections.map((_, i) => `Partie ${i + 1}`).join(' · '),
        sectionIndices: indices,
      });
    } else if (sections.length === 4) {
      list.push({
        kind: 'sections_group',
        title: 'Notions fondamentales · Parties 1 et 2',
        shortTitle: 'Parties 1 & 2',
        sectionIndices: [0, 1],
      });
      list.push({
        kind: 'sections_group',
        title: 'Mise en application · Parties 3 et 4',
        shortTitle: 'Parties 3 & 4',
        sectionIndices: [2, 3],
      });
    } else if (sections.length >= 5) {
      list.push({
        kind: 'sections_group',
        title: 'Outils essentiels · Parties 1 à 3',
        shortTitle: 'Parties 1 à 3',
        sectionIndices: [0, 1, 2],
      });
      const rest = sections.map((_, i) => i).slice(3);
      list.push({
        kind: 'sections_group',
        title: `Vérifications complémentaires · Parties 4 à ${sections.length}`,
        shortTitle: `Parties 4 à ${sections.length}`,
        sectionIndices: rest,
      });
    }

    const needDefsStep = !defsBundledIntoSection && definitions.length > 0;
    const needExamplesStep = examples.length > 0;
    if (needDefsStep || needExamplesStep) {
      list.push({
        kind: 'definitions_examples',
        title:
          needDefsStep && needExamplesStep
            ? 'Définitions importantes & Exemples pratiques'
            : needDefsStep
            ? 'Définitions importantes & sources officielles'
            : 'Exemples pratiques',
        shortTitle:
          needDefsStep && needExamplesStep
            ? 'Définitions & Exemples'
            : needDefsStep
            ? 'Définitions clés'
            : 'Exemples pratiques',
      });
    }

    const hasPractice =
      module.moduleNumber === 17 || module.moduleNumber === 18 || embeddedStation !== null;
    if (cases.length > 0 || hasPractice) {
      list.push({
        kind: 'cases_practice',
        title:
          cases.length > 0 && hasPractice
            ? 'Études de cas & Atelier pratique'
            : cases.length > 0
            ? 'Études de cas & analyse'
            : 'Atelier pratique avec les outils',
        shortTitle:
          cases.length > 0 && hasPractice
            ? 'Cas & Atelier pratique'
            : cases.length > 0
            ? 'Études de cas'
            : 'Atelier pratique',
      });
    }

    list.push({
      kind: 'takeaways_resources',
      title: 'Illustration, Points essentiels & Ressources',
      shortTitle: 'Essentiel & Ressources',
    });

    return list;
  }, [sections, definitions.length, examples.length, cases.length, module.moduleNumber, embeddedStation]);

  const safeStepIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[safeStepIndex];
  const prevStep = safeStepIndex > 0 ? steps[safeStepIndex - 1] : null;
  const nextStep = safeStepIndex < steps.length - 1 ? steps[safeStepIndex + 1] : null;
  const stepPercent = Math.round(((safeStepIndex + 1) / Math.max(1, steps.length)) * 100);

  const goToStep = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, targetIdx));
    setStepIndex(clamped);
    setShowStepMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyPrompt = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPromptIdx(key);
      window.setTimeout(() => setCopiedPromptIdx(null), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleFinishLastStep = () => {
    if (nextModule) {
      onCompleteModule?.(module.moduleNumber, false);
      onSelectModule(nextModule.id);
    } else {
      onCompleteModule?.(module.moduleNumber, true);
      onOpenCertificate?.();
    }
  };

  return (
    <article className="max-w-4xl mx-auto w-full min-w-0 space-y-6 pb-12 font-opensans overflow-x-clip [overflow-wrap:anywhere]">
      {/* Clean Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
        <button
          type="button"
          onClick={() => onBackToDays(module.dayNumber)}
          className="inline-flex items-center gap-1.5 font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Retour à {dayMeta?.label || `Séquence ${module.dayNumber}`}</span>
        </button>
      </div>

      {/* MODULE TITLE HEADER */}
      <header className="space-y-2 min-w-0">
        <p className="mv-eyebrow text-xs sm:text-sm font-poppins font-bold uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
          {module.axisName}
        </p>
        <h1 className="mv-title font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white leading-tight break-words">
          Module {module.moduleNumber} — {module.title}
        </h1>
      </header>

      {/* STEP-BY-STEP PROGRESS STRIP & SOMMAIRE SELECTOR (White & Distinct Gray card) */}
      <div className="bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="mv-eyebrow text-xs font-poppins font-bold text-[#0369A1] dark:text-[#FACC15] tabular-nums">
              Étape {safeStepIndex + 1} sur {steps.length} · {stepPercent}% du module
            </p>
            <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white break-words">
              {currentStep.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowStepMenu((v) => !v)}
            aria-expanded={showStepMenu}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-poppins font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0C4A6E] dark:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <ListOrdered className="w-4 h-4 shrink-0" />
            <span>Étapes ({steps.length})</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showStepMenu ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0C4A6E] dark:bg-[#FACC15] transition-all duration-300"
            style={{ width: `${stepPercent}%` }}
          />
        </div>

        {showStepMenu && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {steps.map((st, idx) => {
              const isCurrent = idx === safeStepIndex;
              const isVisited = idx < safeStepIndex;
              return (
                <button
                  key={`${st.kind}-${idx}`}
                  type="button"
                  onClick={() => goToStep(idx)}
                  className={`text-left px-3 py-2 rounded-lg text-xs sm:text-sm font-poppins flex items-center gap-2 transition-colors ${
                    isCurrent
                      ? 'bg-[#0C4A6E] text-white font-bold'
                      : isVisited
                      ? 'bg-slate-100 dark:bg-slate-800 text-[#0C4A6E] dark:text-slate-100 font-medium'
                      : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0 font-mono font-bold ${
                      isCurrent
                        ? 'bg-[#FACC15] text-[#0C4A6E]'
                        : isVisited
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isVisited ? <Check className="w-3 h-3" /> : idx + 1}
                  </span>
                  <span className="truncate">{st.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* STEP 1 : AUDIO DU COURS SEUL                                      */}
      {/* ================================================================= */}
      {currentStep.kind === 'audio' && (
        <section className="space-y-4 min-w-0">
          <ModuleAudioPlayer module={module} />
        </section>
      )}

      {/* ================================================================= */}
      {/* STEP 2 : OBJECTIFS PÉDAGOGIQUES & INTRODUCTION (Blanc & Gris)     */}
      {/* ================================================================= */}
      {currentStep.kind === 'objectives_intro' && (
        <div className="space-y-6 min-w-0">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-4 shadow-xs min-w-0">
            <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white">
              Objectifs pédagogiques
            </h2>
            <ul className="space-y-3 text-slate-800 dark:text-slate-100">
              {module.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-3 leading-relaxed min-w-0">
                  <span className="font-mono text-xs bg-slate-100 text-[#0C4A6E] border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-[#FACC15] px-2 py-0.5 rounded font-bold mt-0.5 shrink-0">
                    0{idx + 1}
                  </span>
                  <span className="min-w-0 break-words">{obj}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-7 space-y-3 shadow-xs min-w-0">
            <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white">
              Introduction
            </h2>
            <p className="mv-body leading-relaxed text-slate-800 dark:text-slate-100 break-words max-w-prose">
              {module.introduction}
            </p>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEPS 3..N : 2 À 3 TITRES RELIÉS ENSEMBLE (Cartes Blanc & Gris)   */}
      {/* ================================================================= */}
      {currentStep.kind === 'sections_group' && (
        <div className="space-y-6 min-w-0">
          {currentStep.sectionIndices.map((secIdx) => {
            const sec = sections[secIdx];
            if (!sec) return null;
            return (
              <section
                key={secIdx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 shadow-xs min-w-0"
              >
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3 space-y-1">
                  <p className="mv-eyebrow text-xs font-poppins font-bold text-[#0369A1] dark:text-[#FACC15]">
                    Partie {secIdx + 1} sur {sections.length}
                  </p>
                  <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white break-words">
                    {sec.heading}
                  </h2>
                </div>

                <div className="space-y-4 max-w-prose min-w-0">
                  {sec.paragraphs.map((p, pIdx) => (
                    <p key={pIdx} className="mv-body leading-relaxed text-slate-800 dark:text-slate-100 break-words">
                      {renderClickableLinks(p)}
                    </p>
                  ))}
                </div>

                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="space-y-2.5 pt-1 text-slate-800 dark:text-slate-100 max-w-prose min-w-0">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2.5 leading-relaxed min-w-0">
                        <span className="text-[#0369A1] dark:text-[#FACC15] font-bold mt-0.5 shrink-0" aria-hidden="true">
                          •
                        </span>
                        <span className="min-w-0 break-words">{renderClickableLinks(b)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {sec.toolCard && (
                  <div className="mt-4 border border-slate-300 dark:border-slate-700 bg-slate-200/90 dark:bg-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div className="min-w-0">
                        <h3 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white block break-words">
                          {sec.toolCard.toolName}
                        </h3>
                        <span className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                          Outil numérique de vérification accessible en ligne
                        </span>
                      </div>
                      {sec.toolCard.toolUrl && (
                        <a
                          href={sec.toolCard.toolUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-poppins font-semibold bg-[#0C4A6E] text-white rounded-md hover:bg-[#093854] transition-colors shrink-0"
                        >
                          <span>{sec.toolCard.toolActionLabel || 'Ouvrir l’outil'}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#FACC15]" />
                        </a>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                      <div className="min-w-0">
                        <p className="mv-eyebrow text-xs font-poppins font-bold text-[#0C4A6E] dark:text-slate-200">
                          1. Fonction
                        </p>
                        <p className="mv-body text-slate-800 dark:text-slate-100 mt-1 leading-relaxed break-words">
                          {sec.toolCard.fonction}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="mv-eyebrow text-xs font-poppins font-bold text-[#0C4A6E] dark:text-slate-200">
                          2. Utilité dans le cadre migratoire
                        </p>
                        <p className="mv-body text-slate-800 dark:text-slate-100 mt-1 leading-relaxed break-words">
                          {sec.toolCard.utiliteMigratoire}
                        </p>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="mv-eyebrow text-xs font-poppins font-bold text-[#0C4A6E] dark:text-slate-200">
                        3. Mode d’utilisation pas à pas
                      </p>
                      <ol className="list-decimal list-inside space-y-1.5 mt-1 text-slate-800 dark:text-slate-100">
                        {sec.toolCard.modeUtilisation.map((step, i) => (
                          <li key={i} className="break-words">
                            {renderClickableLinks(step)}
                          </li>
                        ))}
                      </ol>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 min-w-0">
                      <div className="min-w-0">
                        <p className="mv-eyebrow text-xs font-poppins font-bold text-[#0C4A6E] dark:text-slate-200">
                          4. Exemple pratique
                        </p>
                        <p className="mv-body text-slate-800 dark:text-slate-100 mt-1 leading-relaxed break-words">
                          {sec.toolCard.exemplePratique}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="mv-eyebrow text-xs font-poppins font-bold text-slate-700 dark:text-slate-300">
                          5. Limites à connaître
                        </p>
                        <p className="mv-body text-slate-800 dark:text-slate-100 mt-1 leading-relaxed break-words">
                          {sec.toolCard.limites}
                        </p>
                      </div>
                    </div>
                    {sec.toolCard.extraLinks && sec.toolCard.extraLinks.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-poppins font-semibold text-slate-600 dark:text-slate-400">
                          Accès directs complémentaires :
                        </span>
                        {sec.toolCard.extraLinks.map((lnk) => (
                          <a
                            key={lnk.url}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 text-[#0369A1] dark:text-[#FACC15] hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <span>{lnk.label}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {sec.aiPrompts && sec.aiPrompts.length > 0 && (
                  <div className="space-y-4 pt-2">
                    <div className="p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-200/90 dark:bg-slate-800 text-slate-800 dark:text-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-[#0369A1] dark:text-[#FACC15]" />
                        <p className="mv-body">
                          Règle obligatoire : anonymisez toujours les noms et numéros avant d’utiliser Gemini gratuit ou ChatGPT gratuit, puis vérifiez la réponse auprès d’une source officielle.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <a
                          href="https://gemini.google.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-poppins font-semibold bg-[#0C4A6E] text-white rounded-md hover:bg-[#093854]"
                        >
                          <span>Ouvrir Gemini gratuit</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#FACC15]" />
                        </a>
                        <a
                          href="https://chatgpt.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs sm:text-sm font-poppins font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[#0C4A6E] dark:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <span>Ouvrir ChatGPT gratuit</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                    {sec.aiPrompts.map((pr, pIdx) => {
                      const key = `${secIdx}-${pIdx}`;
                      return (
                        <div
                          key={key}
                          className="border border-slate-300 dark:border-slate-700 bg-slate-200/90 dark:bg-slate-800 rounded-xl p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="mv-subtitle font-poppins font-semibold text-[#0C4A6E] dark:text-white">
                              {pr.title}
                            </h3>
                            <button
                              type="button"
                              onClick={() => void handleCopyPrompt(key, pr.promptText)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-[#0C4A6E] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                            >
                              {copiedPromptIdx === key ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  <span>Copié</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copier</span>
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="whitespace-pre-wrap font-opensans text-sm sm:text-[15px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 text-slate-800 dark:text-slate-200 leading-relaxed">
                            {pr.promptText}
                          </pre>
                          <p className="mv-caption text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                            Vérification requise : {renderClickableLinks(pr.verificationRule)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {sec.sources && sec.sources.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 space-y-1.5 min-w-0">
                    <p className="mv-eyebrow font-poppins font-bold text-xs sm:text-sm text-[#0C4A6E] dark:text-slate-200">
                      Sources des données et références de cette partie
                    </p>
                    <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                      {sec.sources.map((src, idx) => (
                        <li key={idx} className="min-w-0 break-words">
                          {src.url ? (
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] hover:underline font-medium break-words"
                            >
                              <span>{src.label}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span>{src.label}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}

          {currentStep.includeDefinitions && definitions.length > 0 && (
            <section className="space-y-4 min-w-0">
              <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                Définitions importantes et sources officielles
              </h2>
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                {definitions.map((def, dIdx) => (
                  <div
                    key={dIdx}
                    className="bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl p-5 space-y-2 flex flex-col justify-between shadow-xs min-w-0"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <dt className="font-poppins font-bold text-[#0C4A6E] dark:text-white break-words">
                        {def.term}
                      </dt>
                      <dd className="mv-body text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                        {def.definition}
                      </dd>
                    </div>
                    {def.sourceLabel && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                        Source :{' '}
                        {def.sourceUrl ? (
                          <a
                            href={def.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] hover:underline font-medium break-words"
                          >
                            <span>{def.sourceLabel}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="font-medium">{def.sourceLabel}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP : DÉFINITIONS IMPORTANTES & EXEMPLES PRATIQUES (Blanc/Gris)  */}
      {/* ================================================================= */}
      {currentStep.kind === 'definitions_examples' && (
        <div className="space-y-6 min-w-0">
          {definitions.length > 0 && (
            <section className="space-y-4 min-w-0">
              <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                Définitions importantes et sources officielles
              </h2>
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                {definitions.map((def, dIdx) => (
                  <div
                    key={dIdx}
                    className="bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl p-5 space-y-2 flex flex-col justify-between shadow-xs min-w-0"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <dt className="font-poppins font-bold text-[#0C4A6E] dark:text-white break-words">
                        {def.term}
                      </dt>
                      <dd className="mv-body text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                        {def.definition}
                      </dd>
                    </div>
                    {def.sourceLabel && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                        Source :{' '}
                        {def.sourceUrl ? (
                          <a
                            href={def.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] hover:underline font-medium break-words"
                          >
                            <span>{def.sourceLabel}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="font-medium">{def.sourceLabel}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </dl>
            </section>
          )}

          {examples.length > 0 && (
            <section className="space-y-4 min-w-0">
              <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                Exemples pratiques
              </h2>
              <div className="space-y-4 min-w-0">
                {examples.map((ex, eIdx) => (
                  <div
                    key={eIdx}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3 shadow-xs min-w-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white">
                        {ex.title}
                      </h3>
                      <span className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                        {ex.context}
                      </span>
                    </div>
                    <ul className="space-y-2 text-slate-800 dark:text-slate-100">
                      {ex.points.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 min-w-0">
                          <span className="text-[#0369A1] dark:text-[#FACC15] font-bold shrink-0">—</span>
                          <span className="min-w-0 break-words">{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP : ÉTUDES DE CAS & ATELIER PRATIQUE (Cartes Blanc & Gris)     */}
      {/* ================================================================= */}
      {currentStep.kind === 'cases_practice' && (
        <div className="space-y-6 min-w-0">
          {cases.length > 0 && (
            <section className="space-y-4 min-w-0">
              <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                Études de cas
              </h2>
              <div className="space-y-4 min-w-0">
                {cases.map((cs, cIdx) => {
                  const open = Boolean(revealedCaseAnalysis[cIdx]);
                  return (
                    <div
                      key={cIdx}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs min-w-0"
                    >
                      <div className="space-y-1">
                        {cs.caseCode && (
                          <span className="font-mono text-xs uppercase tracking-wider font-bold text-[#0369A1] dark:text-[#FACC15]">
                            {cs.caseCode}
                          </span>
                        )}
                        <h3 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white break-words">
                          {cs.title}
                        </h3>
                      </div>
                      <p className="mv-body leading-relaxed text-slate-800 dark:text-slate-100 max-w-prose break-words">
                        {cs.situation}
                      </p>
                      <div className="space-y-2">
                        <p className="mv-eyebrow text-xs sm:text-sm font-poppins font-bold text-[#0C4A6E] dark:text-slate-200">
                          Questions de discussion
                        </p>
                        <ol className="list-decimal list-inside space-y-1.5 text-slate-800 dark:text-slate-100">
                          {cs.questions.map((q, qIdx) => (
                            <li key={qIdx} className="break-words">
                              {q}
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => setRevealedCaseAnalysis((prev) => ({ ...prev, [cIdx]: !prev[cIdx] }))}
                          className="text-sm font-poppins font-bold text-[#0369A1] dark:text-[#FACC15] underline hover:text-[#0C4A6E]"
                        >
                          {open ? 'Masquer les repères d’analyse' : 'Afficher les repères d’analyse et l’orientation'}
                        </button>
                        {open && (
                          <div className="mt-3 p-4 rounded-xl bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 space-y-2.5">
                            <p className="font-poppins font-semibold text-[#0C4A6E] dark:text-white">
                              Repères d’analyse :
                            </p>
                            <ul className="space-y-1.5 text-slate-800 dark:text-slate-100">
                              {cs.analysisElements.map((el, i) => (
                                <li key={i}>• {el}</li>
                              ))}
                            </ul>
                            <p className="pt-1 font-medium text-[#0369A1] dark:text-emerald-300">
                              Orientation recommandée : {cs.recommendedOrientation}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          {module.moduleNumber === 17 && (
            <section className="bg-white dark:bg-slate-900 border-2 border-[#0369A1] dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <p className="mv-eyebrow text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
                    Outil pratique interactif · Module 17
                  </p>
                  <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white mt-0.5">
                    Grille de vérification d’une proposition migratoire
                  </h2>
                  <p className="mv-body text-slate-700 dark:text-slate-200 mt-1">
                    Remplissez les résultats de vos contrôles gratuits puis téléchargez la fiche en PDF ou Word.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void exportDestinationVerificationWord(m17Draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-[#0C4A6E] dark:text-slate-100 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>Word (.docx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportDestinationVerificationPdf(m17Draft)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-poppins font-bold bg-[#0C4A6E] text-white rounded-xl hover:bg-[#093854]"
                  >
                    <FileDown className="w-4 h-4 text-[#FACC15]" />
                    <span>Télécharger PDF</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Nom du participant / relais</label>
                  <input
                    type="text"
                    value={m17Draft.participantName}
                    onChange={(e) => setM17Draft({ ...m17Draft, participantName: e.target.value })}
                    placeholder="Ex : Awa Koné"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Pays de destination ou de transit annoncé</label>
                  <input
                    type="text"
                    value={m17Draft.targetCountry}
                    onChange={(e) => setM17Draft({ ...m17Draft, targetCountry: e.target.value })}
                    placeholder="Ex : Italie, Espagne, France, Grèce, Tunisie, Maroc, Algérie, Libye, Canada"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">1. Identité de l’émetteur (passeur, rabatteur, agence, proche)</label>
                  <input
                    type="text"
                    value={m17Draft.issuerIdentity}
                    onChange={(e) => setM17Draft({ ...m17Draft, issuerIdentity: e.target.value })}
                    placeholder="Ex : Démarcheur contacté sur WhatsApp / cousin à Milan"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">2. Indicatif téléphone & localisation réelle</label>
                  <input
                    type="text"
                    value={m17Draft.phoneIndicativeMatch}
                    onChange={(e) => setM17Draft({ ...m17Draft, phoneIndicativeMatch: e.target.value })}
                    placeholder="Ex : Numéro +225 alors que l’offre prétend venir de Rome (+39)"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">3. Entreprise ou agence citée</label>
                  <input
                    type="text"
                    value={m17Draft.companyOrAgencyName}
                    onChange={(e) => setM17Draft({ ...m17Draft, companyOrAgencyName: e.target.value })}
                    placeholder="Nom exact figurant sur la lettre ou l’affiche"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">4. Résultat sur le registre légal gratuit</label>
                  <input
                    type="text"
                    value={m17Draft.registryChecked}
                    onChange={(e) => setM17Draft({ ...m17Draft, registryChecked: e.target.value })}
                    placeholder="Ex : Introuvable sur Annuaire Entreprises / Registro Imprese / OpenCorporates / CCIC"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">5. Portail consulaire officiel vérifié</label>
                  <input
                    type="text"
                    value={m17Draft.consularPortalChecked}
                    onChange={(e) => setM17Draft({ ...m17Draft, consularPortalChecked: e.target.value })}
                    placeholder="Ex : Vistoperitalia / France-Visas / Exteriores / Gov.gr / IRCC"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">6. Salaire annoncé vs coût de la vie réel (OIT / Numbeo)</label>
                  <input
                    type="text"
                    value={m17Draft.promisedSalaryVsMarket}
                    onChange={(e) => setM17Draft({ ...m17Draft, promisedSalaryVsMarket: e.target.value })}
                    placeholder="Ex : Promis 3 000 € vs SMIC net réel ~1 300 € et loyer ~650 €"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">7. Frais réclamés, dette de voyage ou retenue de passeport</label>
                  <input
                    type="text"
                    value={m17Draft.upfrontFeesOrPassportRetention}
                    onChange={(e) => setM17Draft({ ...m17Draft, upfrontFeesOrPassportRetention: e.target.value })}
                    placeholder="Ex : Demande de 250 000 FCFA par transfert mobile sous 48h..."
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">8. Signaux d’alarme détectés & 9. Verdict final</label>
                  <textarea
                    rows={2}
                    value={m17Draft.redFlagsDetected}
                    onChange={(e) => setM17Draft({ ...m17Draft, redFlagsDetected: e.target.value })}
                    placeholder="Listez les anomalies repérées (pas d’entretien, adresse @gmail, voie illégale...)"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg mb-2"
                  />
                  <input
                    type="text"
                    value={m17Draft.verdict}
                    onChange={(e) => setM17Draft({ ...m17Draft, verdict: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-semibold text-[#0C4A6E] dark:text-white"
                  />
                </div>
              </div>
            </section>
          )}

          {module.moduleNumber === 18 && (
            <section className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                <div>
                  <p className="mv-eyebrow text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
                    Décryptage méthodique en 7 étapes · Module 18
                  </p>
                  <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white mt-0.5">
                    Les 8 affirmations types d’intermédiaires passées au crible
                  </h2>
                </div>
                <div className="space-y-2.5">
                  {EIGHT_CLAIMS_7_STEPS.map((item, idx) => {
                    const isOpen = openClaimIdx === idx;
                    return (
                      <div key={idx} className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenClaimIdx(isOpen ? null : idx)}
                          className="w-full text-left px-4 py-3 bg-slate-200/90 dark:bg-slate-800 flex items-center justify-between gap-2 font-poppins font-semibold text-sm sm:text-base text-[#0C4A6E] dark:text-white"
                        >
                          <span>{item.claim}</span>
                          <span className="text-xs text-[#0369A1] dark:text-[#FACC15] shrink-0">
                            {isOpen ? 'Réduire' : 'Voir les 7 étapes'}
                          </span>
                        </button>
                        {isOpen && (
                          <ul className="p-4 space-y-1.5 text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
                            {item.steps.map((s, sIdx) => (
                              <li key={sIdx} className="leading-relaxed">
                                {s}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border-2 border-[#0369A1] dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <p className="mv-eyebrow text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
                      Fiche pratique interactive · Module 18
                    </p>
                    <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white mt-0.5">
                      Analyse d’un pays de destination (5 domaines A à E)
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void exportCountryInquiryWord(m18Draft)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-[#0C4A6E] dark:text-slate-100 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCountryInquiryPdf(m18Draft)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-poppins font-bold bg-[#0C4A6E] text-white rounded-xl hover:bg-[#093854]"
                    >
                      <FileDown className="w-4 h-4 text-[#FACC15]" />
                      <span>Télécharger PDF</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Auteur de l’enquête</label>
                    <input
                      type="text"
                      value={m18Draft.participantName}
                      onChange={(e) => setM18Draft({ ...m18Draft, participantName: e.target.value })}
                      placeholder="Nom ou comité local"
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Pays analysé (cible ou transit)</label>
                    <input
                      type="text"
                      value={m18Draft.targetCountry}
                      onChange={(e) => setM18Draft({ ...m18Draft, targetCountry: e.target.value })}
                      placeholder="France, Italie, Espagne, Grèce, Tunisie, Maroc, Algérie, Libye..."
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Domaine A · Entrée et séjour régulier</label>
                    <textarea
                      rows={2}
                      value={m18Draft.domainAEntryStay}
                      onChange={(e) => setM18Draft({ ...m18Draft, domainAEntryStay: e.target.value })}
                      placeholder="Visas requis, biométrie, autorité consulaire compétente..."
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Domaine B · Travail, contrat et rémunération</label>
                    <textarea
                      rows={2}
                      value={m18Draft.domainBWorkContract}
                      onChange={(e) => setM18Draft({ ...m18Draft, domainBWorkContract: e.target.value })}
                      placeholder="Autorisation de travail, salaire minimum net légal, interdiction des frais..."
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Domaine C · Vie quotidienne, logement et santé</label>
                    <textarea
                      rows={2}
                      value={m18Draft.domainCDailyLifeHousing}
                      onChange={(e) => setM18Draft({ ...m18Draft, domainCDailyLifeHousing: e.target.value })}
                      placeholder="Loyer moyen, coût transport/repas, accès aux soins..."
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Domaine D · Risques juridiques, sécurité & transit</label>
                    <textarea
                      rows={2}
                      value={m18Draft.domainDLegalSecurityRisks}
                      onChange={(e) => setM18Draft({ ...m18Draft, domainDLegalSecurityRisks: e.target.value })}
                      placeholder="Conséquences séjour irrégulier, dangers des trajets (Libye, Tunisie, Algérie, Maroc)..."
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Domaine E · Voies de protection, recours et contacts utiles</label>
                    <textarea
                      rows={2}
                      value={m18Draft.domainEProtectionRecourse}
                      onChange={(e) => setM18Draft({ ...m18Draft, domainEProtectionRecourse: e.target.value })}
                      placeholder="Ambassade/consulat d’origine, OIM, HCR, 112 (UE) / 911, aide juridique gratuite..."
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Sources officielles consultées</label>
                    <input
                      type="text"
                      value={m18Draft.sourcesConsulted}
                      onChange={(e) => setM18Draft({ ...m18Draft, sourcesConsulted: e.target.value })}
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0C4A6E] dark:text-slate-200 mb-1">Conclusion citoyenne de vigilance</label>
                    <input
                      type="text"
                      value={m18Draft.conclusionSummary}
                      onChange={(e) => setM18Draft({ ...m18Draft, conclusionSummary: e.target.value })}
                      placeholder="Synthèse claire à partager au candidat ou à la famille"
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100">
                  <p className="mv-body">
                    Avertissement obligatoire : Cette enquête est un outil d’orientation citoyenne et de prévention. Elle ne remplace pas un conseil juridique officiel ni les décisions des services consulaires ou gouvernementaux compétents.
                  </p>
                </div>
              </div>
            </section>
          )}

          {embeddedStation && (
            <ToolsPracticeLab
              mode="embedded"
              initialStation={embeddedStation}
              allowedStations={[embeddedStation]}
              moduleContextNumber={module.moduleNumber}
            />
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* FINAL STEP : ILLUSTRATION, POINTS ESSENTIELS & RESSOURCES         */}
      {/* ================================================================= */}
      {currentStep.kind === 'takeaways_resources' && (
        <div className="space-y-6 min-w-0">
          {module.moduleNumber === 10 && onOpenLab && (
            <section className="bg-[#0C4A6E] text-white border border-[#0369A1] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
              <div className="space-y-1 min-w-0">
                <p className="mv-eyebrow text-xs font-poppins font-bold text-[#FACC15]">
                  Suite directe des modules sur les outils (Modules 8, 9 et 10)
                </p>
                <h2 className="mv-subtitle font-poppins font-bold text-white">
                  Passer au Laboratoire pratique complet (7 ateliers interactifs)
                </h2>
                <p className="mv-body font-opensans text-sky-100 leading-relaxed">
                  Testez vos fichiers, messages et liens pour repérer chaque indice avec recherche directe en ligne, puis passez à la Séquence 4.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenLab('file_text')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-xl hover:bg-[#EAB308] shrink-0"
              >
                <span>Ouvrir le Laboratoire pratique</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>
          )}

          <section className="space-y-3 min-w-0">
            <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
              Illustration de référence
            </h2>
            <figure className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-slate-100 dark:bg-slate-800">
                <img
                  src={illustration.src}
                  alt={illustration.alt}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[380px] object-cover"
                />
              </div>
              <figcaption className="px-5 py-3 text-xs sm:text-sm font-opensans italic text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900">
                Fig. Module {module.moduleNumber} — {module.illustrationCaption}
              </figcaption>
            </figure>
          </section>

          {/* Points essentiels à retenir — Distinct Darker Gray Box */}
          <section className="bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-3 shadow-xs min-w-0">
            <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-[#FACC15]">
              Points essentiels à retenir
            </h2>
            <ul className="space-y-2.5 text-slate-800 dark:text-slate-100">
              {module.keyTakeaways.map((kt, kIdx) => (
                <li key={kIdx} className="flex items-start gap-2.5 leading-relaxed min-w-0">
                  <Check className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15] shrink-0 mt-1" />
                  <span className="min-w-0 break-words">{kt}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="mv-subtitle font-poppins font-bold text-[#0C4A6E] dark:text-white">
                Ressources documentaires associées
              </h2>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
              >
                <BookOpen className="w-4 h-4" />
                <span>Ouvrir guides & audios</span>
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {matchedResources.length > 0 ? (
                matchedResources.map((res) => (
                  <div key={res.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="font-poppins font-semibold text-[#0C4A6E] dark:text-white break-words">
                        {res.title}
                      </p>
                      <p className="mv-body text-slate-700 dark:text-slate-300 break-words">{res.summary}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {res.downloadUrl && (
                        <a
                          href={res.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>Fichier original</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void exportTrainingResourcePdf(res)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm font-semibold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#093854]"
                      >
                        <FileDown className="w-3.5 h-3.5 text-[#FACC15]" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void exportTrainingResourceWord(res)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-700 text-[#0C4A6E] dark:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Word</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="mv-body text-slate-500 py-2">
                  Supports cités : {module.resourceLabels.join(' · ')}
                </p>
              )}
            </div>

            {extractedSources.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 min-w-0">
                <p className="mv-eyebrow font-poppins text-xs sm:text-sm font-bold text-[#0C4A6E] dark:text-slate-200">
                  Ressources officielles et sources en ligne du module
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {extractedSources.map((src, idx) => (
                    <div key={idx} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] uppercase text-slate-500 mr-2">
                          {src.sourceType === 'moteur_recherche'
                            ? 'Moteur de recherche'
                            : src.sourceType === 'ressource_en_ligne'
                            ? 'Ressource en ligne'
                            : 'Fichier importé'}
                        </span>
                        <span className="font-semibold text-[#0C4A6E] dark:text-slate-100">{src.title}</span>
                        {src.excerpt && (
                          <p className="mv-body text-slate-600 dark:text-slate-400 mt-0.5">{src.excerpt}</p>
                        )}
                      </div>
                      {src.uri && (
                        <a
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs sm:text-sm text-[#0369A1] dark:text-[#FACC15] font-semibold hover:underline shrink-0"
                        >
                          <span>Consulter</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* NAVIGATION ÉTAPE PAR ÉTAPE : PRÉCÉDENT (GAUCHE) / SUIVANT (DROITE) */}
      {/* ================================================================= */}
      <nav
        aria-label="Navigation étape par étape du module"
        className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3"
      >
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-row sm:items-stretch sm:justify-between sm:gap-4">
          {/* LEFT BUTTON: Précédent (always left side) */}
          {prevStep ? (
            <button
              type="button"
              onClick={() => goToStep(safeStepIndex - 1)}
              className="inline-flex items-center justify-start gap-2 px-3 sm:px-4 py-3 min-h-[48px] text-left border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-0 sm:max-w-[46%]"
            >
              <ArrowLeft className="w-4 h-4 text-[#0C4A6E] dark:text-slate-300 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] sm:text-[11px] font-poppins uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Précédent
                </span>
                <span className="block text-xs sm:text-sm font-poppins font-semibold text-[#0C4A6E] dark:text-white truncate">
                  {truncateLabel(prevStep.shortTitle, 28)}
                </span>
              </span>
            </button>
          ) : prevModule ? (
            <button
              type="button"
              onClick={() => onSelectModule(prevModule.id)}
              className="inline-flex items-center justify-start gap-2 px-3 sm:px-4 py-3 min-h-[48px] text-left border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-0 sm:max-w-[46%]"
            >
              <ArrowLeft className="w-4 h-4 text-[#0C4A6E] dark:text-slate-300 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] sm:text-[11px] font-poppins uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Module précédent
                </span>
                <span className="block text-xs sm:text-sm font-poppins font-semibold text-[#0C4A6E] dark:text-white truncate">
                  {`M${prevModule.moduleNumber} · ${truncateLabel(prevModule.title, 24)}`}
                </span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onBackToDays(module.dayNumber)}
              className="inline-flex items-center justify-start gap-2 px-3 sm:px-4 py-3 min-h-[48px] text-xs sm:text-sm font-poppins font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0C4A6E] dark:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 min-w-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="truncate">Séquences</span>
            </button>
          )}

          {/* RIGHT BUTTON: Suivant (always right side) */}
          {nextStep ? (
            <button
              type="button"
              onClick={() => goToStep(safeStepIndex + 1)}
              className="inline-flex items-center justify-end gap-2 px-3 sm:px-5 py-3 min-h-[48px] text-right bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-xl shadow-xs transition-colors min-w-0 sm:max-w-[48%]"
            >
              <span className="min-w-0 flex-1 text-right">
                <span className="block text-[10px] sm:text-[11px] font-poppins uppercase tracking-wider text-[#FACC15]">
                  Suivant
                </span>
                <span className="block text-xs sm:text-sm font-poppins font-bold truncate">
                  {truncateLabel(nextStep.shortTitle, 28)}
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#FACC15] shrink-0" />
            </button>
          ) : nextModule ? (
            <button
              type="button"
              onClick={handleFinishLastStep}
              className="inline-flex items-center justify-end gap-2 px-3 sm:px-5 py-3 min-h-[48px] text-right bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-xl shadow-xs transition-colors min-w-0 sm:max-w-[48%]"
            >
              <span className="min-w-0 flex-1 text-right">
                <span className="block text-[10px] sm:text-[11px] font-poppins uppercase tracking-wider font-bold text-[#FACC15]">
                  Module suivant
                </span>
                <span className="block text-xs sm:text-sm font-poppins font-extrabold truncate">
                  {`M${nextModule.moduleNumber} · ${truncateLabel(nextModule.title, 24)}`}
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#FACC15] shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishLastStep}
              className="inline-flex items-center justify-end gap-2 px-3 sm:px-5 py-3 min-h-[48px] text-right text-xs sm:text-sm font-poppins font-bold bg-[#FACC15] hover:bg-[#EAB308] text-[#0C4A6E] rounded-xl shadow-sm transition-colors min-w-0"
            >
              <span className="min-w-0 flex-1 text-right truncate">
                {completedModules.includes(module.moduleNumber)
                  ? 'Badge & Certificat'
                  : 'Terminer & Certificat'}
              </span>
              <Award className="w-4 h-4 shrink-0 text-[#0C4A6E]" />
            </button>
          )}
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onBackToDays(module.dayNumber)}
            className="inline-flex items-center gap-1.5 text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Vue d’ensemble des séquences & modules</span>
          </button>
        </div>
      </nav>
    </article>
  );
};
