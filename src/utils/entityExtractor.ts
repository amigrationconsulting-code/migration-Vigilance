import type { ExtractedVerificationEntities } from '../types/domain.ts';

function uniqueClean(items: string[], maxItems = 25, maxLen = 180): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const val = raw.trim().replace(/^[•\-–,;:\s]+|[),.;:\s]+$/g, '');
    if (!val || val.length < 2) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val.slice(0, maxLen));
    if (out.length >= maxItems) break;
  }
  return out;
}

const KNOWN_COUNTRIES = [
  'Côte d’Ivoire',
  "Côte d'Ivoire",
  'Canada',
  'France',
  'Belgique',
  'Suisse',
  'Allemagne',
  'Italie',
  'Espagne',
  'Portugal',
  'Royaume-Uni',
  'États-Unis',
  'Etats-Unis',
  'USA',
  'Maroc',
  'Tunisie',
  'Algérie',
  'Sénégal',
  'Mali',
  'Burkina Faso',
  'Ghana',
  'Togo',
  'Bénin',
  'Niger',
  'Guinée',
  'Cameroun',
  'Gabon',
  'Émirats arabes unis',
  'Dubaï',
  'Qatar',
  'Arabie saoudite',
  'Turquie',
  'Luxembourg',
  'Pologne',
  'Australie',
];

export function extractDeterministicEntities(
  rawText: string,
  hints?: {
    websiteUrl?: string;
    contactEmail?: string;
    contactPhone?: string;
    organizationName?: string;
    originCountry?: string;
    destinationCountry?: string;
    socialLinks?: string;
  }
): ExtractedVerificationEntities {
  const combined = [
    rawText || '',
    hints?.websiteUrl || '',
    hints?.contactEmail || '',
    hints?.contactPhone || '',
    hints?.socialLinks || '',
  ]
    .filter(Boolean)
    .join('\n');

  // Emails
  const emailMatches: string[] = Array.from(
    combined.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g) || []
  );
  if (hints?.contactEmail && hints.contactEmail.includes('@')) {
    emailMatches.unshift(hints.contactEmail);
  }

  // Websites / URLs
  const urlMatches: string[] = Array.from(
    combined.match(/(?:https?:\/\/|www\.)[^\s"'<>()]+/gi) || []
  );
  if (hints?.websiteUrl) urlMatches.unshift(hints.websiteUrl);

  // Social networks & messaging references
  const socialMatches: string[] = [];
  for (const u of urlMatches) {
    if (/(facebook\.com|fb\.com|instagram\.com|tiktok\.com|t\.me|telegram\.|wa\.me|chat\.whatsapp\.com|linkedin\.com|twitter\.com|x\.com|youtube\.com)/i.test(u)) {
      socialMatches.push(u);
    }
  }
  const socialTextMatches =
    combined.match(/(?:WhatsApp|Telegram|Facebook|TikTok|Instagram|LinkedIn|Twitter|X)\s*[:\-]?\s*([^\n,;]{2,80})/gi) || [];
  socialMatches.push(...socialTextMatches);
  if (hints?.socialLinks) {
    socialMatches.push(...hints.socialLinks.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean));
  }

  // Phone numbers (international + West African / European / North American formats)
  const phoneCandidates =
    combined.match(/(?:\+|00)?\d{1,3}[\s.\-]?\(?\d{1,4}\)?(?:[\s.\-]?\d{2,4}){2,5}/g) || [];
  const phones = phoneCandidates.filter((p) => {
    const digits = p.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15 && !/^(19|20)\d{6}$/.test(digits);
  });
  if (hints?.contactPhone && /\d{6,}/.test(hints.contactPhone)) {
    phones.unshift(hints.contactPhone);
  }

  // Countries
  const countriesFound: string[] = [];
  if (hints?.originCountry) countriesFound.push(hints.originCountry);
  if (hints?.destinationCountry) countriesFound.push(hints.destinationCountry);
  const lower = combined.toLowerCase();
  for (const c of KNOWN_COUNTRIES) {
    if (lower.includes(c.toLowerCase())) {
      countriesFound.push(c);
    }
  }

  // Addresses (Rue, Avenue, Boulevard, Quartier, BP, Suite, Immeuble, Postal)
  const addressMatches =
    combined.match(
      /(?:(?:adresse|domicile|si[èe]ge|localisation|bureau)\s*[:\-]?\s*)?(?:\d{1,5}[,\s]+)?(?:rue|avenue|av\.|boulevard|bd|blvd|route|quartier|cocody|plateau|marcory|yopougon|treichville|abobo|b\.?p\.?|bo[îi]te postale|immeuble|résidence|suite|street|st\.|road|rd\.)[^\n;]{4,95}/gi
    ) || [];

  // Identifiers (RCCM, SIRET, SIREN, NIF, IBAN, Visa/Contract Refs)
  const idMatches = [
    ...(combined.match(/(?:RCCM|SIRET|SIREN|NIF|N°\s*d['’]enregistrement|Agrément|Licence|Réf\.?|Dossier|Visa|Contrat)\s*[:#\-]?\s*[A-Z0-9\-\/]{4,40}/gi) || []),
    ...(combined.match(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,28}\b/g) || []), // IBAN
  ];

  // Financial mentions
  const financialMatches =
    combined.match(
      /(?:\d[\d\s.,]{1,12}\s*(?:FCFA|XOF|EUR|€|USD|\$|CAD|GBP|£)|(?:FCFA|XOF|EUR|USD|CAD)\s*\d[\d\s.,]{1,12}|(?:Western Union|MoneyGram|Ria|Wave|Orange Money|MTN Mobile Money|Moov Money|USDT|Bitcoin)[^\n,;]{0,50})/gi
    ) || [];

  // Dates
  const dateMatches =
    combined.match(
      /\b(?:\d{1,2}[\/\-]\d{1,2}[\/\-](?:19|20)\d{2}|(?:19|20)\d{2}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}\s+(?:janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)\s+(?:19|20)\d{2})\b/gi
    ) || [];

  const organizations: string[] = [];
  if (hints?.organizationName) organizations.push(hints.organizationName);
  const orgMatches =
    combined.match(
      /\b(?:Groupe|Cabinet|Agence|Entreprise|Société|Societe|Fondation|Institut|Université|Universite|Programme|Consulat|Ambassade|Ministère|Ministere|Centre)\s+[A-ZÀ-Ö][A-Za-zÀ-ÖØ-öø-ÿ0-9'’\-\s]{2,55}/g
    ) || [];
  organizations.push(...orgMatches.map((m) => m.replace(/[\r\n]+/g, ' ').trim()));

  const personNames: string[] = [];
  const personMatches =
    combined.match(
      /\b(?:M\.|Mme|Mr|Dr|Directeur|Responsable|Contact)\s+[A-ZÀ-Ö][A-Za-zÀ-ÖØ-öø-ÿ'\-]{2,30}(?:\s+[A-ZÀ-Ö][A-Za-zÀ-ÖØ-öø-ÿ'\-]{2,30})?/g
    ) || [];
  personNames.push(...personMatches.map((m) => m.trim()));

  return {
    emails: uniqueClean(emailMatches),
    phones: uniqueClean(phones),
    websites: uniqueClean(urlMatches),
    socialNetworks: uniqueClean(socialMatches),
    addresses: uniqueClean(addressMatches),
    locations: [],
    countries: uniqueClean(countriesFound),
    organizations: uniqueClean(organizations),
    personNames: uniqueClean(personNames),
    identifiers: uniqueClean(idMatches),
    financialMentions: uniqueClean(financialMatches),
    datesAndDeadlines: uniqueClean(dateMatches),
  };
}

export function mergeExtractedEntities(
  base?: Partial<ExtractedVerificationEntities> | null,
  extra?: Partial<ExtractedVerificationEntities> | null
): ExtractedVerificationEntities {
  return {
    emails: uniqueClean([...(base?.emails || []), ...(extra?.emails || [])]),
    phones: uniqueClean([...(base?.phones || []), ...(extra?.phones || [])]),
    websites: uniqueClean([...(base?.websites || []), ...(extra?.websites || [])]),
    socialNetworks: uniqueClean([...(base?.socialNetworks || []), ...(extra?.socialNetworks || [])]),
    addresses: uniqueClean([...(base?.addresses || []), ...(extra?.addresses || [])]),
    locations: uniqueClean([...(base?.locations || []), ...(extra?.locations || [])]),
    countries: uniqueClean([...(base?.countries || []), ...(extra?.countries || [])]),
    organizations: uniqueClean([...(base?.organizations || []), ...(extra?.organizations || [])]),
    personNames: uniqueClean([...(base?.personNames || []), ...(extra?.personNames || [])]),
    identifiers: uniqueClean([...(base?.identifiers || []), ...(extra?.identifiers || [])]),
    financialMentions: uniqueClean([...(base?.financialMentions || []), ...(extra?.financialMentions || [])]),
    datesAndDeadlines: uniqueClean([...(base?.datesAndDeadlines || []), ...(extra?.datesAndDeadlines || [])]),
  };
}

export function countExtractedEntities(entities?: ExtractedVerificationEntities | null): number {
  if (!entities) return 0;
  return (
    (entities.emails?.length || 0) +
    (entities.phones?.length || 0) +
    (entities.websites?.length || 0) +
    (entities.socialNetworks?.length || 0) +
    (entities.addresses?.length || 0) +
    (entities.locations?.length || 0) +
    (entities.countries?.length || 0) +
    (entities.organizations?.length || 0) +
    (entities.personNames?.length || 0) +
    (entities.identifiers?.length || 0) +
    (entities.financialMentions?.length || 0) +
    (entities.datesAndDeadlines?.length || 0)
  );
}

export function serializeBoundedJson(obj: Record<string, unknown>, maxLen: number): string {
  const full = JSON.stringify(obj);
  if (full.length <= maxLen) return full;

  const clone: Record<string, unknown> = { ...obj };
  for (const key of Object.keys(clone)) {
    const val = clone[key];
    if (Array.isArray(val) && val.length > 6) {
      clone[key] = val.slice(0, 6);
    } else if (typeof val === 'string' && val.length > 1500) {
      clone[key] = `${val.slice(0, 1497)}...`;
    }
    const candidate = JSON.stringify(clone);
    if (candidate.length <= maxLen) return candidate;
  }

  for (const key of Object.keys(clone)) {
    const val = clone[key];
    if (typeof val === 'string' && val.length > 400) {
      clone[key] = `${val.slice(0, 397)}...`;
    }
    const candidate = JSON.stringify(clone);
    if (candidate.length <= maxLen) return candidate;
  }

  return JSON.stringify({
    authenticityVerdict: obj.authenticityVerdict || 'douteux_a_verifier',
    authenticityScore: obj.authenticityScore ?? 50,
    verdictLabel: String(obj.verdictLabel || '').slice(0, 160),
    executiveSummary: String(obj.executiveSummary || '').slice(0, 1200),
    extractedEntities: obj.extractedEntities,
    disclaimer: String(obj.disclaimer || '').slice(0, 250),
    generatedAt: obj.generatedAt || new Date().toISOString(),
  }).slice(0, maxLen);
}

