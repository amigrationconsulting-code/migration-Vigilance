import React, { useEffect, useMemo, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSearch,
  FileText,
  Globe,
  Link2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  QrCode,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { ExtractedVerificationEntities, LabStationId } from '../../types/domain';
import { parseUploadedDocumentFile } from '../../services/documentParserService';
import { extractDeterministicEntities, mergeExtractedEntities } from '../../utils/entityExtractor';
import { validateAnalysisRelevance } from '../../utils/relevanceValidator';

interface ToolsPracticeLabProps {
  mode?: 'full' | 'embedded';
  initialStation?: LabStationId;
  allowedStations?: LabStationId[];
  moduleContextNumber?: number;
  onOpenFullLab?: (station?: LabStationId) => void;
}

interface UrlInspectionResult {
  valid: boolean;
  normalizedUrl: string;
  protocol: string;
  hostname: string;
  rootDomain: string;
  path: string;
  status: 'officiel' | 'suspect' | 'attention' | 'invalide';
  headline: string;
  findings: Array<{ ok: boolean; text: string }>;
  safeBrowsingUrl: string;
  googleSearchUrl: string;
  factCheckUrl: string;
}

const OFFICIAL_DOMAIN_SUFFIXES = [
  '.gouv.fr',
  '.esteri.it',
  '.gob.es',
  '.gov.gr',
  '.gc.ca',
  '.canada.ca',
  '.gouv.qc.ca',
  '.europa.eu',
  '.economy.gov.ae',
  '.mohre.gov.ae',
  '.iom.int',
  '.ilo.org',
  '.unhcr.org',
  '.unodc.org',
  '.unesco.org',
  '.un.org',
  'college-ic.ca',
  'registroimprese.it',
  'infogreffe.fr',
  'opencorporates.com',
  'businessportal.gr',
];

const RISKY_TLDS = ['.xyz', '.top', '.click', '.loan', '.tk', '.ml', '.ga', '.cf', '.gq', '.online', '.site', '.club', '.buzz', '.info'];
const DECEPTIVE_KEYWORDS = ['visa', 'france', 'canada', 'italie', 'espagne', 'ambassade', 'embassy', 'consulat', 'bourse', 'travail', 'rapide', 'express', 'officiel', 'immigration'];

function extractRootDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return hostname.toLowerCase();
  const lastTwo = parts.slice(-2).join('.');
  const multiPartTlds = ['gouv.fr', 'gc.ca', 'gob.es', 'gov.gr', 'gouv.qc.ca', 'gov.ae', 'co.uk', 'org.uk', 'com.au'];
  if (multiPartTlds.includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function inspectUrlValue(rawInput: string): UrlInspectionResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      protocol: '',
      hostname: '',
      rootDomain: '',
      path: '',
      status: 'invalide',
      headline: 'Collez une adresse web complète pour lancer l’inspection.',
      findings: [],
      safeBrowsingUrl: 'https://transparencyreport.google.com/safe-browsing/search',
      googleSearchUrl: 'https://www.google.com/',
      factCheckUrl: 'https://toolbox.google.com/factcheck/explorer',
    };
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    const hostname = parsed.hostname.toLowerCase();
    const rootDomain = extractRootDomain(hostname);
    const isHttps = parsed.protocol === 'https:';
    const isOfficial = OFFICIAL_DOMAIN_SUFFIXES.some(
      (suffix) => hostname === suffix.replace(/^\./, '') || hostname.endsWith(suffix)
    );
    const hasRiskyTld = RISKY_TLDS.some((tld) => hostname.endsWith(tld));
    const hasPunycode = hostname.includes('xn--');
    const subdomainPart = hostname.slice(0, Math.max(0, hostname.length - rootDomain.length)).replace(/\.$/, '');
    const subdomainHasOfficialTrap =
      !isOfficial &&
      (subdomainPart.includes('gouv') ||
        subdomainPart.includes('france-visas') ||
        subdomainPart.includes('ambassade') ||
        subdomainPart.includes('canada') ||
        subdomainPart.includes('esteri'));
    const hasDeceptiveHyphens = !isOfficial && (rootDomain.split('-').length >= 3 || DECEPTIVE_KEYWORDS.filter((k) => rootDomain.includes(k)).length >= 2);

    const findings: Array<{ ok: boolean; text: string }> = [
      {
        ok: isHttps,
        text: isHttps
          ? 'Protocole HTTPS présent (connexion chiffrée, mais cela ne prouve jamais à lui seul que le site est honnête).'
          : 'Absence de chiffrement HTTPS (http://) : danger élevé en cas d’envoi de données ou documents.',
      },
      {
        ok: isOfficial,
        text: isOfficial
          ? `Domaine principal officiel vérifié : « ${rootDomain} » correspond à un portail institutionnel ou registre public reconnu.`
          : `Domaine principal « ${rootDomain} » non reconnu comme portail gouvernemental, consulaire ou registre public officiel.`,
      },
    ];

    if (subdomainHasOfficialTrap) {
      findings.push({
        ok: false,
        text: `Piège de sous-domaine détecté : « ${subdomainPart} » imite un nom officiel devant un autre domaine (« ${rootDomain} »).`,
      });
    }
    if (hasRiskyTld) {
      findings.push({
        ok: false,
        text: `Extension souvent utilisée par des sites jetables ou frauduleux (${RISKY_TLDS.find((t) => hostname.endsWith(t))}).`,
      });
    }
    if (hasDeceptiveHyphens) {
      findings.push({
        ok: false,
        text: `Nom de domaine composé de plusieurs mots-clés attractifs et tirets (« ${rootDomain} »), typique des faux portails de visas ou bourses.`,
      });
    }
    if (hasPunycode) {
      findings.push({
        ok: false,
        text: 'Caractères spéciaux internationaux (xn--) : risque d’usurpation visuelle d’un vrai site.',
      });
    }

    let status: UrlInspectionResult['status'] = 'attention';
    let headline = 'Domaine non institutionnel — Vérifiez sur Safe Browsing et les registres avant toute démarche.';
    if (isOfficial && isHttps && !subdomainHasOfficialTrap && !hasPunycode) {
      status = 'officiel';
      headline = `Domaine public ou institutionnel authentifié (${rootDomain}).`;
    } else if (!isHttps || subdomainHasOfficialTrap || hasRiskyTld || hasDeceptiveHyphens || hasPunycode) {
      status = 'suspect';
      headline = 'Signaux d’alerte élevés détectés — Ne versez aucun frais et ne transmettez pas votre passeport.';
    }

    return {
      valid: true,
      normalizedUrl: parsed.href,
      protocol: parsed.protocol.replace(':', '').toUpperCase(),
      hostname,
      rootDomain,
      path: parsed.pathname || '/',
      status,
      headline,
      findings,
      safeBrowsingUrl: `https://transparencyreport.google.com/safe-browsing/search?url=${encodeURIComponent(parsed.href)}`,
      googleSearchUrl: `https://www.google.com/search?q=${encodeURIComponent(`"${rootDomain}" arnaque OU avis OU officiel`)}`,
      factCheckUrl: `https://toolbox.google.com/factcheck/explorer/search/${encodeURIComponent(rootDomain)}`,
    };
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      protocol: '',
      hostname: '',
      rootDomain: '',
      path: '',
      status: 'invalide',
      headline: 'Adresse web invalide. Exemple attendu : https://france-visas.gouv.fr/',
      findings: [],
      safeBrowsingUrl: 'https://transparencyreport.google.com/safe-browsing/search',
      googleSearchUrl: 'https://www.google.com/',
      factCheckUrl: 'https://toolbox.google.com/factcheck/explorer',
    };
  }
}

const COUNTRY_CALLING_CODES: Array<{
  country: string;
  prefixes: string[];
  label: string;
}> = [
  { country: 'France', prefixes: ['+33', '0033'], label: 'France (+33)' },
  { country: 'Italie', prefixes: ['+39', '0039'], label: 'Italie (+39)' },
  { country: 'Espagne', prefixes: ['+34', '0034'], label: 'Espagne (+34)' },
  { country: 'Grèce', prefixes: ['+30', '0030'], label: 'Grèce (+30)' },
  { country: 'Canada / États-Unis', prefixes: ['+1', '001'], label: 'Canada / États-Unis (+1)' },
  { country: 'Émirats arabes unis', prefixes: ['+971', '00971'], label: 'Émirats arabes unis (+971)' },
  { country: 'Arabie saoudite', prefixes: ['+966', '00966'], label: 'Arabie saoudite (+966)' },
  { country: 'Qatar', prefixes: ['+974', '00974'], label: 'Qatar (+974)' },
  { country: 'Tunisie', prefixes: ['+216', '00216'], label: 'Tunisie (+216)' },
  { country: 'Maroc', prefixes: ['+212', '00212'], label: 'Maroc (+212)' },
  { country: 'Algérie', prefixes: ['+213', '00213'], label: 'Algérie (+213)' },
  { country: 'Libye', prefixes: ['+218', '00218'], label: 'Libye (+218)' },
  { country: 'Côte d’Ivoire', prefixes: ['+225', '00225'], label: 'Côte d’Ivoire (+225)' },
  { country: 'Sénégal', prefixes: ['+221', '00221'], label: 'Sénégal (+221)' },
  { country: 'Cameroun', prefixes: ['+237', '00237'], label: 'Cameroun (+237)' },
  { country: 'Mali', prefixes: ['+223', '00223'], label: 'Mali (+223)' },
  { country: 'Burkina Faso', prefixes: ['+226', '00226'], label: 'Burkina Faso (+226)' },
  { country: 'Guinée', prefixes: ['+224', '00224'], label: 'Guinée (+224)' },
  { country: 'Togo', prefixes: ['+228', '00228'], label: 'Togo (+228)' },
  { country: 'Bénin', prefixes: ['+229', '00229'], label: 'Bénin (+229)' },
  { country: 'RDC', prefixes: ['+243', '00243'], label: 'RD Congo (+243)' },
];

const FREE_WEBMAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'yahoo.fr',
  'yahoo.com',
  'hotmail.com',
  'hotmail.fr',
  'outlook.com',
  'outlook.fr',
  'live.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'gmx.com',
  'yandex.com',
  'mail.ru',
];

interface CountryEconomicBenchmark {
  id: string;
  name: string;
  currency: string;
  minNetMonthly: number;
  typicalEntryNetLow: number;
  typicalEntryNetHigh: number;
  avgRoomOrStudioRent: number;
  avgLivingAndTransport: number;
  legalNote: string;
  consularUrl: string;
  consularLabel: string;
}

const COUNTRY_BENCHMARKS: CountryEconomicBenchmark[] = [
  {
    id: 'france',
    name: 'France',
    currency: '€',
    minNetMonthly: 1426,
    typicalEntryNetLow: 1400,
    typicalEntryNetHigh: 1650,
    avgRoomOrStudioRent: 620,
    avgLivingAndTransport: 430,
    legalNote: 'Visa de travail obligatoire avant départ (France-Visas). Un visa touriste 90 jours interdit tout emploi salarié.',
    consularUrl: 'https://france-visas.gouv.fr/',
    consularLabel: 'France-Visas (officiel)',
  },
  {
    id: 'italie',
    name: 'Italie',
    currency: '€',
    minNetMonthly: 1150,
    typicalEntryNetLow: 1100,
    typicalEntryNetHigh: 1450,
    avgRoomOrStudioRent: 520,
    avgLivingAndTransport: 380,
    legalNote: 'Entrée de travail encadrée par les quotas officiels (Decreto Flussi / Nulla Osta). Vigilance élevée contre le caporalato agricole.',
    consularUrl: 'https://vistoperitalia.esteri.it/',
    consularLabel: 'Vistoperitalia (officiel)',
  },
  {
    id: 'espagne',
    name: 'Espagne',
    currency: '€',
    minNetMonthly: 1184,
    typicalEntryNetLow: 1150,
    typicalEntryNetHigh: 1450,
    avgRoomOrStudioRent: 540,
    avgLivingAndTransport: 370,
    legalNote: 'Contrat préalable et visa de travail obligatoires. Aucune régularisation automatique après 6 mois.',
    consularUrl: 'https://www.exteriores.gob.es/',
    consularLabel: 'Exteriores España (officiel)',
  },
  {
    id: 'grece',
    name: 'Grèce',
    currency: '€',
    minNetMonthly: 830,
    typicalEntryNetLow: 830,
    typicalEntryNetHigh: 1150,
    avgRoomOrStudioRent: 420,
    avgLivingAndTransport: 320,
    legalNote: 'Autorisation de travail préalable exigée auprès des autorités grecques (Gov.gr) avant embarquement.',
    consularUrl: 'https://www.gov.gr/',
    consularLabel: 'Gov.gr (officiel)',
  },
  {
    id: 'canada',
    name: 'Canada',
    currency: 'CAD',
    minNetMonthly: 2250,
    typicalEntryNetLow: 2200,
    typicalEntryNetHigh: 2900,
    avgRoomOrStudioRent: 1150,
    avgLivingAndTransport: 650,
    legalNote: 'Seul IRCC (canada.ca) traite les permis après biométrie officielle ; tout conseiller payant doit figurer au CCIC.',
    consularUrl: 'https://www.canada.ca/fr/services/immigration-citoyennete.html',
    consularLabel: 'IRCC Canada (officiel)',
  },
  {
    id: 'eau',
    name: 'Émirats arabes unis (Golfe)',
    currency: '€ (équiv.)',
    minNetMonthly: 650,
    typicalEntryNetLow: 600,
    typicalEntryNetHigh: 1100,
    avgRoomOrStudioRent: 480,
    avgLivingAndTransport: 280,
    legalNote: 'Interdiction de travailler avec un visa visiteur. La confiscation du passeport est illégale selon les normes OIT et MOHRE.',
    consularUrl: 'https://www.mohre.gov.ae/',
    consularLabel: 'MOHRE Émirats (officiel)',
  },
  {
    id: 'tunisie',
    name: 'Tunisie (Pays de transit / séjour)',
    currency: '€ (équiv.)',
    minNetMonthly: 180,
    typicalEntryNetLow: 170,
    typicalEntryNetHigh: 320,
    avgRoomOrStudioRent: 160,
    avgLivingAndTransport: 120,
    legalNote: 'Aucune traversée maritime organisée n’est légale vers l’Europe ; risques élevés de blocage, fraude et détresse.',
    consularUrl: 'https://missingmigrants.iom.int/fr',
    consularLabel: 'OIM Missing Migrants',
  },
  {
    id: 'maroc',
    name: 'Maroc (Pays de transit / séjour)',
    currency: '€ (équiv.)',
    minNetMonthly: 290,
    typicalEntryNetLow: 270,
    typicalEntryNetHigh: 450,
    avgRoomOrStudioRent: 210,
    avgLivingAndTransport: 150,
    legalNote: 'Séjour et travail soumis à contrat visé par les autorités ; méfiez-vous des promesses de passage maritime vers l’Espagne.',
    consularUrl: 'https://www.iom.int/fr',
    consularLabel: 'OIM (Portail officiel)',
  },
];

const OFFICIAL_TOOL_DIRECTORY: Array<{
  category: string;
  description: string;
  items: Array<{ name: string; purpose: string; url: string }>;
}> = [
  {
    category: '1. Outils Google & Vérification numérique',
    description: 'Accessibles depuis n’importe quel smartphone sans compte payant.',
    items: [
      { name: 'Google Recherche', purpose: 'Rechercher une agence entre guillemets + "arnaque" ou "officiel"', url: 'https://www.google.com/' },
      { name: 'Google Lens', purpose: 'Vérifier si une photo de chantier, bureau ou visa a été volée', url: 'https://lens.google/' },
      { name: 'Google Maps', purpose: 'Contrôler physiquement l’adresse d’un employeur ou d’une école', url: 'https://maps.google.com/' },
      { name: 'Google Safe Browsing', purpose: 'Analyser si un lien web suspect est signalé dangereux', url: 'https://transparencyreport.google.com/safe-browsing/search' },
      { name: 'Google Fact Check Explorer', purpose: 'Consulter les démentis de rumeurs virales (bourses, visas gratuits)', url: 'https://toolbox.google.com/factcheck/explorer' },
      { name: 'Google Gemini (gratuit)', purpose: 'Traduire ou analyser un texte anonymisé avant vérification officielle', url: 'https://gemini.google.com/' },
      { name: 'ChatGPT (gratuit)', purpose: 'Relire un contrat anonymisé et lister des questions au recruteur', url: 'https://chatgpt.com/' },
    ],
  },
  {
    category: '2. Registres publics officiels des entreprises et conseillers',
    description: 'Vérifier gratuitement qu’une entreprise ou agence existe légalement.',
    items: [
      { name: 'OpenCorporates (Monde)', purpose: 'Base internationale gratuite de sociétés (140+ pays)', url: 'https://opencorporates.com/' },
      { name: 'Annuaire des Entreprises (France)', purpose: 'Vérifier SIREN/SIRET, dirigeant et activité en France', url: 'https://annuaire-entreprises.data.gouv.fr/' },
      { name: 'Infogreffe (France)', purpose: 'Immatriculation officielle au registre du commerce français', url: 'https://www.infogreffe.fr/' },
      { name: 'Registro Imprese (Italie)', purpose: 'Registre officiel des chambres de commerce italiennes', url: 'https://www.registroimprese.it/' },
      { name: 'Portail européen e-Justice', purpose: 'Accès centralisé aux registres des entreprises de l’UE', url: 'https://e-justice.europa.eu/' },
      { name: 'VIES TVA (Commission UE)', purpose: 'Contrôler un numéro de TVA intracommunautaire déclaré', url: 'https://ec.europa.eu/taxation_customs/vies/' },
      { name: 'BOE & Registre Espagne', purpose: 'Publications officielles et conventions collectives en Espagne', url: 'https://www.boe.es/' },
      { name: 'GEMI Business Portal (Grèce)', purpose: 'Registre public officiel des sociétés en Grèce', url: 'https://www.businessportal.gr/' },
      { name: 'Corporations Canada', purpose: 'Registre fédéral des sociétés constituées au Canada', url: 'https://ised-isde.gc.ca/' },
      { name: 'Registraire des entreprises (Québec)', purpose: 'Vérifier gratuitement toute société annoncée au Québec', url: 'https://www.registreentreprises.gouv.qc.ca/' },
      { name: 'CCIC / CICC (Canada)', purpose: 'Vérifier si un consultant en immigration canadien est légalement agréé', url: 'https://college-ic.ca/' },
      { name: 'UAE National Economic Register', purpose: 'Registre économique officiel des Émirats arabes unis', url: 'https://ner.economy.gov.ae/' },
      { name: 'MOHRE Émirats arabes unis', purpose: 'Vérification des contrats et droits des travailleurs aux EAU', url: 'https://www.mohre.gov.ae/' },
    ],
  },
  {
    category: '3. Portails consulaires & immigration légale (Zéro intermédiaire)',
    description: 'Sites gouvernementaux officiels publiant tarifs, délais et démarches gratuites.',
    items: [
      { name: 'Portail UE Immigration légale', purpose: 'Règles d’entrée et de travail dans les 27 États membres', url: 'https://immigration-portal.ec.europa.eu/' },
      { name: 'France-Visas', purpose: 'Portail officiel unique pour les demandes de visa en France', url: 'https://france-visas.gouv.fr/' },
      { name: 'Vistoperitalia', purpose: 'Ministère italien des Affaires étrangères — Conditions de visa', url: 'https://vistoperitalia.esteri.it/' },
      { name: 'Exteriores España', purpose: 'Ministère espagnol — Procédures officielles et consulats', url: 'https://www.exteriores.gob.es/' },
      { name: 'Gov.gr (Grèce)', purpose: 'Services publics et démarches administratives officielles en Grèce', url: 'https://www.gov.gr/' },
      { name: 'IRCC — Gouvernement du Canada', purpose: 'Portail fédéral officiel des visas, permis d’études et travail', url: 'https://www.canada.ca/fr/services/immigration-citoyennete.html' },
      { name: 'Campus France', purpose: 'Procédure officielle pour étudier en France sans intermédiaire douteux', url: 'https://www.campusfrance.org/fr' },
    ],
  },
  {
    category: '4. Protection, données économiques & prévention des risques',
    description: 'Sources de référence OIM, OIT, HCR, ONUDC et coût de la vie.',
    items: [
      { name: 'OIM — Organisation internationale pour les migrations', purpose: 'Chiffres fiables, réintégration et assistance aux migrants', url: 'https://www.iom.int/fr' },
      { name: 'OIM — Projet Missing Migrants', purpose: 'Suivi public des dangers mortels sur les routes irrégulières', url: 'https://missingmigrants.iom.int/fr' },
      { name: 'OIT — Indicateurs du travail forcé', purpose: 'Les 11 indicateurs officiels et directives recrutement équitable', url: 'https://www.ilo.org/fr/publications/les-indicateurs-du-travail-force-de-loit' },
      { name: 'OIM IRIS — Recrutement éthique', purpose: 'Standards internationaux contre les frais de recrutement abusifs', url: 'https://iris.iom.int/' },
      { name: 'HCR (UNHCR)', purpose: 'Droits des réfugiés et procédures réelles de demande d’asile', url: 'https://www.unhcr.org/fr' },
      { name: 'ONUDC (UNODC)', purpose: 'Textes des Protocoles de Palerme (Traite vs Trafic illicite)', url: 'https://www.unodc.org/' },
      { name: 'Eurostat (Union européenne)', purpose: 'Statistiques officielles d’emploi et salaires en Europe', url: 'https://ec.europa.eu/eurostat' },
      { name: 'Numbeo — Coût de la vie', purpose: 'Comparer loyer, nourriture et transport dans chaque ville', url: 'https://www.numbeo.com/cost-of-living/' },
    ],
  },
];

const PROPOSAL_CATEGORIES = [
  'Toutes catégories',
  'Offre d’emploi / Recrutement',
  'Visa / Consulat',
  'Bourse d’étude',
  'Lettre d’invitation / Hébergement',
  'Paiement / Reçu / Billet',
  'Agence / Intermédiaire',
  'Message WhatsApp / Réseau social',
];

const PROPOSAL_INDICATOR_OPTIONS = [
  'Frais demandés / Argent',
  'Visa garanti / Sans entretien',
  'E-mail / Site suspect',
  'Téléphone / Indicatif',
  'Entreprise / Adresse',
  'Passeport / Papiers',
  'Urgence / Pression',
];

function detectProposalWarningSignals(text: string): string[] {
  const t = (text || '').toLowerCase();
  if (!t.trim()) return [];
  const signals: string[] = [];
  if (/(fcfa|mobile money|wave|orange money|mtn|western union|moneygram|ria|frais de dossier|caution|payer avant|envoyer \d)/i.test(t)) {
    signals.push('Demande d’argent ou transfert rapide avant départ (risque élevé d’arnaque ou de dette)');
  }
  if (/(visa\s*(100%|garanti|assur[ée]|rapide|sans refus)|sans entretien|visa touriste.*travailler|transform.*visa)/i.test(t)) {
    signals.push('Promesse de visa garanti, sans entretien ou transformation illégale de visa touriste');
  }
  if (/(passeport gard|garder.*passeport|confisqu|confier.*passeport|retenir.*passeport)/i.test(t)) {
    signals.push('Mention de rétention ou confiscation du passeport (indicateur grave OIT)');
  }
  if (/(@gmail\.com|@yahoo\.|@hotmail\.com)/i.test(t) && /(consulat|ambassade|minist[èe]re|visa|immigration|cabinet|agence|groupe)/i.test(t)) {
    signals.push('Messagerie grand public (@gmail / @yahoo) utilisée à la place d’un domaine officiel');
  }
  if (/(urgent|24h|48h|72h|avant vendredi|avant jeudi|derni[èe]re place|immediat|immédiat)/i.test(t)) {
    signals.push('Pression temporelle et urgence artificielle pour empêcher de vérifier');
  }
  if (/(rembours|dette|retenu sur.*salaire|avance.*billet)/i.test(t)) {
    signals.push('Mécanisme de dette de voyage ou de remboursement bloqué sur le salaire');
  }
  return signals;
}

export const ToolsPracticeLab: React.FC<ToolsPracticeLabProps> = ({
  mode = 'full',
  initialStation = 'file_text',
  allowedStations,
  moduleContextNumber,
  onOpenFullLab,
}) => {
  const effectiveAllowed = useMemo<LabStationId[] | null>(() => {
    if (mode !== 'embedded') return null;
    if (allowedStations && allowedStations.length > 0) return allowedStations;
    return [initialStation];
  }, [mode, allowedStations, initialStation]);

  const [activeStation, setActiveStation] = useState<LabStationId>(
    effectiveAllowed ? effectiveAllowed[0] : initialStation
  );

  useEffect(() => {
    if (effectiveAllowed) {
      if (!effectiveAllowed.includes(initialStation)) {
        setActiveStation(effectiveAllowed[0]);
      } else {
        setActiveStation(initialStation);
      }
    } else {
      setActiveStation(initialStation);
    }
  }, [initialStation, effectiveAllowed]);

  // Station 0 (file_text): Proposal, File & Text Analyzer (clues across all categories + direct online search)
  const [proposalTitle, setProposalTitle] = useState<string>('Offre d’emploi logistique Montréal');
  const [proposalCategory, setProposalCategory] = useState<string>('Toutes catégories');
  const [selectedIndicators, setSelectedIndicators] = useState<string[]>([
    'Frais demandés / Argent',
    'E-mail / Site suspect',
    'Entreprise / Adresse',
  ]);
  const [proposalText, setProposalText] = useState<string>(
    'DOCUMENT D’EXEMPLE — « Groupe Logistique Atlantique »\nObjet : Confirmation d’embauche immédiate à Montréal (Canada) — Réf. Contrat : CAN-2026-884.\nSalaire proposé : 3 400 € nets / mois sans entretien. Pour activer votre visa en 72 heures, envoyez 185 000 FCFA par Wave ou Orange Money au responsable M. Kouassi (+225 07 88 12 34 56) avant jeudi 16h.\nContact : recrutement.canada.rapide2026@gmail.com | Site : https://visa-canada-rapide2026.xyz/dossier\nAdresse déclarée : 12 Rue Principale, Zone Nord, Montréal.'
  );
  const [proposalUrl, setProposalUrl] = useState<string>('');
  const [proposalFileName, setProposalFileName] = useState<string | null>(null);
  const [proposalInlineFile, setProposalInlineFile] = useState<{ mimeType: string; base64Data: string } | undefined>(undefined);
  const [proposalBusy, setProposalBusy] = useState(false);
  const [proposalRejectionError, setProposalRejectionError] = useState<string | null>(null);
  const [proposalResult, setProposalResult] = useState<{
    entities: ExtractedVerificationEntities;
    warningSignals: string[];
    simpleSummary: string;
    analyzedAt: string;
  } | null>(null);
  const [clueVerdicts, setClueVerdicts] = useState<Record<string, 'authentique' | 'suspect' | 'a_verifier'>>({});

  // Station 1: URL Inspector
  const [urlInput, setUrlInput] = useState<string>('https://visa-france-rapide-2026.xyz/dossier-urgent');
  const urlInspection = useMemo(() => inspectUrlValue(urlInput), [urlInput]);

  // Station 2: Phone + Email + PII Anonymizer
  const [phoneInput, setPhoneInput] = useState<string>('+225 07 88 12 34 56');
  const [declaredPhoneCountry, setDeclaredPhoneCountry] = useState<string>('Italie');
  const [emailInput, setEmailInput] = useState<string>('recrutement.milan.urgent2026@gmail.com');
  const [emailHeaderInput, setEmailHeaderInput] = useState<string>(
    'From: Consulat Visa Service <recrutement.milan.urgent2026@gmail.com>\nReturn-Path: <bounce-promo99@sendgrid-temp.xyz>\nAuthentication-Results: spf=fail dkim=none dmarc=fail'
  );
  const [rawTextToAnonymize, setRawTextToAnonymize] = useState<string>(
    'Bonjour M. Kouadio Konan (Passeport CI2498102, né le 14/03/1996, tél +225 07 88 12 34 56, e-mail konan.kouadio@yahoo.fr), votre contrat à Milan est prêt. Envoyez 320 000 FCFA aujourd’hui pour réserver votre place sans passer au consulat.'
  );
  const [anonymizedOutput, setAnonymizedOutput] = useState<string>('');
  const [copiedLabKey, setCopiedLabKey] = useState<string | null>(null);

  // Station 3: Offer OIT Scanner + Salary Comparator
  const [offerText, setOfferText] = useState<string>(
    'URGENT : 25 postes en logistique à Milan (Italie) — Salaire 2 900 € nets/mois sans diplôme ni entretien ! Le visa touriste sera transformé en contrat sur place. Billet d’avion avancé puis remboursé sur vos 6 premiers mois de paie ; passeport gardé au bureau par sécurité. Envoyer 280 000 FCFA par Mobile Money avant vendredi 17h sur le +225 05 44 11 22.'
  );
  const [salaryCountryId, setSalaryCountryId] = useState<string>('italie');
  const [promisedSalary, setPromisedSalary] = useState<string>('2900');

  // Station 4: Registry & Google Maps Launcher
  const [companyName, setCompanyName] = useState<string>('Agence Soleil Mobilité');
  const [companyAddress, setCompanyAddress] = useState<string>('Via Roma 14, Milano');
  const [companyCountry, setCompanyCountry] = useState<string>('Italie');

  // Station 5: QR Decoder via jsQR
  const [qrScanStatus, setQrScanStatus] = useState<'idle' | 'scanning' | 'found' | 'not_found' | 'error'>('idle');
  const [qrDecodedText, setQrDecodedText] = useState<string>('');
  const [qrPreviewSrc, setQrPreviewSrc] = useState<string | null>(null);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabKey(key);
      window.setTimeout(() => setCopiedLabKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  // Live Phone Analysis
  const phoneAnalysis = useMemo(() => {
    const cleaned = phoneInput.replace(/[\s\-().]/g, '');
    if (!cleaned) {
      return null;
    }
    const matchedCode = COUNTRY_CALLING_CODES.find((c) =>
      c.prefixes.some((p) => cleaned.startsWith(p))
    );
    const declaredMeta = COUNTRY_CALLING_CODES.find((c) => c.country === declaredPhoneCountry);
    const matchesDeclared = Boolean(
      declaredMeta && declaredMeta.prefixes.some((p) => cleaned.startsWith(p))
    );

    return {
      cleaned,
      matchedCountry: matchedCode?.label || 'Indicatif inconnu ou format local sans indicatif international (+)',
      matchesDeclared,
      declaredLabel: declaredMeta?.label || declaredPhoneCountry,
    };
  }, [phoneInput, declaredPhoneCountry]);

  // Live Email & Header Analysis
  const emailAnalysis = useMemo(() => {
    const email = emailInput.trim().toLowerCase();
    const header = emailHeaderInput;
    const domain = email.includes('@') ? email.split('@')[1] || '' : '';
    const isFreeWebmail = FREE_WEBMAIL_DOMAINS.includes(domain);
    const isOfficialDomain = OFFICIAL_DOMAIN_SUFFIXES.some(
      (s) => domain === s.replace(/^\./, '') || domain.endsWith(s)
    );
    const spfFail = /spf=fail|spf=softfail/i.test(header);
    const dmarcFail = /dmarc=fail|dkim=none|dkim=fail/i.test(header);
    const returnPathMatch = header.match(/Return-Path:\s*<([^>]+)>/i);
    const returnPathDomain = returnPathMatch?.[1]?.split('@')[1]?.toLowerCase() || '';
    const domainMismatch = Boolean(domain && returnPathDomain && domain !== returnPathDomain);

    return {
      domain,
      isFreeWebmail,
      isOfficialDomain,
      spfFail,
      dmarcFail,
      returnPathDomain,
      domainMismatch,
    };
  }, [emailInput, emailHeaderInput]);

  // Live PII Anonymizer (Module 9 rule)
  const runAnonymizer = () => {
    let text = rawTextToAnonymize;
    // Mask emails
    text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[E-MAIL MASQUÉ]');
    // Mask phone numbers (+xxx ... or 8+ digits)
    text = text.replace(/(\+|00)\d[\d\s().-]{6,18}\d/g, '[TÉLÉPHONE MASQUÉ]');
    // Mask passport / ID / date patterns
    text = text.replace(/\b[A-Z]{1,3}\d{5,9}\b/g, '[N° DOCUMENT MASQUÉ]');
    text = text.replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, '[DATE MASQUÉE]');
    // Mask Civility + Name
    text = text.replace(/\b(M\.|Mr\.|Mme|Mlle|Monsieur|Madame)\s+[A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ-]+(?:\s+[A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ-]+){0,2}/g, '$1 [NOM MASQUÉ]');
    setAnonymizedOutput(text);
  };

  // Live OIT / Fraud Offer Scanner
  const offerFindings = useMemo(() => {
    const t = offerText.toLowerCase();
    if (!t.trim()) return [];
    const rules: Array<{ label: string; severity: 'critique' | 'vigilance'; matched: boolean; detail: string }> = [
      {
        label: 'Demande d’argent / transfert Mobile Money avant départ',
        severity: 'critique',
        matched: /(fcfa|mobile money|wave|orange money|mtn|western union|moneygram|payer|frais de dossier|envoyer \d|virement)/i.test(t),
        detail: 'Normes OIT & IRIS : un travailleur ne doit jamais payer de frais de recrutement ni envoyer d’argent à un particulier.',
      },
      {
        label: 'Rétention / garde du passeport',
        severity: 'critique',
        matched: /(passeport gard|garder.*passeport|confisqu|confier.*passeport|retenir.*passeport|au coffre)/i.test(t),
        detail: 'Indicateur OIT n° 6 du travail forcé : confisquer un document d’identité est illégal.',
      },
      {
        label: 'Servitude pour dette (billet ou logement avancé à rembourser)',
        severity: 'critique',
        matched: /(rembours|dette|retenu sur.*salaire|déduit|avance.*billet)/i.test(t),
        detail: 'Indicateur OIT n° 7 : faire rembourser voyage ou hébergement sur le salaire crée un piège d’endettement.',
      },
      {
        label: 'Fausse promesse de transformation de visa touriste sur place',
        severity: 'critique',
        matched: /(visa touriste|visiteur|sans visa|régularisation sur place|transform.*contrat|pèlerinage)/i.test(t),
        detail: 'Un visa court séjour interdit le travail légal dans presque tous les pays (UE, Canada, Golfe).',
      },
      {
        label: 'Urgence artificielle et pression temporelle',
        severity: 'vigilance',
        matched: /(urgent|24h|48h|72h|avant vendredi|avant jeudi|dernière place|bloquer la place|sans entretien)/i.test(t),
        detail: 'Les fraudeurs créent une fausse urgence (« sans entretien », « avant 48h ») pour empêcher la vérification.',
      },
      {
        label: 'Canal informel (@gmail / WhatsApp uniquement)',
        severity: 'vigilance',
        matched: /(@gmail|@yahoo|@hotmail|whatsapp uniquement)/i.test(t),
        detail: 'Les entreprises sérieuses et consulats utilisent leur propre nom de domaine institutionnel.',
      },
    ];
    return rules.filter((r) => r.matched);
  }, [offerText]);

  // Salary comparison benchmark
  const selectedBenchmark =
    COUNTRY_BENCHMARKS.find((b) => b.id === salaryCountryId) || COUNTRY_BENCHMARKS[0];
  const parsedPromisedSalary = Number(promisedSalary.replace(/[^\d.]/g, '')) || 0;
  const totalFixedCosts = selectedBenchmark.avgRoomOrStudioRent + selectedBenchmark.avgLivingAndTransport;
  const realisticLeftoverMax = selectedBenchmark.typicalEntryNetHigh - totalFixedCosts;
  const salaryIsUnrealistic = parsedPromisedSalary > selectedBenchmark.typicalEntryNetHigh * 1.4;

  // QR code file upload handler using jsQR
  const handleQrFileUpload = (file: File | null) => {
    if (!file) return;
    setQrScanStatus('scanning');
    setQrDecodedText('');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setQrScanStatus('error');
        return;
      }
      setQrPreviewSrc(dataUrl);
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1200;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setQrScanStatus('error');
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const result = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
          if (result && result.data) {
            setQrDecodedText(result.data);
            setQrScanStatus('found');
          } else {
            setQrScanStatus('not_found');
          }
        } catch {
          setQrScanStatus('error');
        }
      };
      img.onerror = () => setQrScanStatus('error');
      img.src = dataUrl;
    };
    reader.onerror = () => setQrScanStatus('error');
    reader.readAsDataURL(file);
  };

  const qrDecodedUrlInspection = useMemo(() => {
    if (!qrDecodedText || !/^https?:\/\/|^www\./i.test(qrDecodedText.trim())) return null;
    return inspectUrlValue(qrDecodedText);
  }, [qrDecodedText]);

  // Pre-filled dynamic registry & Maps links (Station 4)
  const trimmedCompany = companyName.trim() || 'Agence Soleil Mobilité';
  const trimmedAddress = companyAddress.trim() || 'Via Roma 14, Milano';
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${trimmedCompany} ${trimmedAddress} ${companyCountry}`
  )}`;
  const googleCompanyAlertUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `"${trimmedCompany}" ${companyCountry} arnaque OU avis OU immatriculation`
  )}`;
  const annuaireFranceUrl = `https://annuaire-entreprises.data.gouv.fr/rechercher?terme=${encodeURIComponent(
    trimmedCompany
  )}`;
  const openCorporatesUrl = `https://opencorporates.com/companies?q=${encodeURIComponent(trimmedCompany)}`;

  const toggleIndicatorOption = (label: string) => {
    setSelectedIndicators((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleProposalFileUpload = async (file: File | null) => {
    if (!file) return;
    setProposalRejectionError(null);
    setProposalResult(null);
    setProposalBusy(true);
    try {
      const parsed = await parseUploadedDocumentFile(file, false);
      setProposalFileName(file.name);
      setProposalInlineFile(parsed.inlineFile);
      const combined = [parsed.extractedText, ...(parsed.qrDecodedValues || [])].filter(Boolean).join('\n').trim();
      if (combined) {
        setProposalText(combined);
      } else if (parsed.inlineFile) {
        setProposalText('');
      }
      if (!proposalTitle.trim()) {
        setProposalTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch (err) {
      setProposalRejectionError(
        err instanceof Error ? err.message : 'Impossible de lire ce fichier.'
      );
    } finally {
      setProposalBusy(false);
    }
  };

  const runProposalClueAnalysis = async () => {
    setProposalRejectionError(null);
    setClueVerdicts({});

    const relevance = validateAnalysisRelevance({
      title: proposalTitle,
      categoryLabel: proposalCategory,
      indicatorLabels: selectedIndicators,
      rawText: proposalText,
      url: proposalUrl,
      hasBinaryAttachment: Boolean(proposalInlineFile),
    });

    if (!relevance.valid) {
      setProposalResult(null);
      setProposalRejectionError(
        relevance.reason ||
          'Contenu rejeté automatiquement : ce fichier, lien ou texte n’a aucun rapport avec le titre et les indicateurs sélectionnés.'
      );
      return;
    }

    setProposalBusy(true);
    const combinedInput = [proposalText, proposalUrl].filter(Boolean).join('\n');
    const localEntities = extractDeterministicEntities(combinedInput, {
      websiteUrl: proposalUrl.trim() || undefined,
    });
    const localWarnings = detectProposalWarningSignals(combinedInput);

    try {
      const res = await fetch('/api/training/lab-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: proposalTitle,
          category: proposalCategory,
          indicatorLabels: selectedIndicators,
          rawText: proposalText,
          url: proposalUrl,
          fileName: proposalFileName || undefined,
          inlineFile: proposalInlineFile,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 422 && data?.rejectedOffTopic) {
        setProposalResult(null);
        setProposalRejectionError(
          data.error ||
            'Contenu rejeté automatiquement : le document soumis ne correspond pas au titre et aux indicateurs de l’analyse.'
        );
        return;
      }

      if (res.ok && data?.extractedEntities) {
        const merged = mergeExtractedEntities(localEntities, data.extractedEntities);
        const warnings = Array.from(
          new Set([...localWarnings, ...(Array.isArray(data.warningSignals) ? data.warningSignals : [])])
        );
        setProposalResult({
          entities: merged,
          warningSignals: warnings,
          simpleSummary:
            data.simpleSummary ||
            'Voici les éléments concrets repérés dans cette proposition. Cliquez sur « Rechercher en ligne » devant chaque indice pour vérifier s’il existe vraiment.',
          analyzedAt: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        });
        return;
      }

      // Fallback cleanly to deterministic extraction if server AI quota is unavailable
      setProposalResult({
        entities: localEntities,
        warningSignals: localWarnings,
        simpleSummary:
          localWarnings.length > 0
            ? 'Plusieurs signaux d’alerte ont été repérés. Utilisez le bouton « Rechercher en ligne » devant chaque indice avant toute décision ou paiement.'
            : 'Indices extraits localement. Contrôlez chaque élément avec « Rechercher en ligne » et les outils du laboratoire.',
        analyzedAt: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      });
    } catch {
      setProposalResult({
        entities: localEntities,
        warningSignals: localWarnings,
        simpleSummary:
          'Indices repérés hors ligne. Utilisez les touches de recherche directe devant chaque élément pour contrôler son authenticité.',
        analyzedAt: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      });
    } finally {
      setProposalBusy(false);
    }
  };

  const sendClueToLabTool = (categoryKey: string, value: string) => {
    if (categoryKey === 'websites') {
      setUrlInput(value);
      setActiveStation('url');
    } else if (categoryKey === 'emails') {
      setEmailInput(value);
      setActiveStation('phone_email');
    } else if (categoryKey === 'phones') {
      setPhoneInput(value);
      setActiveStation('phone_email');
    } else if (categoryKey === 'organizations') {
      setCompanyName(value);
      setActiveStation('registry_maps');
    } else if (categoryKey === 'addresses') {
      setCompanyAddress(value);
      setActiveStation('registry_maps');
    } else if (categoryKey === 'financialMentions' || categoryKey === 'warnings') {
      setOfferText(proposalText || value);
      setActiveStation('offer_salary');
    }
  };

  const stations: Array<{
    id: LabStationId;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
  }> = [
    { id: 'file_text', label: '1. Analyse de proposition (fichiers & textes)', shortLabel: 'Fichiers & Textes', icon: <FileSearch className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'url', label: '2. Inspecteur de lien & faux site', shortLabel: 'Lien & HTTPS', icon: <Link2 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'phone_email', label: '3. Téléphone, E-mail & Anonymiseur IA', shortLabel: 'Tél / Mail / IA', icon: <Phone className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'offer_salary', label: '4. Offre d’emploi & Salaire réel', shortLabel: 'Offre & Salaire', icon: <Scale className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'registry_maps', label: '5. Entreprise, Maps & Registres', shortLabel: 'Entreprise & Maps', icon: <Building2 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'qr_lens', label: '6. Décodeur QR Code & Google Lens', shortLabel: 'QR & Photo', icon: <QrCode className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'directory', label: '7. Répertoire de tous les liens', shortLabel: 'Tous les liens', icon: <Globe className="w-3.5 h-3.5 shrink-0" /> },
  ];

  const visibleStations = useMemo(() => {
    if (!effectiveAllowed) return stations;
    return stations.filter((st) => effectiveAllowed.includes(st.id));
  }, [effectiveAllowed]);

  const canSwitchToStation = (target?: LabStationId) =>
    !!target && visibleStations.some((st) => st.id === target);

  return (
    <section
      aria-label="Laboratoire pratique avec les outils"
      className={
        mode === 'full'
          ? 'max-w-7xl mx-auto w-full min-w-0 overflow-x-hidden space-y-8 font-opensans'
          : 'bg-white dark:bg-slate-900 border-2 border-[#0369A1] rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs font-opensans w-full min-w-0 overflow-x-hidden'
      }
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1.5 max-w-2xl min-w-0">
          <p className="text-xs font-poppins font-bold text-[#0369A1] dark:text-[#FACC15]">
            {mode === 'full'
              ? 'Module interactif de mise en pratique · 7 ateliers disponibles'
              : `Pratique spécifique · Module ${moduleContextNumber ?? ''}`}
          </p>
          <h2 className="font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white leading-tight text-balance">
            {mode === 'full'
              ? 'Laboratoire pratique avec les outils'
              : visibleStations[0]?.label || 'Atelier pratique du module'}
          </h2>
          <p className="text-sm text-black dark:text-slate-100 leading-relaxed">
            {mode === 'full'
              ? 'Testez immédiatement vos réflexes sur place avec des outils intégrés (analyse de lien, indicatif téléphonique, en-tête e-mail, anonymiseur avant IA, détecteur OIT, décodeur QR) et accédez en un clic aux portails officiels.'
              : 'Cet atelier est dédié uniquement à la mise en pratique de ce module. Les autres exercices du laboratoire restent réservés à leurs modules respectifs ou au laboratoire complet en fin de séquence outils.'}
          </p>
        </div>

        {mode === 'embedded' && onOpenFullLab && !effectiveAllowed && (
          <button
            type="button"
            onClick={() => onOpenFullLab(activeStation)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-poppins font-semibold bg-[#FACC15] text-[#0C4A6E] rounded-md hover:bg-yellow-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Ouvrir tout le Laboratoire outils</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Interactive Station Selector Bar — only shown when multiple stations are available */}
      {visibleStations.length > 1 && (
        <div
          role="tablist"
          aria-label="Ateliers du laboratoire pratique"
          className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          {visibleStations.map((st) => {
            const isActive = activeStation === st.id;
            return (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveStation(st.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-poppins font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#0C4A6E] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                {st.icon}
                <span className="hidden sm:inline">{st.label}</span>
                <span className="sm:hidden">{st.shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ============================================================
          STATION 1 (file_text) : ANALYSE DE PROPOSITION (FICHIERS & TEXTES)
          Repérage multi-catégories d'indices + recherche directe en ligne devant chaque indice + rejet auto hors sujet
         ============================================================ */}
      {activeStation === 'file_text' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 min-w-0">
          <div className="space-y-1.5">
            <h3 className="font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white">
              Atelier 1 · Repérer les indices dans un fichier, un lien ou un texte (toutes catégories)
            </h3>
            <p className="text-xs sm:text-sm text-black dark:text-slate-200 leading-relaxed">
              Déposez un document (PDF, Word, image, capture d’écran) ou collez une proposition de voyage, d’emploi ou de bourse. L’outil repère tous les éléments concrets à vérifier, rejette automatiquement ce qui est hors sujet, et place une touche de recherche directe en ligne devant chaque indice.
            </p>
          </div>

          {/* Preset Examples */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-poppins font-semibold text-slate-600 dark:text-slate-400">
              Exemples rapides :
            </span>
            <button
              type="button"
              onClick={() => {
                setProposalTitle('Offre d’emploi logistique Montréal');
                setProposalCategory('Offre d’emploi / Recrutement');
                setSelectedIndicators(['Frais demandés / Argent', 'E-mail / Site suspect', 'Entreprise / Adresse']);
                setProposalUrl('');
                setProposalFileName(null);
                setProposalInlineFile(undefined);
                setProposalRejectionError(null);
                setProposalText(
                  'DOCUMENT D’EXEMPLE — « Groupe Logistique Atlantique »\nObjet : Confirmation d’embauche immédiate à Montréal (Canada) — Réf. Contrat : CAN-2026-884.\nSalaire proposé : 3 400 € nets / mois sans entretien. Pour activer votre visa en 72 heures, envoyez 185 000 FCFA par Wave ou Orange Money au responsable M. Kouassi (+225 07 88 12 34 56) avant jeudi 16h.\nContact : recrutement.canada.rapide2026@gmail.com | Site : https://visa-canada-rapide2026.xyz/dossier\nAdresse déclarée : 12 Rue Principale, Zone Nord, Montréal.'
                );
              }}
              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              Offre Canada douteuse
            </button>
            <button
              type="button"
              onClick={() => {
                setProposalTitle('Message WhatsApp visa travail Italie');
                setProposalCategory('Message WhatsApp / Réseau social');
                setSelectedIndicators(['Visa garanti / Sans entretien', 'Téléphone / Indicatif', 'Frais demandés / Argent']);
                setProposalUrl('');
                setProposalFileName(null);
                setProposalInlineFile(undefined);
                setProposalRejectionError(null);
                setProposalText(
                  'Bonjour, l’Agence Soleil Mobilité (Via Roma 14, Milano, Italie) recrute 20 ouvriers agricoles à Milan. Visa garanti 100 % sans passer au consulat. Envoyez votre passeport et 250 000 FCFA par Mobile Money au +225 05 44 11 22 avant vendredi. Mail : consulat.italie.aide@yahoo.fr'
                );
              }}
              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              Message WhatsApp Italie
            </button>
            <button
              type="button"
              onClick={() => {
                setProposalTitle('Contrat saisonnier agricole France');
                setProposalCategory('Offre d’emploi / Recrutement');
                setSelectedIndicators(['Entreprise / Adresse', 'E-mail / Site suspect']);
                setProposalUrl('https://france-visas.gouv.fr');
                setProposalFileName(null);
                setProposalInlineFile(undefined);
                setProposalRejectionError(null);
                setProposalText(
                  'Entreprise Les Vergers de Provence (SIRET : 48291048200019), 45 Route d’Avignon, 84300 Cavaillon, France. Contrat saisonnier écrit de 4 mois au salaire net de 1 426 € / mois (35h/semaine). Aucun frais de recrutement exigé. Demande de visa officielle via https://france-visas.gouv.fr. Contact : rh@vergers-provence.fr.'
                );
              }}
              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              Contrat vérifiable
            </button>
          </div>

          {/* Title & Category & Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="min-w-0">
              <label htmlFor="lab-prop-title" className="block font-poppins font-semibold text-black dark:text-slate-200 mb-1">
                Titre de l’analyse / proposition
              </label>
              <input
                id="lab-prop-title"
                type="text"
                value={proposalTitle}
                onChange={(e) => setProposalTitle(e.target.value)}
                placeholder="Ex : Offre d’emploi hôtel Canada, Bourse Europe..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-black dark:text-white"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="lab-prop-cat" className="block font-poppins font-semibold text-black dark:text-slate-200 mb-1">
                Catégorie de proposition
              </label>
              <select
                id="lab-prop-cat"
                value={proposalCategory}
                onChange={(e) => setProposalCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-black dark:text-white"
              >
                {PROPOSAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-poppins font-semibold text-black dark:text-slate-200">
              Indicateurs à repérer (cliquez pour cibler ou tout garder) :
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PROPOSAL_INDICATOR_OPTIONS.map((ind) => {
                const active = selectedIndicators.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => toggleIndicatorOption(ind)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-sky-50'
                    }`}
                  >
                    {active ? `✓ ${ind}` : ind}
                  </button>
                );
              })}
            </div>
          </div>

          {/* File Upload + Text + Link Inputs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8 space-y-3 min-w-0">
              <div>
                <label htmlFor="lab-prop-text" className="block text-xs font-poppins font-semibold text-black dark:text-slate-200 mb-1">
                  Texte, message reçu ou contenu du document
                </label>
                <textarea
                  id="lab-prop-text"
                  rows={5}
                  value={proposalText}
                  onChange={(e) => setProposalText(e.target.value)}
                  placeholder="Collez ici une offre d’emploi, une lettre d’invitation, un message WhatsApp ou importez un fichier ci-contre..."
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-black dark:text-white leading-relaxed"
                />
              </div>
              <div>
                <label htmlFor="lab-prop-url" className="block text-xs font-poppins font-semibold text-black dark:text-slate-200 mb-1">
                  Lien ou site web reçu (optionnel)
                </label>
                <input
                  id="lab-prop-url"
                  type="url"
                  value={proposalUrl}
                  onChange={(e) => setProposalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-black dark:text-white"
                />
              </div>
            </div>

            <div className="lg:col-span-4 space-y-3 min-w-0">
              <div className="p-4 rounded-xl border border-dashed border-sky-400 dark:border-sky-800 bg-sky-50/50 dark:bg-slate-950 space-y-2.5 text-center">
                <FileText className="w-7 h-7 text-[#0369A1] dark:text-[#FACC15] mx-auto" />
                <p className="text-xs font-poppins font-semibold text-[#0C4A6E] dark:text-white">
                  Importer un fichier à analyser
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  PDF, Word (.docx), Image/capture (PNG/JPG), Texte ou Excel
                </p>
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-poppins font-semibold bg-white dark:bg-slate-900 border border-sky-300 dark:border-slate-700 text-[#0C4A6E] dark:text-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choisir un fichier</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.csv,.xlsx,.xls,.png,.jpg,.jpeg,.eml"
                    onChange={(e) => void handleProposalFileUpload(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
                {proposalFileName && (
                  <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 break-words">
                    Fichier chargé : {proposalFileName}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={proposalBusy}
                onClick={() => void runProposalClueAnalysis()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-poppins font-bold bg-[#0C4A6E] text-white rounded-xl hover:bg-[#075985] disabled:opacity-60 transition-colors"
              >
                {proposalBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#FACC15]" />
                    <span>Repérage en cours...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 text-[#FACC15]" />
                    <span>Repérer les indices à vérifier</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Automatic Off-Topic Rejection Alert */}
          {proposalRejectionError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border-2 border-red-400 dark:border-red-700 flex items-start gap-3 text-xs sm:text-sm text-red-900 dark:text-red-100"
            >
              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p className="font-poppins font-bold">Analyse rejetée automatiquement</p>
                <p className="leading-relaxed break-words">{proposalRejectionError}</p>
              </div>
            </div>
          )}

          {/* Extracted Elements Across All Categories with Direct Online Search Button in Front of Each Clue */}
          {proposalResult && (
            <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="p-4 rounded-xl bg-sky-50 dark:bg-slate-950 border border-sky-200 dark:border-sky-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-poppins font-bold text-[#0369A1] dark:text-[#FACC15]">
                    Résultat du repérage · {proposalResult.analyzedAt}
                  </p>
                  <p className="text-xs sm:text-sm text-black dark:text-slate-100 leading-relaxed break-words">
                    {proposalResult.simpleSummary}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-poppins font-semibold shrink-0">
                  <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                    Authentiques : {Object.values(clueVerdicts).filter((v) => v === 'authentique').length}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200">
                    Suspects : {Object.values(clueVerdicts).filter((v) => v === 'suspect').length}
                  </span>
                </div>
              </div>

              {/* Warning signals spotted */}
              {proposalResult.warningSignals.length > 0 && (
                <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2">
                  <p className="text-xs font-poppins font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Signaux d’alerte repérés dans la proposition ({proposalResult.warningSignals.length})</span>
                  </p>
                  <ul className="space-y-2">
                    {proposalResult.warningSignals.map((sig, idx) => (
                      <li
                        key={idx}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/70 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <a
                            href={`https://www.google.com/search?q=${encodeURIComponent(`${sig} arnaque migration`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Rechercher en ligne"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0C4A6E] text-white hover:bg-[#075985] font-poppins font-semibold shrink-0"
                          >
                            <Search className="w-3 h-3 text-[#FACC15]" />
                            <span>Rechercher en ligne</span>
                          </a>
                          <span className="text-black dark:text-slate-100 font-medium break-words">{sig}</span>
                        </div>
                        {canSwitchToStation('offer_salary') && (
                          <button
                            type="button"
                            onClick={() => sendClueToLabTool('warnings', sig)}
                            className="text-[11px] font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline shrink-0 self-end sm:self-center"
                          >
                            Tester dans l’outil →
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Categorized extracted clues */}
              {(() => {
                const ent = proposalResult.entities;
                const rawGroups: Array<{
                  key: string;
                  label: string;
                  items: string[];
                  toolTarget?: LabStationId;
                }> = [
                  { key: 'organizations', label: 'Organisations, Agences & Employeurs', items: ent.organizations, toolTarget: 'registry_maps' },
                  { key: 'personNames', label: 'Personnes & Intermédiaires cités', items: ent.personNames },
                  { key: 'websites', label: 'Sites web & Liens', items: ent.websites, toolTarget: 'url' },
                  { key: 'emails', label: 'Adresses e-mail', items: ent.emails, toolTarget: 'phone_email' },
                  { key: 'phones', label: 'Téléphones & Indicatifs', items: ent.phones, toolTarget: 'phone_email' },
                  { key: 'socialNetworks', label: 'Réseaux sociaux & Messageries', items: ent.socialNetworks },
                  { key: 'addresses', label: 'Adresses physiques', items: ent.addresses, toolTarget: 'registry_maps' },
                  { key: 'countries', label: 'Pays & Destinations cités', items: ent.countries },
                  { key: 'financialMentions', label: 'Montants, Frais & Paiements', items: ent.financialMentions, toolTarget: 'offer_salary' },
                  { key: 'identifiers', label: 'Numéros de dossier, Visa & Références', items: ent.identifiers },
                  { key: 'datesAndDeadlines', label: 'Dates & Délais annoncés', items: ent.datesAndDeadlines },
                ];
                const groups = rawGroups.filter((g) => g.items && g.items.length > 0);

                if (groups.length === 0) {
                  return (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      Aucun identifiant précis (e-mail, téléphone, lien, adresse, montant) n’a été détecté dans ce texte. Essayez un texte plus complet ou une capture plus nette.
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {groups.map((grp) => (
                      <div
                        key={grp.key}
                        className="bg-slate-50/70 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                          <h4 className="font-poppins text-xs font-bold text-[#0C4A6E] dark:text-[#FACC15]">
                            {grp.label}
                          </h4>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {grp.items.length}
                          </span>
                        </div>

                        <ul className="space-y-2">
                          {grp.items.map((item, idx) => {
                            const clueKey = `${grp.key}:${item}`;
                            const verdict = clueVerdicts[clueKey] || 'a_verifier';
                            const searchQuery =
                              grp.key === 'organizations'
                                ? `"${item}" arnaque OU officiel OU avis`
                                : grp.key === 'websites'
                                ? `"${item.replace(/^https?:\/\//i, '')}" arnaque OU officiel`
                                : `"${item}"`;
                            const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
                            const mapsUrl =
                              grp.key === 'addresses' || grp.key === 'organizations'
                                ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item)}`
                                : null;

                            return (
                              <li
                                key={idx}
                                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 space-y-2 min-w-0"
                              >
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  {/* Direct Online Search Button right in front of each spotted clue */}
                                  <a
                                    href={googleUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Rechercher directement en ligne"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0C4A6E] text-white hover:bg-[#075985] text-[11px] font-poppins font-semibold shrink-0"
                                  >
                                    <Search className="w-3 h-3 text-[#FACC15]" />
                                    <span>Rechercher</span>
                                  </a>

                                  {mapsUrl && (
                                    <a
                                      href={mapsUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Vérifier sur Google Maps"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950 text-[11px] font-semibold shrink-0"
                                    >
                                      <MapPin className="w-3 h-3" />
                                      <span>Maps</span>
                                    </a>
                                  )}

                                  <span className="text-xs font-medium text-black dark:text-slate-100 break-all sm:break-words min-w-0 flex-1">
                                    {item}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setClueVerdicts((prev) => ({
                                          ...prev,
                                          [clueKey]: prev[clueKey] === 'authentique' ? 'a_verifier' : 'authentique',
                                        }))
                                      }
                                      className={`px-2 py-0.5 rounded font-medium border ${
                                        verdict === 'authentique'
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-emerald-50'
                                      }`}
                                    >
                                      Authentique
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setClueVerdicts((prev) => ({
                                          ...prev,
                                          [clueKey]: prev[clueKey] === 'suspect' ? 'a_verifier' : 'suspect',
                                        }))
                                      }
                                      className={`px-2 py-0.5 rounded font-medium border ${
                                        verdict === 'suspect'
                                          ? 'bg-red-600 text-white border-red-600'
                                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-red-50'
                                      }`}
                                    >
                                      Suspect / Faux
                                    </button>
                                  </div>

                                  {canSwitchToStation(grp.toolTarget) && (
                                    <button
                                      type="button"
                                      onClick={() => sendClueToLabTool(grp.key, item)}
                                      className="font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
                                    >
                                      Analyser dans l’outil →
                                    </button>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          STATION 2 : INSPECTEUR DE LIEN & FAUX PORTAIL (HTTPS / DOMAINE)
         ============================================================ */}
      {activeStation === 'url' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white">
                Atelier 1 · Inspecteur de lien et détecteur de faux portail consulaire
              </h3>
              <p className="text-xs sm:text-sm text-black dark:text-slate-200 mt-1">
                Collez une adresse web reçue sur WhatsApp, Facebook ou par e-mail pour isoler son véritable propriétaire avant le premier « / ».
              </p>
            </div>
          </div>

          {/* Preloaded Exercise Cases */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-poppins font-semibold text-slate-600 dark:text-slate-400">
              Cas d’exercice :
            </span>
            <button
              type="button"
              onClick={() => setUrlInput('https://visa-france-rapide-2026.xyz/dossier-urgent')}
              className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-black dark:text-slate-100 font-medium"
            >
              Faux portail .xyz
            </button>
            <button
              type="button"
              onClick={() => setUrlInput('https://france-visas.gouv.fr.aide-express.info/formulaire')}
              className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-black dark:text-slate-100 font-medium"
            >
              Sous-domaine trompeur
            </button>
            <button
              type="button"
              onClick={() => setUrlInput('https://france-visas.gouv.fr/web/france-visas/accueil')}
              className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-black dark:text-slate-100 font-medium"
            >
              Portail officiel France-Visas
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="lab-url-input" className="block text-xs font-poppins font-semibold text-black dark:text-slate-200">
              Adresse web à inspecter
            </label>
            <input
              id="lab-url-input"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-black dark:text-white"
            />
          </div>

          {urlInspection.valid ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4 bg-slate-50/70 dark:bg-slate-950">
                <div className="flex flex-wrap items-center gap-2">
                  {urlInspection.status === 'officiel' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-poppins font-bold text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="w-4 h-4" />
                      <span>PORTAIL OFFICIEL RECONNU</span>
                    </span>
                  ) : urlInspection.status === 'suspect' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-poppins font-bold text-red-700 dark:text-red-300">
                      <ShieldAlert className="w-4 h-4" />
                      <span>ALERTE HAUTE · LIEN SUSPECT</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-poppins font-bold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4" />
                      <span>VÉRIFICATION COMPLÉMENTAIRE REQUISE</span>
                    </span>
                  )}
                </div>

                <p className="font-poppins font-semibold text-sm text-[#0C4A6E] dark:text-white">
                  {urlInspection.headline}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-y border-slate-200 dark:border-slate-800 py-3 tabular-nums">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Protocole</p>
                    <p className="font-mono font-bold text-black dark:text-white mt-0.5">{urlInspection.protocol}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-slate-500 dark:text-slate-400">Vrai domaine propriétaire (à lire avant le « / »)</p>
                    <p className="font-mono font-bold text-[#0C4A6E] dark:text-[#FACC15] mt-0.5 break-all">
                      {urlInspection.rootDomain}
                    </p>
                  </div>
                </div>

                <ul className="space-y-2 text-xs sm:text-sm text-black dark:text-slate-100">
                  {urlInspection.findings.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      {f.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                      )}
                      <span>{f.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Pre-filled external verification links */}
              <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 flex flex-col justify-between bg-white dark:bg-slate-900">
                <div className="space-y-2">
                  <p className="text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                    Lancer les vérifications externes pré-remplies
                  </p>
                  <p className="text-xs text-black dark:text-slate-200 leading-relaxed">
                    Cliquez ci-dessous pour vérifier ce domaine directement dans les outils publics gratuits :
                  </p>
                  <div className="space-y-2 pt-1">
                    <a
                      href={urlInspection.safeBrowsingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-between px-3.5 py-2.5 text-xs font-poppins font-semibold bg-[#0C4A6E] text-white rounded-md hover:bg-[#075985] transition-colors"
                    >
                      <span>Contrôler sur Google Safe Browsing</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                    <a
                      href={urlInspection.googleSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-between px-3.5 py-2.5 text-xs font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-black dark:text-white rounded-md hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span>Chercher « {urlInspection.rootDomain} » + arnaque sur Google</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                    <a
                      href={urlInspection.factCheckUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-between px-3.5 py-2.5 text-xs font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-black dark:text-white rounded-md hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span>Vérifier sur Google Fact Check Explorer</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Astuce terrain : un vrai ministère utilise toujours sa terminaison officielle (.gouv.fr, .esteri.it, .gob.es, .gov.gr, .gc.ca, .canada.ca).
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400">{urlInspection.headline}</p>
          )}
        </div>
      )}

      {/* ============================================================
          STATION 2 : TÉLÉPHONE, E-MAIL & ANONYMISEUR AVANT IA
         ============================================================ */}
      {activeStation === 'phone_email' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Phone Country Calling Code Matcher */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15]" />
                <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                  Contrôle de l’indicatif téléphonique réel
                </h3>
              </div>
              <p className="text-xs text-black dark:text-slate-200 leading-relaxed">
                Comparez le numéro utilisé par le recruteur (ou WhatsApp) au pays où il prétend être basé.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="lab-phone-input" className="block font-semibold text-black dark:text-slate-200 mb-1">
                    Numéro reçu (avec +)
                  </label>
                  <input
                    id="lab-phone-input"
                    type="text"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+225 07..."
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="lab-declared-country" className="block font-semibold text-black dark:text-slate-200 mb-1">
                    Pays annoncé par le recruteur
                  </label>
                  <select
                    id="lab-declared-country"
                    value={declaredPhoneCountry}
                    onChange={(e) => setDeclaredPhoneCountry(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
                  >
                    {COUNTRY_CALLING_CODES.map((c) => (
                      <option key={c.country} value={c.country}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setPhoneInput('+225 07 88 12 34 56');
                    setDeclaredPhoneCountry('Italie');
                  }}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800"
                >
                  Test piège (+225 pour Italie)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhoneInput('+33 1 43 17 53 53');
                    setDeclaredPhoneCountry('France');
                  }}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800"
                >
                  Test cohérent (+33 France)
                </button>
              </div>

              {phoneAnalysis && (
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-poppins font-bold">
                    {phoneAnalysis.matchesDeclared ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span className="text-emerald-700 dark:text-emerald-300">INDICATIF COHÉRENT</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                        <span className="text-red-700 dark:text-red-300">INCOHÉRENCE D’INDICATIF DÉTECTÉE</span>
                      </>
                    )}
                  </div>
                  <p className="text-black dark:text-slate-100 leading-relaxed">
                    Pays réel de l’indicatif : <strong>{phoneAnalysis.matchedCountry}</strong> · Pays annoncé :{' '}
                    <strong>{phoneAnalysis.declaredLabel}</strong>.
                  </p>
                  {!phoneAnalysis.matchesDeclared && (
                    <p className="text-slate-700 dark:text-slate-300">
                      Un interlocuteur affirmant gérer un recrutement depuis {declaredPhoneCountry} tout en opérant depuis un autre indicatif nécessite un contrôle strict d’identité et de registre légal.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Email & Header Analyzer */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15]" />
                <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                  Analyseur d’adresse e-mail & en-tête reçu
                </h3>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label htmlFor="lab-email-input" className="block font-semibold text-black dark:text-slate-200 mb-1">
                    Adresse e-mail affichée sur la lettre ou le message
                  </label>
                  <input
                    id="lab-email-input"
                    type="text"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="contact@entreprise.com"
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="lab-header-input" className="block font-semibold text-black dark:text-slate-200 mb-1">
                    En-tête technique (optionnel · Return-Path / SPF / DKIM)
                  </label>
                  <textarea
                    id="lab-header-input"
                    rows={3}
                    value={emailHeaderInput}
                    onChange={(e) => setEmailHeaderInput(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5 text-xs">
                {emailAnalysis.isOfficialDomain ? (
                  <div className="flex items-center gap-1.5 font-poppins font-bold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>DOMAINE INSTITUTIONNEL RECONNU ({emailAnalysis.domain})</span>
                  </div>
                ) : emailAnalysis.isFreeWebmail ? (
                  <div className="flex items-center gap-1.5 font-poppins font-bold text-red-700 dark:text-red-300">
                    <AlertTriangle className="w-4 h-4" />
                    <span>MESSAGERIE GRATUITE GRAND PUBLIC (@{emailAnalysis.domain})</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 font-poppins font-bold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4" />
                    <span>DOMAINE PRIVÉ À VÉRIFIER (@{emailAnalysis.domain || 'inconnu'})</span>
                  </div>
                )}
                <p className="text-black dark:text-slate-100 leading-relaxed">
                  {emailAnalysis.isFreeWebmail
                    ? 'Aucune ambassade, université publique ou grande entreprise ne délivre de visas ou contrats officiels depuis une adresse gratuite (@gmail, @yahoo, @hotmail).'
                    : 'Vérifiez l’existence du domaine web correspondant et la concordance avec le registre officiel.'}
                </p>
                {(emailAnalysis.spfFail || emailAnalysis.dmarcFail || emailAnalysis.domainMismatch) && (
                  <p className="text-red-700 dark:text-red-300 font-semibold">
                    Alerte technique en-tête :{' '}
                    {[
                      emailAnalysis.spfFail && 'échec SPF',
                      emailAnalysis.dmarcFail && 'absence DKIM/DMARC',
                      emailAnalysis.domainMismatch && `Return-Path différent (${emailAnalysis.returnPathDomain})`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    .
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* PII Anonymizer + Free AI Launch (Module 9) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                  Anonymiseur de données privées avant usage d’une IA gratuite (Module 9)
                </h3>
                <p className="text-xs text-black dark:text-slate-200 mt-0.5">
                  Règle stricte : effacez noms, passeports, téléphones et e-mails en un clic avant de demander à Gemini ou ChatGPT de relire le texte.
                </p>
              </div>
              <button
                type="button"
                onClick={runAnonymizer}
                className="px-4 py-2 text-xs font-poppins font-semibold bg-[#0C4A6E] text-white rounded-md hover:bg-[#075985] shrink-0"
              >
                Anonymiser le texte sur place
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="lab-pii-raw" className="block font-semibold text-black dark:text-slate-200 mb-1">
                  1. Texte original contenant des données personnelles
                </label>
                <textarea
                  id="lab-pii-raw"
                  rows={4}
                  value={rawTextToAnonymize}
                  onChange={(e) => setRawTextToAnonymize(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white leading-relaxed"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="lab-pii-clean" className="font-semibold text-black dark:text-slate-200">
                    2. Texte anonymisé prêt à copier dans l’IA gratuite
                  </label>
                  {anonymizedOutput && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          'anon-prompt',
                          `Lis ce texte d'offre migratoire anonymisé. Indique en français très simple ce qui est suspect ou dangereux selon les normes de protection (frais demandés, visa, incohérences), puis rappelle sur quel site officiel vérifier :\n\n${anonymizedOutput}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] font-semibold hover:underline"
                    >
                      {copiedLabKey === 'anon-prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLabKey === 'anon-prompt' ? 'Prompt copié !' : 'Copier avec consigne'}</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="lab-pii-clean"
                  rows={4}
                  readOnly
                  value={
                    anonymizedOutput ||
                    'Cliquez sur « Anonymiser le texte sur place » pour masquer automatiquement nom, passeport, téléphone, e-mail et date de naissance.'
                  }
                  className="w-full px-3 py-2 bg-sky-50/70 dark:bg-slate-950 border border-sky-200 dark:border-slate-700 rounded-md text-black dark:text-slate-100 leading-relaxed"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href="https://gemini.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-poppins font-semibold bg-[#FACC15] text-[#0C4A6E] rounded-md hover:bg-yellow-300"
              >
                <span>Ouvrir Google Gemini (gratuit)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://chatgpt.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-black dark:text-white rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Ouvrir ChatGPT (gratuit)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          STATION 3 : ANALYSEUR D'OFFRE (OIT) & CALCULATEUR SALAIRE RÉEL
         ============================================================ */}
      {activeStation === 'offer_salary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: OIT & Fraud Red-Flag Scanner */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                Détecteur automatique d’indicateurs de risque et d’exploitation (OIT)
              </h3>
              <p className="text-xs text-black dark:text-slate-200">
                Collez une annonce d’emploi, de bourse ou de voyage pour détecter immédiatement les pièges documentés dans les Modules 5, 6, 17 et 18.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setOfferText(
                    'URGENT : 25 postes en logistique à Milan (Italie) — Salaire 2 900 € nets/mois sans diplôme ni entretien ! Le visa touriste sera transformé en contrat sur place. Billet d’avion avancé puis remboursé sur vos 6 premiers mois de paie ; passeport gardé au bureau par sécurité. Envoyer 280 000 FCFA par Mobile Money avant vendredi 17h sur le +225 05 44 11 22.'
                  );
                  setSalaryCountryId('italie');
                  setPromisedSalary('2900');
                }}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 font-medium"
              >
                Cas piège · Italie 2 900 €
              </button>
              <button
                type="button"
                onClick={() => {
                  setOfferText(
                    'Programme spécial Canada : emploi hôtelier à Montréal, 3 400 €/mois sans entretien. Frais médicaux anticipés de 250 000 FCFA par transfert Mobile Money sous 48h. Contact : agence.quebec.rapide@gmail.com.'
                  );
                  setSalaryCountryId('canada');
                  setPromisedSalary('3400');
                }}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 font-medium"
              >
                Cas piège · Canada Mobile Money
              </button>
              <button
                type="button"
                onClick={() => {
                  setOfferText(
                    'Contrat saisonnier écrit signé avant départ avec employeur immatriculé sur l’Annuaire des Entreprises. Salaire net : 1 426 € / mois pour 35h/semaine. Aucun frais de recrutement ni d’intermédiaire demandé. Le passeport reste en possession du salarié. Démarche officielle de visa effectuée personnellement sur France-Visas.'
                  );
                  setSalaryCountryId('france');
                  setPromisedSalary('1426');
                }}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 font-medium"
              >
                Cas conforme · Contrat écrit
              </button>
            </div>

            <textarea
              rows={4}
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder="Collez ici le message d'offre à tester..."
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-black dark:text-white leading-relaxed"
            />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-poppins font-bold">
                <span>Résultat de l’analyse sur place</span>
                <span className="tabular-nums text-[#0C4A6E] dark:text-[#FACC15]">
                  {offerFindings.length} signal{offerFindings.length > 1 ? 'ux' : ''} détecté{offerFindings.length > 1 ? 's' : ''}
                </span>
              </div>

              {offerFindings.length === 0 ? (
                <div className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-black dark:text-emerald-100 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Aucun mot-clé d’alerte OIT détecté dans ce texte. Effectuez néanmoins toujours la double vérification du registre d’entreprise (Atelier 4) et du portail consulaire officiel.
                  </span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {offerFindings.map((f, idx) => (
                    <li
                      key={idx}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1"
                    >
                      <div className="flex items-center gap-1.5 font-poppins font-bold">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 ${
                            f.severity === 'critique' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                          }`}
                        />
                        <span className={f.severity === 'critique' ? 'text-red-700 dark:text-red-300' : 'text-amber-800 dark:text-amber-300'}>
                          {f.severity === 'critique' ? 'CRITIQUE · ' : 'VIGILANCE · '}
                          {f.label}
                        </span>
                      </div>
                      <p className="text-black dark:text-slate-200 leading-relaxed">{f.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right: Salary vs Cost of Living Comparator */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                Comparateur Salaire promis vs Réalité locale
              </h3>
              <p className="text-xs text-black dark:text-slate-200">
                Vérifiez si la somme annoncée est crédible face au salaire légal d’entrée et aux dépenses réelles sur place (OIT / Eurostat / Numbeo).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="lab-salary-country" className="block font-semibold text-black dark:text-slate-200 mb-1">
                  Pays annoncé
                </label>
                <select
                  id="lab-salary-country"
                  value={salaryCountryId}
                  onChange={(e) => setSalaryCountryId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
                >
                  {COUNTRY_BENCHMARKS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="lab-salary-amount" className="block font-semibold text-black dark:text-slate-200 mb-1">
                  Salaire promis ({selectedBenchmark.currency} / mois)
                </label>
                <input
                  id="lab-salary-amount"
                  type="number"
                  min={0}
                  value={promisedSalary}
                  onChange={(e) => setPromisedSalary(e.target.value)}
                  className="w-full px-3 py-2 font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
                />
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Salaire minimum net de référence :</span>
                <strong className="text-black dark:text-white">
                  {selectedBenchmark.minNetMonthly} {selectedBenchmark.currency}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Fourchette d’entrée courante (net) :</span>
                <strong className="text-black dark:text-white">
                  {selectedBenchmark.typicalEntryNetLow} – {selectedBenchmark.typicalEntryNetHigh} {selectedBenchmark.currency}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Chambre / studio moyen estimé :</span>
                <strong className="text-black dark:text-white">
                  - {selectedBenchmark.avgRoomOrStudioRent} {selectedBenchmark.currency}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Alimentation + transports locaux :</span>
                <strong className="text-black dark:text-white">
                  - {selectedBenchmark.avgLivingAndTransport} {selectedBenchmark.currency}
                </strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="font-semibold text-[#0C4A6E] dark:text-[#FACC15]">Reste maximal réaliste avant impôt/envoi :</span>
                <strong className="text-[#0C4A6E] dark:text-[#FACC15]">
                  ~{Math.max(0, realisticLeftoverMax)} {selectedBenchmark.currency}/mois
                </strong>
              </div>
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-2">
              {salaryIsUnrealistic ? (
                <div className="flex items-start gap-2 text-red-700 dark:text-red-300 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Promesse irréaliste : {parsedPromisedSalary} {selectedBenchmark.currency} dépasse nettement le niveau réel du marché d’entrée en {selectedBenchmark.name}. Signal classique d’appât frauduleux.
                  </span>
                </div>
              ) : (
                <p className="text-black dark:text-slate-200 leading-relaxed">
                  <strong>Règle locale :</strong> {selectedBenchmark.legalNote}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={selectedBenchmark.consularUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] font-semibold hover:underline"
                >
                  <span>{selectedBenchmark.consularLabel}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://www.numbeo.com/cost-of-living/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] font-semibold hover:underline"
                >
                  <span>Comparer loyers sur Numbeo</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          STATION 4 : VÉRIFICATEUR ENTREPRISE, MAPS & REGISTRES LÉGAUX
         ============================================================ */}
      {activeStation === 'registry_maps' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h3 className="font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white">
              Atelier 4 · Lancement direct dans Google Maps, Google Recherche et les registres officiels
            </h3>
            <p className="text-xs sm:text-sm text-black dark:text-slate-200">
              Saisissez le nom d’une entreprise ou agence et son adresse : le laboratoire prépare automatiquement vos requêtes cliquables vers les bases officielles gratuites.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="lab-comp-name" className="block font-semibold text-black dark:text-slate-200 mb-1">
                Nom de l’entreprise ou agence
              </label>
              <input
                id="lab-comp-name"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex : Groupe Logistique Atlantique"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="lab-comp-addr" className="block font-semibold text-black dark:text-slate-200 mb-1">
                Adresse postale inscrite sur le contrat
              </label>
              <input
                id="lab-comp-addr"
                type="text"
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
                placeholder="Ex : 12 Rue Principale, Paris"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="lab-comp-country" className="block font-semibold text-black dark:text-slate-200 mb-1">
                Pays annoncé
              </label>
              <select
                id="lab-comp-country"
                value={companyCountry}
                onChange={(e) => setCompanyCountry(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-white"
              >
                <option value="France">France</option>
                <option value="Italie">Italie</option>
                <option value="Espagne">Espagne</option>
                <option value="Grèce">Grèce</option>
                <option value="Canada">Canada / Québec</option>
                <option value="Émirats arabes unis">Émirats arabes unis / Golfe</option>
                <option value="Afrique subsaharienne">Afrique subsaharienne (OHADA/CEDEAO)</option>
              </select>
            </div>
          </div>

          {/* Primary generated actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-3 text-xs font-poppins font-semibold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#075985] transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <MapPin className="w-4 h-4 text-[#FACC15] shrink-0" />
                <span className="truncate">Localiser sur Google Maps</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            <a
              href={googleCompanyAlertUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-3 text-xs font-poppins font-semibold bg-[#FACC15] text-[#0C4A6E] rounded-lg hover:bg-yellow-300 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Search className="w-4 h-4 shrink-0" />
                <span className="truncate">Google « arnaque / avis »</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            <a
              href={openCorporatesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-3 text-xs font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-black dark:text-white rounded-lg hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <FileSearch className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15] shrink-0" />
                <span className="truncate">Chercher sur OpenCorporates</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            <a
              href={annuaireFranceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-3 text-xs font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-black dark:text-white rounded-lg hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Building2 className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15] shrink-0" />
                <span className="truncate">Annuaire Entreprises (FR)</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>

          {/* All Country Registries & Consular Portals Quick Grid */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
              Registres officiels par zone géographique et portails consulaires gratuits
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {[
                { name: 'France · Infogreffe (RCS)', url: 'https://www.infogreffe.fr/' },
                { name: 'France · France-Visas officiel', url: 'https://france-visas.gouv.fr/' },
                { name: 'Italie · Registro Imprese', url: 'https://www.registroimprese.it/' },
                { name: 'Italie · Vistoperitalia officiel', url: 'https://vistoperitalia.esteri.it/' },
                { name: 'UE · Portail e-Justice Entreprises', url: 'https://e-justice.europa.eu/' },
                { name: 'UE · Vérification TVA VIES', url: 'https://ec.europa.eu/taxation_customs/vies/' },
                { name: 'Espagne · BOE & Exteriores', url: 'https://www.exteriores.gob.es/' },
                { name: 'Grèce · GEMI & Gov.gr', url: 'https://www.businessportal.gr/' },
                { name: 'Canada · Corporations Canada', url: 'https://ised-isde.gc.ca/' },
                { name: 'Québec · Registraire entreprises', url: 'https://www.registreentreprises.gouv.qc.ca/' },
                { name: 'Canada · Conseillers agréés CCIC', url: 'https://college-ic.ca/' },
                { name: 'Golfe · UAE NER & MOHRE', url: 'https://ner.economy.gov.ae/' },
              ].map((reg) => (
                <a
                  key={reg.url}
                  href={reg.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-[#0369A1] dark:hover:border-[#FACC15] text-black dark:text-slate-100 bg-slate-50/50 dark:bg-slate-950 transition-colors"
                >
                  <span className="font-medium truncate">{reg.name}</span>
                  <ExternalLink className="w-3 h-3 text-[#0369A1] dark:text-[#FACC15] shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          STATION 5 : DÉCODEUR QR CODE SUR PLACE & GOOGLE LENS
         ============================================================ */}
      {activeStation === 'qr_lens' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                Décodeur de QR Code sur place (sans quitter le cours)
              </h3>
              <p className="text-xs text-black dark:text-slate-200 leading-relaxed">
                Les faux contrats et fausses cartes consulaires contiennent souvent un QR code renvoyant vers un faux site. Importez une photo ou capture d’écran (PNG/JPG) : le navigateur lit le QR code localement et analyse le lien caché.
              </p>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-sky-300 dark:border-slate-700 rounded-xl bg-sky-50/40 dark:bg-slate-950 cursor-pointer hover:bg-sky-50 dark:hover:bg-slate-900 transition-colors text-center">
              <Upload className="w-6 h-6 text-[#0369A1] dark:text-[#FACC15]" />
              <span className="font-poppins text-xs sm:text-sm font-semibold text-[#0C4A6E] dark:text-white">
                Sélectionner une image contenant un QR code (PNG, JPG)
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400">
                Analyse 100 % locale dans votre navigateur : aucun document personnel envoyé en ligne
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleQrFileUpload(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>

            {qrPreviewSrc && (
              <div className="flex items-start gap-4 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <img
                  src={qrPreviewSrc}
                  alt="Aperçu du document importé pour décodage QR"
                  className="w-20 h-20 object-contain rounded border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                  {qrScanStatus === 'scanning' && <p className="font-semibold">Lecture du QR code en cours…</p>}
                  {qrScanStatus === 'found' && (
                    <>
                      <p className="font-poppins font-bold text-emerald-700 dark:text-emerald-300">
                        Contenu extrait du QR code :
                      </p>
                      <p className="font-mono break-all text-black dark:text-white bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                        {qrDecodedText}
                      </p>
                    </>
                  )}
                  {qrScanStatus === 'not_found' && (
                    <p className="text-amber-800 dark:text-amber-300 font-medium">
                      Aucun QR code détecté sur cette image. Pour vérifier si une photo de chantier ou d’affiche a été volée sur Internet, utilisez Google Lens ci-contre.
                    </p>
                  )}
                  {qrScanStatus === 'error' && (
                    <p className="text-red-700 dark:text-red-300">Impossible de lire ce fichier image.</p>
                  )}
                </div>
              </div>
            )}

            {qrDecodedUrlInspection && qrDecodedUrlInspection.valid && (
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 text-xs">
                <p className="font-poppins font-bold text-[#0C4A6E] dark:text-[#FACC15]">
                  Contrôle automatique du lien caché : {qrDecodedUrlInspection.rootDomain}
                </p>
                <p className="text-black dark:text-slate-100">{qrDecodedUrlInspection.headline}</p>
                <a
                  href={qrDecodedUrlInspection.safeBrowsingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#0369A1] dark:text-sky-300 font-semibold hover:underline"
                >
                  <span>Vérifier ce lien sur Google Safe Browsing</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15]" />
              <h3 className="font-poppins text-base font-bold text-[#0C4A6E] dark:text-white">
                Recherche d’image inversée (Google Lens)
              </h3>
            </div>
            <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-black dark:text-slate-100 leading-relaxed">
              <li>Enregistrez la photo du chantier, de l’usine ou du « bureau de l’agence » sur votre téléphone.</li>
              <li>Ouvrez Google Lens via le bouton officiel ci-dessous.</li>
              <li>Chargez la photo : si elle apparaît sur un article vieux de 5 ans ou dans un autre pays, l’offre utilise une photo volée.</li>
            </ol>
            <a
              href="https://lens.google/"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-between px-4 py-3 text-xs font-poppins font-semibold bg-[#FACC15] text-[#0C4A6E] rounded-lg hover:bg-yellow-300 transition-colors"
            >
              <span>Ouvrir Google Lens (recherche par photo)</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
          </div>
        </div>
      )}

      {/* ============================================================
          STATION 6 : RÉPERTOIRE COMPLET DES LIENS CLIQUABLES
         ============================================================ */}
      {activeStation === 'directory' && (
        <div className="space-y-6">
          {OFFICIAL_TOOL_DIRECTORY.map((group) => (
            <div
              key={group.category}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
            >
              <div>
                <h3 className="font-poppins text-base sm:text-lg font-bold text-[#0C4A6E] dark:text-white">
                  {group.category}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{group.description}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {group.items.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#0369A1] dark:hover:border-[#FACC15] bg-slate-50/60 dark:bg-slate-950 flex flex-col justify-between gap-2 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-poppins text-xs sm:text-sm font-bold text-[#0C4A6E] dark:text-white group-hover:text-[#0369A1] dark:group-hover:text-[#FACC15]">
                          {item.name}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#FACC15] shrink-0" />
                      </div>
                      <p className="text-xs text-black dark:text-slate-200 leading-relaxed">{item.purpose}</p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {item.url.replace(/^https?:\/\//, '')}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
