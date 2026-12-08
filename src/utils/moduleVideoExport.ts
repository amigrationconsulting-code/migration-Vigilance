import {
  TRAINING_AUDIO_SLIDESHOW_IMAGES,
} from '../data/trainingCatalog';
import {
  getIvorianVoiceForModule,
  getModuleAudioStreamUrl,
  type IvorianVoiceId,
} from '../lib/ivorianVoiceStore';
import {
  TrainingDefinitionItem,
  TrainingModuleRecord,
  TrainingSectionBlock,
} from '../types/domain';

export interface NarrationStat {
  headline: string;
  caption: string;
}

export interface NarrationTheme {
  theme: string;
  definition?: string;
}

export interface NarrationSegment {
  index: number;
  text: string;
  startChar: number;
  endChar: number;
  startRatio: number;
  endRatio: number;
  image: { src: string; alt: string };
  stats: NarrationStat[];
  themePopup: NarrationTheme | null;
}

/**
 * Selects a real contextual photo matching what the trainer is speaking about
 * at this exact sentence, prioritizing generated visual anchors (visa, refugee,
 * Central Africa map, West/North Africa map, irregular migrant crowds) alongside
 * all curated user photographs.
 */
export function pickImageForSentence(
  sentence: string,
  sentenceIndex: number,
  prevImageSrc: string,
  fallbackImg: { src: string; alt: string }
): { src: string; alt: string } {
  const s = sentence.toLowerCase();
  const findByFragment = (frag: string) =>
    TRAINING_AUDIO_SLIDESHOW_IMAGES.find((img) => img.src.includes(frag));

  const candidates: Array<{ src: string; alt: string }> = [];
  const pushFrag = (frag: string) => {
    const found = findByFragment(frag);
    if (found && !candidates.some((c) => c.src === found.src)) {
      candidates.push(found);
    }
  };

  // Geographic corridors & regions of Africa (maps with highlighted regions)
  if (/(afrique centrale|cameroun|tchad|centrafrique|gabon|congo|guinée équatoriale)/i.test(s)) {
    pushFrag('audio_africa_central_map');
  }
  if (/(afrique de l['’]ouest|afrique du nord|cedeao|ecowas|sahel|maghreb|côte d['’]ivoire|mali|sénégal|burkina|niger|guinée|togo|bénin|ghana|nigeria|corridor|itinéraire|mobilité intra)/i.test(s)) {
    pushFrag('audio_africa_west_north_map');
  }
  if (/\bafrique\b/i.test(s)) {
    pushFrag('audio_africa_west_north_map');
    pushFrag('audio_africa_central_map');
  }

  // Visa & official travel documents
  if (/(visa|schengen|vignette|ambassade|consulat|france-visas|vistoperitalia|autorisation d['’]entrée)/i.test(s)) {
    pushFrag('audio_visa_passport');
    pushFrag('visa_schengen');
    pushFrag('istockphoto-2194739313');
    pushFrag('passeport-png-carte-embarquement');
  }

  // Refugees, asylum, Geneva Convention
  if (/(réfugié|r[ée]fugier|asile|persécution|convention de genève|hcr|unhcr|déplacé|fuir la guerre)/i.test(s)) {
    pushFrag('audio_refugees_aid');
    pushFrag('crowds-refugees-carrying');
    pushFrag('istockphoto-621595930');
    pushFrag('Migrants_0');
  }

  // Thousands of irregular / clandestine migrants on the road or desert
  if (/(milliers de migrants|clandestin|sans papiers|foules|groupe.*migrant|travers[ée]e du d[ée]sert|désert|convoi|frontière|libye|tunisie|algérie|maroc)/i.test(s)) {
    pushFrag('audio_migrants_crowd');
    pushFrag('long-road-with-migrants');
    pushFrag('groupe-personnes-marchent');
    pushFrag('istockphoto-483669052');
    pushFrag('92bc8310-2585-11ee');
  }

  // Agricultural & forced labor / debt bondage
  if (/(agricol|récolte|ferme|champ|cueillette|tomate|olive|travail forcé|28 millions|dette|ouvrier|saisonnier|exploitation)/i.test(s)) {
    pushFrag('farmers_carrying_the_harvest');
    pushFrag('images__47__');
  }

  // Employment contract, construction, salary scams
  if (/(chantier|bâtiment|btp|logistique|usine|salaire|contrat|emploi|recrutement|embauche|poste|offre)/i.test(s)) {
    pushFrag('avocat-virginie-langlet');
    pushFrag('images__49__');
    pushFrag('construction_worker_site');
    pushFrag('candidat-feminin');
  }

  // Maritime crossing / irregular boats
  if (/(mer|méditerranée|embarcation|canot|bateau|naufrage|sauvetage|passeur|périlleux|irréguli)/i.test(s)) {
    pushFrag('92bc8310-2585-11ee');
    pushFrag('33296b50-f874-11ec');
    pushFrag('44687527_605');
    pushFrag('06dea42c0d80');
    pushFrag('sea_rescue_migrants');
    pushFrag('audio_migrants_crowd');
  }

  // Airport, passport, regular travel, boarding pass
  if (/(document|lettre|logo|tampon|formulaire|signature|dossier|passeport|qr|biométr|régulière|avion|aéroport|billet)/i.test(s)) {
    pushFrag('passeport-png-carte-embarquement');
    pushFrag('audio_visa_passport');
    pushFrag('istockphoto-2194739313');
    pushFrag('istockphoto-1335918312');
    pushFrag('images__51__');
  }

  // Global stats & mobility
  if (/(migrant|migration|304 millions|3,7|48|77|mobilité|déplacement)/i.test(s)) {
    pushFrag('istockphoto-1335918312');
    pushFrag('audio_migrants_crowd');
    pushFrag('istockphoto-621595930');
    pushFrag('Migrants_0');
    pushFrag('images__51__');
  }

  // Distress, abuse, trauma, isolation
  if (/(détresse|victime|violence|peur|isolement|bless|abus|traumat|honte|moquerie|domestique)/i.test(s)) {
    pushFrag('depressed-black-woman');
    pushFrag('istockphoto-1987156668');
    pushFrag('medecin-noir-s-ouvre');
    pushFrag('femme-hispanique-age-moyen');
    pushFrag('help-hdr_');
  }

  // Protection, help lines, reception, return & reintegration
  if (/(1308|116|110|170|185|1399|secours|orient|protection|confidentiel|ne pas nuire|accueil|écouter|retour|réinsertion)/i.test(s)) {
    pushFrag('help-hdr_');
    pushFrag('couple-pulling-luggage');
    pushFrag('medecin-noir-s-ouvre');
    pushFrag('audio_refugees_aid');
  }

  // Scams, fake websites, HTTPS, mobile money fraud
  if (/(faux site|arnaque|missing migrants|cadenas|https|rumeur|800 000|350 000|250 000|100 000|mobile money|fraude|frais)/i.test(s)) {
    pushFrag('93231943-09de-44f5');
    pushFrag('cyberattaque-service-public');
    pushFrag('avocat-virginie-langlet');
    pushFrag('photo-recadree-jeune-homme');
  }

  // AI prompts & digital checks
  if (/(intelligence artificielle|gemini|chatgpt|ia\b|prompt|tradui|anonymis)/i.test(s)) {
    pushFrag('images__48__');
    pushFrag('concept-systeme-gestion-documents');
    pushFrag('equipe-activites-travaillant');
  }

  // Google, Lens, Maps, smartphone & legal registries
  if (/(google|lens|maps|registre|opencorporates|infogreffe|site officiel|internet|smartphone|ordinateur|vérif|portail)/i.test(s)) {
    pushFrag('chauffage-clim-outils-numeriques');
    pushFrag('concept-systeme-gestion-documents');
    pushFrag('93231943-09de-44f5');
    pushFrag('photo-recadree-jeune-homme');
  }

  // Community discussions, neighborhoods, workshops
  if (/(causerie|communauté|quartier|village|arbre|jeunes|femmes|sensibilis|parents|famille)/i.test(s)) {
    pushFrag('istockphoto-1092338814');
    pushFrag('istockphoto-1167640487');
    pushFrag('istockphoto-1083847696');
    pushFrag('community_workshop_africa');
    pushFrag('community_discussion');
    pushFrag('community_kenya');
    pushFrag('abuja-nigeria');
  }

  // Action plan, team, governance
  if (/(plan d’action|rubrique|calendrier|partenaires|comité|équipe|restitution|stratégie)/i.test(s)) {
    pushFrag('filters_quality_90');
    pushFrag('dirigeants-entreprises');
    pushFrag('community_kenya');
    pushFrag('vue-laterale-groupe');
  }

  // Destination countries
  if (/(italie|espagne|france|grèce|canada|golfe|europe|pays de destination)/i.test(s)) {
    pushFrag('audio_visa_passport');
    pushFrag('visa_schengen');
    pushFrag('istockphoto-2194739313');
    pushFrag('06dea42c0d80');
  }

  // Prefer the strongest semantic match that changes frame when an exact contextual trigger matched
  if (candidates.length > 0) {
    const fresh = candidates.find((c) => c.src !== prevImageSrc);
    if (fresh) return fresh;
    return candidates[0];
  }

  // Fallback rotation across curated pool
  if (TRAINING_AUDIO_SLIDESHOW_IMAGES.length > 0) {
    for (let offset = 0; offset < TRAINING_AUDIO_SLIDESHOW_IMAGES.length; offset += 1) {
      const idx = (sentenceIndex + offset) % TRAINING_AUDIO_SLIDESHOW_IMAGES.length;
      const galleryImg = TRAINING_AUDIO_SLIDESHOW_IMAGES[idx];
      if (galleryImg.src !== prevImageSrc) {
        return galleryImg;
      }
    }
  }

  return fallbackImg;
}

export function extractStatsFromSentence(sentence: string): NarrationStat[] {
  const results: NarrationStat[] = [];
  const seen = new Set<string>();
  const add = (headline: string, caption: string) => {
    const key = headline.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push({ headline: headline.trim(), caption: caption.trim() });
  };

  const patterns: Array<{ regex: RegExp; makeCaption: (m: RegExpExecArray) => string }> = [
    {
      regex: /(\d+(?:[.,]\d+)?\s*(?:millions?|milliards?)(?:\s+de\s+[a-zàâäéèêëîïôöùûüç'-]+){0,3})/gi,
      makeCaption: (m) => {
        if (/migrant/i.test(sentence)) return 'Migrants internationaux dans le monde (OIM / ONU)';
        if (/travail forcé|victime/i.test(sentence)) return 'Personnes en travail forcé dans le monde (OIT)';
        return m[0];
      },
    },
    {
      regex: /(\d+(?:[.,]\d+)?\s*(?:%|pour\s+cent))/gi,
      makeCaption: () => {
        if (/femme/i.test(sentence)) return 'Part des femmes parmi les migrants internationaux';
        if (/population mondiale/i.test(sentence)) return 'Part de la population mondiale migrante';
        if (/afrique/i.test(sentence)) return 'Mobilité intra-régionale Afrique Ouest & Centre';
        return 'Donnée statistique clé';
      },
    },
    {
      regex: /(\d+(?:\s*\d{3})*\s*(?:FCFA|francs?\s*CFA|francs?|€|euros?|\$|dollars?))/gi,
      makeCaption: () => 'Montant ou seuil financier cité dans le module',
    },
    {
      regex: /(\d+\s+(?:indicateurs?|outils?|étapes?|rubriques?|questions?|signaux?|cas|domaines?|portails?))/gi,
      makeCaption: () => 'Repère méthodologique clé',
    },
    {
      regex: /\b(onze\s+indicateurs|cinq\s+outils|six\s+étapes|huit\s+rubriques)\b/gi,
      makeCaption: () => 'Repère clé énoncé à l’audio',
    },
    {
      regex: /\b(1308|116|110|111|170|185|1399|112)\b/g,
      makeCaption: (m) => {
        const code = m[1];
        if (code === '1308') return 'Numéro vert CNLTP (Traite des personnes)';
        if (code === '116') return 'Ligne Allô Enfance en danger';
        if (code === '1399') return 'Agence Emploi Jeunes (AEJ)';
        if (code === '185') return 'SAMU · Urgences médicales';
        if (code === '112') return 'Numéro d’urgence unique européen';
        return 'Ligne d’urgence et de secours officielle';
      },
    },
    {
      regex: /\b(2024|2025|2026|1951|2000)\b/g,
      makeCaption: (m) => {
        if (m[1] === '1951') return 'Convention de Genève (Statut des réfugiés)';
        if (m[1] === '2000') return 'Protocoles de Palerme (ONU)';
        return `Année de référence (${m[1]})`;
      },
    },
  ];

  for (const p of patterns) {
    let m: RegExpExecArray | null;
    while ((m = p.regex.exec(sentence)) !== null) {
      const normalized = m[1]
        .replace(/pour\s+cent/gi, '%')
        .replace(/\bonze\b/gi, '11')
        .replace(/\bcinq\b/gi, '5')
        .replace(/\bsix\b/gi, '6')
        .replace(/\bhuit\b/gi, '8')
        .replace(/\s+/g, ' ');
      add(normalized, p.makeCaption(m));
      if (results.length >= 2) break;
    }
    if (results.length >= 2) break;
  }

  return results;
}

export function extractThemeFromSentence(
  sentence: string,
  definitions: TrainingDefinitionItem[],
  sections: TrainingSectionBlock[],
  prevTheme: string
): NarrationTheme | null {
  const s = sentence.toLowerCase();

  for (const def of definitions) {
    const cleanTerm = def.term.replace(/\([^)]*\)/g, '').trim();
    const keywords = cleanTerm
      .toLowerCase()
      .split(/[\s,/–-]+/)
      .filter((w) => w.length >= 5 && !['entre', 'selon', 'elles', 'votre'].includes(w));
    if (keywords.some((kw) => s.includes(kw))) {
      return { theme: def.term, definition: def.definition };
    }
  }

  const rules: Array<{ re: RegExp; theme: string; definition?: string }> = [
    {
      re: /(réfugié|convention de genève|persécution)/i,
      theme: 'Statut de réfugié',
      definition: 'Personne protégée par la loi internationale car elle fuit la guerre ou des menaces graves dans son pays.',
    },
    {
      re: /(migration régulière|passeport valide|visa officiel)/i,
      theme: 'Migration régulière et sûre',
      definition: 'Voyager légalement avec un vrai passeport, un visa officiel délivré au consulat et un contrat vérifié.',
    },
    {
      re: /(migration irrégulière|sans papiers|situation irrégulière|passeur)/i,
      theme: 'Risques de la migration irrégulière',
      definition: 'Traverser ou rester sans visa officiel expose au travail non payé, aux rançons et à l’absence de droits.',
    },
    {
      re: /(servitude pour dette|dette|rembourser le billet)/i,
      theme: 'Piège de la servitude pour dette',
      definition: 'Fausse avance de billet ou de logement que l’employeur utilise pour retenir le salaire pendant des mois.',
    },
    {
      re: /(confisquer|confiscation|garder.*passeport|retenir les papiers)/i,
      theme: 'Protection du passeport',
      definition: 'Aucun employeur n’a le droit de garder votre passeport original ou vos papiers d’identité.',
    },
    {
      re: /(traite des personnes|exploiter|protocole de palerm)/i,
      theme: 'Traite des personnes',
      definition: 'Tromper, déplacer ou retenir une personne (avec ou sans frontière) pour profiter de son travail ou l’abuser.',
    },
    {
      re: /(trafic illicite|franchir illégalement)/i,
      theme: 'Trafic illicite de migrants',
      definition: 'Passage illégal et payant d’une frontière internationale organisé par un passeur.',
    },
    {
      re: /(mobile money|transfert|frais|dernier|urgent|24 heures|48 heures)/i,
      theme: 'Signal d’urgence et paiement privé',
      definition: 'Demander de l’argent en urgence sur un numéro privé est l’indice n° 1 d’une arnaque.',
    },
    {
      re: /(google lens|photo volée|rechercher sur google|google maps|cadenas|https)/i,
      theme: 'Vérification gratuite sur smartphone',
      definition: 'Contrôler photo, adresse sur carte et vrai nom du site web avant de faire confiance.',
    },
    {
      re: /(gemini|chatgpt|intelligence artificielle|anonymis)/i,
      theme: 'Prudence avec l’intelligence artificielle',
      definition: 'Toujours effacer noms et numéros privés avant de copier un texte, puis vérifier sur un site officiel.',
    },
    {
      re: /(ne pas nuire|confidentiel|secret|ne jamais.*photo|ne confrontation|pas policier)/i,
      theme: 'Écoute confidentielle & « Ne pas nuire »',
      definition: 'Écouter avec respect, garder le secret et orienter vers les professionnels sans jamais enquêter soi-même.',
    },
    {
      re: /(registres|opencorporates|infogreffe|ccic|registro imprese|rccm)/i,
      theme: 'Vérification dans les registres légaux',
      definition: 'Toute vraie entreprise ou agence de recrutement apparaît gratuitement dans les registres officiels de son pays.',
    },
    {
      re: /(plan d’action|8 rubriques|causerie|comité local)/i,
      theme: 'Action communautaire de proximité',
    },
    {
      re: /(domaine a|domaine b|domaine c|domaine d|domaine e|loyer|coût de la vie)/i,
      theme: 'Enquête réaliste sur le pays cible',
      definition: 'Comparer toujours visa légal, salaire net réel, loyer et risques avant de décider.',
    },
  ];

  for (const r of rules) {
    if (r.re.test(s) && r.theme !== prevTheme) {
      return { theme: r.theme, definition: r.definition };
    }
  }

  const firstHeading = sections[0]?.heading?.replace(/^\d+\.\s*/, '');
  if (!prevTheme && firstHeading) {
    return { theme: firstHeading };
  }
  return null;
}

export function buildNarrationSegments(
  spokenText: string,
  primaryImg: { src: string; alt: string },
  definitions: TrainingDefinitionItem[],
  sections: TrainingSectionBlock[]
): NarrationSegment[] {
  const clean = spokenText.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return [
      {
        index: 0,
        text: '',
        startChar: 0,
        endChar: 0,
        startRatio: 0,
        endRatio: 1,
        image: primaryImg,
        stats: [],
        themePopup: definitions[0]
          ? { theme: definitions[0].term, definition: definitions[0].definition }
          : null,
      },
    ];
  }

  const rawSentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  const sentences = rawSentences.map((s) => s.trim()).filter((s) => s.length > 0);
  const totalChars = Math.max(1, sentences.reduce((acc, s) => acc + s.length, 0));

  let cursor = 0;
  let prevSrc = '';
  let prevTheme = '';
  return sentences.map((sentence, idx) => {
    const startChar = cursor;
    const endChar = cursor + sentence.length;
    const startRatio = startChar / totalChars;
    const endRatio = endChar / totalChars;
    cursor = endChar + 1;

    const pickedImg =
      idx === 0
        ? pickImageForSentence(sentence, 0, '', primaryImg)
        : pickImageForSentence(sentence, idx, prevSrc, primaryImg);
    prevSrc = pickedImg.src;

    const themePopup = extractThemeFromSentence(sentence, definitions, sections, prevTheme);
    if (themePopup) {
      prevTheme = themePopup.theme;
    }

    return {
      index: idx,
      text: sentence,
      startChar,
      endChar,
      startRatio,
      endRatio,
      image: pickedImg,
      stats: extractStatsFromSentence(sentence),
      themePopup,
    };
  });
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const scale = Math.max(dw / img.naturalWidth, dh / img.naturalHeight);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function probeAudioDurationSec(audioUrl: string, fallbackWords: number): Promise<number> {
  return new Promise((resolve) => {
    const el = new Audio();
    el.preload = 'metadata';
    const timer = window.setTimeout(() => {
      resolve(Math.max(15, Math.round(fallbackWords / 2.2)));
    }, 6000);
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      if (Number.isFinite(el.duration) && el.duration > 1) {
        resolve(el.duration);
      } else {
        resolve(Math.max(15, Math.round(fallbackWords / 2.2)));
      }
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      resolve(Math.max(15, Math.round(fallbackWords / 2.2)));
    };
    el.src = audioUrl;
  });
}

function renderPlayerSlideJpeg(
  seg: NarrationSegment,
  img: HTMLImageElement | null,
  module: TrainingModuleRecord,
  isPortrait: boolean,
  totalSegs: number,
  progressRatio: number
): string {
  const W = isPortrait ? 720 : 1280;
  const H = isPortrait ? 1280 : 720;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Base Ocean Blue surface matching restored site player
  ctx.fillStyle = '#0C4A6E';
  ctx.fillRect(0, 0, W, H);

  if (isPortrait) {
    // Portrait layout mirroring mobile player view: Photo top 56%, Ocean Blue control & caption panel bottom 44%
    const imgH = Math.round(H * 0.56);
    if (img) {
      drawCoverImage(ctx, img, 0, 0, W, imgH);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, imgH);
    grad.addColorStop(0, 'rgba(7,43,66,0.42)');
    grad.addColorStop(0.5, 'rgba(7,43,66,0.14)');
    grad.addColorStop(1, 'rgba(12,74,110,0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, imgH);

    // Top badge
    ctx.fillStyle = 'rgba(7,43,66,0.86)';
    roundRectPath(ctx, 28, 28, 360, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`MIGRATION VIGILANCE · MODULE ${module.moduleNumber}`, 44, 58);

    // Popup overlay card near bottom of photo if stats/theme present
    const st = seg.stats[0];
    const th = seg.themePopup;
    if (st || th) {
      const boxY = imgH - 134;
      ctx.fillStyle = st ? '#FFFFFF' : '#072B42';
      roundRectPath(ctx, 28, boxY, W - 56, 104, 14);
      ctx.fill();
      ctx.fillStyle = st ? '#0C4A6E' : '#FACC15';
      ctx.font = 'bold 24px sans-serif';
      const headLine = st ? st.headline : th?.theme || '';
      ctx.fillText(headLine.slice(0, 44), 48, boxY + 42);
      ctx.fillStyle = st ? '#334155' : '#E0F2FE';
      ctx.font = '19px sans-serif';
      const cap = st ? st.caption : th?.definition || '';
      const capLines = wrapCanvasText(ctx, cap, W - 96).slice(0, 2);
      capLines.forEach((ln, i) => ctx.fillText(ln, 48, boxY + 74 + i * 24));
    }

    // Lower Panel
    const py = imgH + 28;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px sans-serif';
    const titleLines = wrapCanvasText(ctx, `Audio · Module ${module.moduleNumber} : ${module.title}`, W - 56).slice(0, 2);
    titleLines.forEach((ln, idx) => ctx.fillText(ln, 28, py + 26 + idx * 34));

    // Module & Theme Highlight Box (no raw spoken transcription)
    const subY = py + 114;
    ctx.fillStyle = '#072B42';
    roundRectPath(ctx, 28, subY, W - 56, 285, 16);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`SÉQUENCE ${seg.index + 1} / ${totalSegs} · ${module.axisName.slice(0, 32)}`, 52, subY + 42);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    const focusHeading = st ? st.headline : th ? th.theme : module.title;
    const focusHeadingLines = wrapCanvasText(ctx, focusHeading, W - 104).slice(0, 2);
    focusHeadingLines.forEach((ln, i) => ctx.fillText(ln, 52, subY + 92 + i * 34));

    ctx.fillStyle = '#E0F2FE';
    ctx.font = '22px sans-serif';
    const focusDetail = st ? st.caption : th?.definition || module.introduction;
    const textLines = wrapCanvasText(ctx, focusDetail, W - 104).slice(0, 4);
    textLines.forEach((ln, i) => ctx.fillText(ln, 52, subY + 172 + i * 32));

    // Bottom Progress Bar
    const barY = H - 76;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRectPath(ctx, 28, barY, W - 56, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    roundRectPath(ctx, 28, barY, Math.max(16, (W - 56) * progressRatio), 12, 6);
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '18px monospace';
    ctx.fillText(`${Math.round(progressRatio * 100)}%`, W - 82, barY - 14);
  } else {
    // Landscape layout mirroring desktop player view: Left 58% Photo, Right 42% Ocean Blue Panel
    const leftW = Math.round(W * 0.58);
    if (img) {
      drawCoverImage(ctx, img, 0, 0, leftW, H);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(7,43,66,0.34)');
    grad.addColorStop(0.55, 'rgba(7,43,66,0.14)');
    grad.addColorStop(1, 'rgba(12,74,110,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, leftW, H);

    // Top pill
    ctx.fillStyle = 'rgba(7,43,66,0.88)';
    roundRectPath(ctx, 28, 28, 360, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`MIGRATION VIGILANCE · MODULE ${module.moduleNumber}`, 44, 56);

    // Spoken stat or theme card at bottom of photo
    const st = seg.stats[0];
    const th = seg.themePopup;
    if (st || th) {
      ctx.fillStyle = st ? '#FFFFFF' : '#072B42';
      roundRectPath(ctx, 28, H - 146, leftW - 56, 118, 14);
      ctx.fill();
      ctx.fillStyle = st ? '#0C4A6E' : '#FACC15';
      ctx.font = 'bold 24px sans-serif';
      const headLine = st ? st.headline : th?.theme || '';
      ctx.fillText(headLine.slice(0, 46), 48, H - 102);
      ctx.fillStyle = st ? '#334155' : '#E0F2FE';
      ctx.font = '18px sans-serif';
      const cap = st ? st.caption : th?.definition || '';
      wrapCanvasText(ctx, cap, leftW - 96)
        .slice(0, 2)
        .forEach((ln, i) => ctx.fillText(ln, 48, H - 68 + i * 24));
    }

    // Right panel
    const rx = leftW + 32;
    const rw = W - rx - 32;
    ctx.fillStyle = '#0C4A6E';
    ctx.fillRect(leftW, 0, W - leftW, H);

    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`FORMATION AUDIO · SÉQUENCE ${module.dayNumber}`, rx, 60);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    wrapCanvasText(ctx, `Module ${module.moduleNumber} : ${module.title}`, rw)
      .slice(0, 3)
      .forEach((ln, idx) => ctx.fillText(ln, rx, 104 + idx * 34));

    // Module Focus Box (no raw spoken transcription)
    const boxY = 230;
    ctx.fillStyle = '#072B42';
    roundRectPath(ctx, rx, boxY, rw, 355, 16);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`AUDIO ILLUSTRÉ (${seg.index + 1}/${totalSegs})`, rx + 24, boxY + 40);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px sans-serif';
    const lFocusTitle = st ? st.headline : th ? th.theme : module.axisName;
    wrapCanvasText(ctx, lFocusTitle, rw - 48)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, rx + 24, boxY + 86 + i * 32));

    ctx.fillStyle = '#E0F2FE';
    ctx.font = '21px sans-serif';
    const lFocusDetail = st ? st.caption : th?.definition || module.introduction;
    wrapCanvasText(ctx, lFocusDetail, rw - 48)
      .slice(0, 5)
      .forEach((ln, i) => ctx.fillText(ln, rx + 24, boxY + 162 + i * 32));

    // Progress Bar
    const barY = H - 66;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRectPath(ctx, rx, barY, rw, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    roundRectPath(ctx, rx, barY, Math.max(16, rw * progressRatio), 12, 6);
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '16px monospace';
    ctx.fillText(`${Math.round(progressRatio * 100)}%`, rx + rw - 44, barY - 12);
  }

  return canvas.toDataURL('image/jpeg', 0.84);
}

/**
 * Generates an MP4 video tailored to the learner's screen orientation (portrait
 * for smartphones, landscape for tablets/desktops), matching the site's visual player,
 * synchronized imagery, pop-ups and audio track, and triggers browser download.
 */
export async function downloadModuleMp4Video(
  module: TrainingModuleRecord,
  segments: NarrationSegment[],
  voiceId?: IvorianVoiceId,
  onProgress?: (label: string) => void
): Promise<void> {
  const activeVoice = voiceId || getIvorianVoiceForModule(module.moduleNumber);
  const isPortrait =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || window.innerHeight > window.innerWidth);
  const orientation: 'portrait' | 'landscape' = isPortrait ? 'portrait' : 'landscape';

  onProgress?.('Préparation de la piste audio et des images...');
  const audioUrl = getModuleAudioStreamUrl(module.moduleNumber, activeVoice);
  const wordCount = segments.reduce((acc, s) => acc + s.text.split(/\s+/).length, 0);
  const totalDurationSec = await probeAudioDurationSec(audioUrl, wordCount);

  // Deduplicate and preload all images referenced across segments
  const uniqueSrcs = Array.from(new Set(segments.map((s) => s.image.src)));
  const imageMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    uniqueSrcs.map(async (src) => {
      const loaded = await loadImageElement(src);
      imageMap.set(src, loaded);
    })
  );

  onProgress?.(`Rendu vidéo MP4 (${isPortrait ? 'Portrait mobile' : 'Paysage ordinateur'})...`);

  const slides = segments.map((seg, idx) => {
    const ratioSpan = Math.max(0.015, seg.endRatio - seg.startRatio);
    const durationSec = Math.max(1.2, Number((ratioSpan * totalDurationSec).toFixed(2)));
    const progress = (seg.startRatio + seg.endRatio) / 2;
    const jpegBase64 = renderPlayerSlideJpeg(
      seg,
      imageMap.get(seg.image.src) || null,
      module,
      isPortrait,
      segments.length,
      idx === segments.length - 1 ? 1 : progress
    );
    return { jpegBase64, durationSec };
  });

  onProgress?.('Encodage MP4 en cours (H.264 / AAC)...');
  const res = await fetch(`/api/training/module-video/${module.moduleNumber}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orientation,
      voiceId: activeVoice,
      slides,
    }),
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({} as { error?: string }));
    throw new Error(errPayload.error || 'Échec de génération de la vidéo MP4.');
  }

  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = `Migration_Vigilance_Module_${module.moduleNumber}_${orientation}.mp4`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
}
