import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  DOSSIER_CATEGORIES,
  DOSSIER_CATEGORY_MAP,
} from '../data/indicatorsCatalog';
import {
  ActionPlanDraft,
  CountryRealityInquiryDraft,
  CredibilityDeductionSummary,
  DestinationProposalVerificationDraft,
  DossierCategoryId,
  DossierRecord,
  MultichannelAnalysisOutput,
  ResourceExistenceStatus,
  TrainingCaseStudy,
  TrainingDefinitionItem,
  TrainingModuleRecord,
  TrainingResourceRecord,
  TrainingSectionBlock,
} from '../types/domain';
import { TRAINING_DAYS, TRAINING_FOUR_AXES } from '../data/trainingCatalog';
import { buildResourceVerificationItems } from '../utils/credibilityCalculator';

function saveBlobAsFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

const A4_SECTION_PROPS = {
  page: {
    size: { width: 11906, height: 16838 },
    margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
  },
};

function wrapLongTokens(text: string): string {
  if (!text) return text;
  // Insert soft wrap points inside URLs / unbroken strings so Word never widens tables beyond A4 margins
  return text.replace(/[^\s]{24,}/g, (token) =>
    token.replace(/([/?&_=.-])/g, '$1\u200B').replace(/([^\u200B\s]{32})/g, '$1\u200B')
  );
}

function makeHeading(text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel] = HeadingLevel.HEADING_1): Paragraph {
  return new Paragraph({
    text: wrapLongTokens(text),
    heading: level,
    spacing: { before: 240, after: 120 },
  });
}

function makeBody(text: string, boldPrefix?: string): Paragraph {
  const runs: TextRun[] = [];
  if (boldPrefix) {
    runs.push(new TextRun({ text: wrapLongTokens(boldPrefix), bold: true, size: 21 }));
  }
  runs.push(new TextRun({ text: wrapLongTokens(text || '—'), size: 21 }));
  return new Paragraph({
    children: runs,
    spacing: { after: 100 },
  });
}

function makeBullets(items: string[], emptyFallback = 'Aucun élément signalé.'): Paragraph[] {
  if (!items || items.length === 0) {
    return [makeBody(emptyFallback)];
  }
  return items.map(
    (item) =>
      new Paragraph({
        text: wrapLongTokens(item),
        bullet: { level: 0 },
        spacing: { after: 60 },
      })
  );
}

function makeInitiativeFooterParagraph(): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({
        text: 'Migration Vigilance · Une initiative de Aka et Migration Consulting',
        bold: true,
        size: 18,
        color: '0369A1',
      }),
    ],
    spacing: { before: 240, after: 80 },
  });
}

function makeKeyValueTable(rows: Array<[string, string]>): Table {
  return new Table({
    width: { size: 9638, type: WidthType.DXA },
    columnWidths: [3200, 6438],
    rows: rows.map(
      ([k, v]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 3200, type: WidthType.DXA },
              shading: { fill: 'F1F5F9' },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [new Paragraph({ children: [new TextRun({ text: wrapLongTokens(k), bold: true, size: 19 })] })],
            }),
            new TableCell({
              width: { size: 6438, type: WidthType.DXA },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [new Paragraph({ children: [new TextRun({ text: wrapLongTokens(v || '—'), size: 19 })] })],
            }),
          ],
        })
    ),
  });
}

function safeParseAnalysis(dossier: DossierRecord): MultichannelAnalysisOutput | null {
  if (!dossier.analysisJson) return null;
  try {
    return JSON.parse(dossier.analysisJson) as MultichannelAnalysisOutput;
  } catch {
    return null;
  }
}

function safeParseVerifications(dossier: DossierRecord): Record<string, ResourceExistenceStatus | null> {
  if (!dossier.resourceVerificationsJson) return {};
  try {
    return JSON.parse(dossier.resourceVerificationsJson) as Record<string, ResourceExistenceStatus | null>;
  } catch {
    return {};
  }
}

function safeParseDeduction(dossier: DossierRecord): CredibilityDeductionSummary | null {
  if (!dossier.credibilityAssessmentJson) return null;
  try {
    return JSON.parse(dossier.credibilityAssessmentJson) as CredibilityDeductionSummary;
  } catch {
    return null;
  }
}

export async function exportIndividualDossierWord(dossier: DossierRecord): Promise<void> {
  const catMeta = DOSSIER_CATEGORY_MAP[dossier.category];
  const analysis = safeParseAnalysis(dossier);
  const verificationsMap = safeParseVerifications(dossier);
  const deduction = safeParseDeduction(dossier);
  const resourceItems = analysis?.extractedEntities
    ? buildResourceVerificationItems(analysis.extractedEntities, verificationsMap)
    : [];
  const categoryTitleMap: Record<DossierCategoryId, string> = {
    exploitation_moderne_tentative: 'RAPPORT D’ANALYSE — TENTATIVE D’EXPLOITATION MODERNE',
    migration_irreguliere_tentative: 'RAPPORT D’ANALYSE — TENTATIVE LIÉE À LA MIGRATION IRRÉGULIÈRE',
    exploitation_moderne_victime: 'RAPPORT D’ANALYSE — VICTIME POTENTIELLE D’EXPLOITATION MODERNE',
    migration_irreguliere_victime: 'RAPPORT D’ANALYSE — VICTIME POTENTIELLE DE MIGRATION IRRÉGULIÈRE',
  };

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              new TextRun({
                text: 'MIGRATION VIGILANCE — OBSERVATOIRE INSTITUTIONNEL',
                bold: true,
                size: 22,
                color: '0F172A',
              }),
            ],
            spacing: { after: 80 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: categoryTitleMap[dossier.category],
                bold: true,
                size: 30,
                color: '0369A1',
              }),
            ],
            spacing: { after: 120 },
          }),
          makeBody(`${dossier.title} (${dossier.dossierNumber})`, 'Objet du dossier : '),

          makeHeading('1. Identification du dossier'),
          makeKeyValueTable([
            ['Numéro de dossier', dossier.dossierNumber],
            ['Statut du workflow', dossier.statut === 'analyse_valide' ? 'VERT : ANALYSE ET VALIDÉ' : 'ROUGE : ANALYSE EN COURS'],
            ['Catégorie analytique', catMeta.label],
            ['Date / Période', `${dossier.dossierDate} (${String(dossier.month).padStart(2, '0')}/${dossier.year})`],
            ['Pays d’origine / Destination', `${dossier.originCountry} → ${dossier.destinationCountry}`],
            ['Localité / Tranche d’âge', `${dossier.region || 'N/C'} · ${dossier.locality || 'N/C'} · ${dossier.ageGroup}`],
            ['Organisation / Entité', dossier.organizationName || 'Non précisée'],
            ['Agent assigné', dossier.assignedAgentName || 'Non assigné'],
            ['Sources soumises', dossier.contentTypes.join(', ') || 'Document / Texte'],
          ]),

          makeHeading('2. Méthodologie'),
          makeBody(
            'L’analyse suit le protocole institutionnel multicanal de MIGRATION VIGILANCE : extraction documentaire (OCR et pagination préservée), contrôles techniques réseau en direct (DNS MX/SPF/DKIM/DMARC, certificat HTTPS/TLS, RDAP/WHOIS), vérifications par moteurs externes connectés, double analyse indépendante (Gemini API + OpenAI ChatGPT lorsqu’il est configuré), recoupement multi-sources (CROSS-SOURCE VERIFICATION) et validation humaine obligatoire.'
          ),

          makeHeading('3. Indicateurs analysés'),
          ...makeBullets(dossier.indicatorLabels, 'Aucun indicateur rattaché.'),

          makeHeading('4. Résultats des vérifications documentaires et Internet'),
          ...(analysis?.toolResults?.length
            ? [
                makeKeyValueTable(
                  analysis.toolResults.map((t) => [
                    `${t.toolName} (${t.status})`,
                    `${t.summary}${t.findings.length ? `\n• ${t.findings.slice(0, 4).join('\n• ')}` : ''}`,
                  ])
                ),
              ]
            : [makeBody('Aucune analyse automatisée n’a encore été exécutée sur ce dossier.')]),

          makeHeading('5. Comparaison Gemini vs ChatGPT'),
          ...(analysis?.dualAiComparison
            ? [
                makeBody(analysis.dualAiComparison.geminiSummary, 'Synthèse Gemini : '),
                makeBody(
                  analysis.dualAiComparison.chatgptConfigured
                    ? `${analysis.dualAiComparison.chatgptSummary} (Verdict : ${analysis.dualAiComparison.chatgptVerdict || 'N/C'})`
                    : analysis.dualAiComparison.chatgptSummary,
                  'Synthèse ChatGPT (OpenAI) : '
                ),
                makeBody('Concordances identifiées :', ''),
                ...makeBullets(analysis.dualAiComparison.concordances),
                makeBody('Contradictions / divergences relevées :', ''),
                ...makeBullets(analysis.dualAiComparison.contradictions),
                makeBody(analysis.dualAiComparison.synthesisNote, 'Note comparative : '),
              ]
            : [makeBody('Comparaison dual-IA non disponible.')]),

          makeHeading('6. Preuves et éléments recueillis'),
          makeBody('Faits vérifiés :', ''),
          ...makeBullets(analysis?.verifiedFacts || []),
          makeBody('Affirmations non vérifiées :', ''),
          ...makeBullets(analysis?.unverifiedClaims || []),
          makeBody('Informations contradictoires / Cross-source :', ''),
          ...makeBullets([
            ...(analysis?.contradictoryElements || []),
            ...(analysis?.crossSourceContradictions || []),
          ]),

          makeHeading('7. Sources consultées'),
          ...makeBullets(
            analysis?.webSources?.map((s) => `${s.title} — ${s.uri}`) || [],
            'Aucune source web externe indexée.'
          ),

          makeHeading('8. Analyse des risques, taux d’existence des ressources et déduction combinée'),
          makeKeyValueTable([
            ['Indice de conformité des informations', `${dossier.conformityIndex ?? analysis?.conformityIndex ?? 'N/C'} / 100`],
            ['Indice de risque', `${dossier.riskIndex ?? analysis?.riskIndex ?? 'N/C'} / 100`],
            [
              'Facteurs de conformité',
              analysis?.scoreBreakdown?.conformityFactors?.join(' ; ') || '—',
            ],
            ['Facteurs de risque', analysis?.scoreBreakdown?.riskFactors?.join(' ; ') || '—'],
            [
              'Ressources vérifiées (Existe / Inexistante)',
              deduction
                ? `${deduction.checkedResources}/${deduction.totalResources} · Existe ${deduction.existenceRate}% (${deduction.existeCount}) · Inexistante ${deduction.inexistenceRate}% (${deduction.inexistanteCount})`
                : 'Non évalué',
            ],
            [
              'Score combiné & déduction',
              deduction
                ? `${deduction.combinedCredibilityScore}/100 → ${deduction.deducedVerdictLabel} (${deduction.explanation})`
                : 'En attente de contrôle des ressources extraites',
            ],
          ]),
          ...(resourceItems.length > 0
            ? [
                makeBody('Détail des ressources extraites vérifiées :', ''),
                makeKeyValueTable(
                  resourceItems.map((it) => [
                    `${it.groupLabel} : ${it.value}`,
                    it.status === 'existe'
                      ? '[X] Existe'
                      : it.status === 'inexistante'
                      ? '[X] Inexistante'
                      : '[ ] Non vérifiée',
                  ])
                ),
              ]
            : []),

          makeHeading('9. Conclusion officielle'),
          makeBody(
            dossier.agentModifiedConclusion || dossier.officialConclusion || analysis?.officialConclusion || 'Non statué'
          ),

          makeHeading('10. Décision finale proposée'),
          makeBody(
            dossier.agentModifiedDecision || analysis?.proposedFinalDecision || 'À déterminer par l’analyste validateur.'
          ),

          makeHeading('11. Recommandations'),
          ...(dossier.agentModifiedRecommendations
            ? [makeBody(dossier.agentModifiedRecommendations)]
            : makeBullets(analysis?.recommendations || [])),

          makeHeading('12. Annexes & Validation humaine'),
          makeKeyValueTable([
            ['Validateur habilité', dossier.validatedByName || 'En attente de validation humaine'],
            ['Date de validation', dossier.validatedAt || 'Non validé'],
            ['Observations de l’agent', dossier.agentNotes || 'Aucune observation complémentaire'],
            ['Avertissement', analysis?.disclaimer || 'Analyse assistée par IA devant être vérifiée et validée par un analyste habilité.'],
          ]),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveBlobAsFile(blob, `Rapport_${dossier.dossierNumber}.docx`);
}

export interface ConsolidatedReportParams {
  reportTitle: string;
  periodLabel: string;
  isAnnualBook?: boolean;
  yearLabel: string;
  validatedDossiers: DossierRecord[];
  executiveIntro: string;
  methodology: string;
  trendsNote: string;
  recommendations: string;
  conclusion: string;
}

function buildCategoryStatsRows(dossiers: DossierRecord[], catId: DossierCategoryId): Array<[string, string]> {
  const subset = dossiers.filter((d) => d.category === catId);
  const indicatorCount = subset.reduce((sum, d) => sum + (d.indicatorIds?.length || 0), 0);
  const avgRisk =
    subset.length > 0
      ? Math.round(subset.reduce((s, d) => s + (d.riskIndex || 0), 0) / subset.length)
      : 0;
  const avgConformity =
    subset.length > 0
      ? Math.round(subset.reduce((s, d) => s + (d.conformityIndex || 0), 0) / subset.length)
      : 0;

  const byInd = new Map<string, number>();
  subset.forEach((d) => {
    (d.indicatorLabels || []).forEach((lbl) => {
      byInd.set(lbl, (byInd.get(lbl) || 0) + 1);
    });
  });

  const rows: Array<[string, string]> = [
    ['Nombre de dossiers validés (sans double comptage)', String(subset.length)],
    ['Nombre total d’indicateurs associés', String(indicatorCount)],
    ['Indice moyen de conformité', `${avgConformity} / 100`],
    ['Indice moyen de risque', `${avgRisk} / 100`],
  ];
  Array.from(byInd.entries())
    .sort((a, b) => b[1] - a[1])
    .forEach(([ind, cnt]) => {
      rows.push([`Indicateur : ${ind}`, `${cnt} dossier(s)`]);
    });
  return rows;
}

export async function exportConsolidatedReportWord(params: ConsolidatedReportParams): Promise<void> {
  const { validatedDossiers } = params;

  const countryCounts = new Map<string, number>();
  validatedDossiers.forEach((d) => {
    const k = `${d.originCountry} → ${d.destinationCountry}`;
    countryCounts.set(k, (countryCounts.get(k) || 0) + 1);
  });

  const categorySections: Array<Paragraph | Table> = [];
  DOSSIER_CATEGORIES.forEach((cat, idx) => {
    const subset = validatedDossiers.filter((d) => d.category === cat.id);
    categorySections.push(
      makeHeading(`Chapitre ${idx + 1} — ${cat.label}`),
      makeBody(cat.description),
      makeKeyValueTable(buildCategoryStatsRows(validatedDossiers, cat.id))
    );
    if (subset.length > 0) {
      categorySections.push(
        makeBody('Dossiers validés de cette catégorie :', ''),
        ...subset.map((d) =>
          makeBody(
            `${d.dossierNumber} · ${d.title} · ${d.originCountry}→${d.destinationCountry} · Risque ${d.riskIndex ?? 'N/C'}/100 · ${d.officialConclusion || ''}`
          )
        )
      );
    }
  });

  const doc = new Document({
    features: {
      updateFields: true,
    },
    sections: [
      // Cover Page
      {
        properties: {},
        children: [
          new Paragraph({
            text: 'MIGRATION VIGILANCE',
            heading: HeadingLevel.TITLE,
            spacing: { before: 1200, after: 200 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: params.isAnnualBook
                  ? `LIVRE ANNUEL DE L’OBSERVATOIRE (${params.yearLabel})`
                  : params.reportTitle.toUpperCase(),
                bold: true,
                size: 36,
                color: '0369A1',
              }),
            ],
            spacing: { after: 300 },
          }),
          makeBody(`Période couverte : ${params.periodLabel}`),
          makeBody(`Dossiers validés inclus : ${validatedDossiers.length} (statistiques strictement séparées par catégorie A, B, C, D)`),
          makeBody(`Date d’édition : ${new Date().toLocaleDateString('fr-FR')}`),
          new Paragraph({ children: [new PageBreak()] }),

          // Table of contents
          makeHeading('Sommaire'),
          new TableOfContents('Table des matières', {
            hyperlink: true,
            headingStyleRange: '1-2',
          }),
          new Paragraph({ children: [new PageBreak()] }),

          // Introduction & Methodology
          makeHeading('Introduction générale'),
          makeBody(params.executiveIntro),
          makeHeading('Méthodologie et séparation des catégories'),
          makeBody(params.methodology),

          // 4 Separate Category Chapters
          ...categorySections,

          // Country analysis
          makeHeading('Analyse géographique par pays (origine → destination)'),
          makeKeyValueTable(
            Array.from(countryCounts.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([pair, cnt]) => [pair, `${cnt} dossier(s) validé(s)`])
          ),

          // Trends, recommendations, conclusion, annexes
          makeHeading('Tendances observées'),
          makeBody(params.trendsNote),
          makeHeading('Recommandations institutionnelles'),
          makeBody(params.recommendations),
          makeHeading('Conclusion générale'),
          makeBody(params.conclusion),
          makeHeading('Annexes'),
          makeBody(
            'Document généré à partir des dossiers ayant reçu le statut VERT : ANALYSE ET VALIDÉ dans MIGRATION VIGILANCE. Chaque catégorie (A, B, C, D) fait l’objet d’un comptage distinct sans double comptage.'
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = params.isAnnualBook
    ? `Livre_Annuel_Migration_Vigilance_${params.yearLabel}.docx`
    : `Rapport_Consolide_Migration_Vigilance_${params.periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`;
  saveBlobAsFile(blob, fileName);
}

function makeCalloutBox(
  title: string,
  lines: string[],
  fillHex: string,
  borderHex: string,
  isBulletList = false
): Table {
  return new Table({
    width: { size: 9638, type: WidthType.DXA },
    columnWidths: [9638],
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 9638, type: WidthType.DXA },
            shading: { fill: fillHex },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 2, color: borderHex },
              bottom: { style: BorderStyle.SINGLE, size: 2, color: borderHex },
              right: { style: BorderStyle.SINGLE, size: 2, color: borderHex },
              left: { style: BorderStyle.SINGLE, size: 16, color: borderHex },
            },
            children: [
              new Paragraph({
                children: [new TextRun({ text: wrapLongTokens(title), bold: true, size: 21, color: '0C4A6E' })],
                spacing: { before: 80, after: 80 },
              }),
              ...lines.map((ln) =>
                new Paragraph({
                  children: [new TextRun({ text: wrapLongTokens(isBulletList ? `✓  ${ln}` : ln), bold: isBulletList, size: 20 })],
                  spacing: { after: 60 },
                })
              ),
            ],
          }),
        ],
      }),
    ],
  });
}

function parseWordStructuredGuide(res: TrainingResourceRecord) {
  const raw = (res.contentBody || res.summary || '').trim();
  const hasMarkers = /(?:SOUS-TITRE:|EN BREF:|ÉTAPES:|JE RETIENS:|SOURCES:)/.test(raw);
  if (!hasMarkers) {
    const rawLines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    return {
      subtitle: res.summary,
      explanation: rawLines[0] || res.summary,
      steps: rawLines.length > 1 ? rawLines.slice(1) : [res.summary],
      keyTakeaways: [
        'Toujours croiser les informations avec une source officielle vérifiée.',
        'Ne jamais verser d’argent à un particulier ni remettre votre passeport original.',
      ],
      sources: 'Programme Migration Vigilance — OIM, OIT, ONUDC, Portails officiels',
    };
  }

  let currentSection: 'subtitle' | 'explanation' | 'steps' | 'takeaways' | 'sources' | null = null;
  let subtitle = '';
  const explanationLines: string[] = [];
  const steps: string[] = [];
  const keyTakeaways: string[] = [];
  const sourcesLines: string[] = [];

  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('SOUS-TITRE:')) {
      subtitle = line.replace(/^SOUS-TITRE:\s*/, '').trim();
      currentSection = 'subtitle';
    } else if (line.startsWith('EN BREF:')) {
      const rest = line.replace(/^EN BREF:\s*/, '').trim();
      if (rest) explanationLines.push(rest);
      currentSection = 'explanation';
    } else if (line.startsWith('ÉTAPES:')) {
      const rest = line.replace(/^ÉTAPES:\s*/, '').trim();
      if (rest) steps.push(rest);
      currentSection = 'steps';
    } else if (line.startsWith('JE RETIENS:')) {
      const rest = line.replace(/^JE RETIENS:\s*/, '').trim();
      if (rest) keyTakeaways.push(rest.replace(/^[-•✓]\s*/, ''));
      currentSection = 'takeaways';
    } else if (line.startsWith('SOURCES:')) {
      const rest = line.replace(/^SOURCES:\s*/, '').trim();
      if (rest) sourcesLines.push(rest);
      currentSection = 'sources';
    } else if (currentSection === 'explanation') {
      explanationLines.push(line);
    } else if (currentSection === 'steps') {
      steps.push(line);
    } else if (currentSection === 'takeaways') {
      keyTakeaways.push(line.replace(/^[-•✓]\s*/, ''));
    } else if (currentSection === 'sources') {
      sourcesLines.push(line);
    }
  }

  return {
    subtitle: subtitle || res.summary,
    explanation: explanationLines.join(' ') || res.summary,
    steps,
    keyTakeaways,
    sources: sourcesLines.join(' ') || 'OIM, OIT, ONUDC, HCR, portails publics officiels',
  };
}

function makeGuideTitle16(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    children: [new TextRun({ text: wrapLongTokens(text), bold: true, size: 32, color: '0C4A6E' })],
    spacing: { before: 260, after: 120 },
    keepNext: true,
  });
}

function makeGuideSubtitle14(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    children: [new TextRun({ text: wrapLongTokens(text), bold: true, size: 28, color: '0369A1' })],
    spacing: { before: 200, after: 80 },
    keepNext: true,
  });
}

function makeGuidePara13(text: string, boldPrefix?: string): Paragraph {
  const runs: TextRun[] = [];
  if (boldPrefix) {
    runs.push(new TextRun({ text: wrapLongTokens(boldPrefix), bold: true, size: 26, color: '0F172A' }));
  }
  runs.push(new TextRun({ text: wrapLongTokens(text || '—'), size: 26, color: '1E293B' }));
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    children: runs,
    spacing: { after: 120, line: 276 },
  });
}

function makeGuideBullets13(items: string[], emptyFallback = 'Aucun élément signalé.'): Paragraph[] {
  if (!items || items.length === 0) {
    return [makeGuidePara13(emptyFallback)];
  }
  return items.map(
    (item) =>
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        bullet: { level: 0 },
        children: [new TextRun({ text: wrapLongTokens(item), size: 26, color: '1E293B' })],
        spacing: { after: 80, line: 276 },
      })
  );
}

function makeGuideCalloutBox(
  title: string,
  lines: string[],
  fillHex: string,
  borderHex: string,
  isBulletList = false
): Table {
  return new Table({
    width: { size: 9638, type: WidthType.DXA },
    columnWidths: [9638],
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 9638, type: WidthType.DXA },
            shading: { fill: fillHex },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 2, color: borderHex },
              bottom: { style: BorderStyle.SINGLE, size: 2, color: borderHex },
              right: { style: BorderStyle.SINGLE, size: 2, color: borderHex },
              left: { style: BorderStyle.SINGLE, size: 16, color: borderHex },
            },
            children: [
              new Paragraph({
                children: [new TextRun({ text: wrapLongTokens(title), bold: true, size: 28, color: '0C4A6E' })],
                spacing: { before: 80, after: 80 },
              }),
              ...lines.map((ln) =>
                new Paragraph({
                  alignment: AlignmentType.JUSTIFIED,
                  children: [
                    new TextRun({
                      text: wrapLongTokens(isBulletList ? `✓  ${ln}` : ln),
                      bold: isBulletList,
                      size: 26,
                      color: '1E293B',
                    }),
                  ],
                  spacing: { after: 80, line: 276 },
                })
              ),
            ],
          }),
        ],
      }),
    ],
  });
}

function makeGuideKeyValueTable(rows: Array<[string, string]>): Table {
  return new Table({
    width: { size: 9638, type: WidthType.DXA },
    columnWidths: [3200, 6438],
    rows: rows.map(
      ([k, v]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 3200, type: WidthType.DXA },
              shading: { fill: 'E2E8F0' },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.JUSTIFIED,
                  children: [new TextRun({ text: wrapLongTokens(k), bold: true, size: 26, color: '0C4A6E' })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 6438, type: WidthType.DXA },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.JUSTIFIED,
                  children: [new TextRun({ text: wrapLongTokens(v || '—'), size: 26, color: '1E293B' })],
                }),
              ],
            }),
          ],
        })
    ),
  });
}

export async function exportTrainingResourceWord(res: TrainingResourceRecord): Promise<void> {
  const parsed = parseWordStructuredGuide(res);
  const stepParagraphs: Paragraph[] = [];

  for (const st of parsed.steps) {
    const m = st.match(/^(Étape\s+\d+\s*[—:-]\s*[^:]+):(.*)$/i);
    if (m) {
      stepParagraphs.push(
        makeGuideSubtitle14(m[1].trim()),
        makeGuidePara13(m[2].trim())
      );
    } else {
      stepParagraphs.push(makeGuidePara13(st));
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { size: 26 },
          paragraph: { alignment: AlignmentType.JUSTIFIED },
        },
      },
    },
    sections: [
      {
        properties: A4_SECTION_PROPS,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `MIGRATION VIGILANCE — GUIDE PRATIQUE (${res.dayNumber > 0 ? `SÉQUENCE ${res.dayNumber}` : 'SUPPORT TRANSVERSAL'})`,
                bold: true,
                size: 28,
                color: '0C4A6E',
              }),
            ],
            spacing: { after: 100 },
          }),
          makeGuideTitle16(res.title),
          makeGuideSubtitle14(parsed.subtitle),
          makeGuideCalloutBox('EN BREF — PETITE EXPLICATION', [parsed.explanation], 'F1F5F9', '0369A1'),
          makeGuideTitle16('Guide étape par étape'),
          ...stepParagraphs,
          new Paragraph({ spacing: { before: 140, after: 60 }, children: [] }),
          makeGuideCalloutBox('JE RETIENS L’ESSENTIEL', parsed.keyTakeaways, 'FEF9C3', 'CA8A04', true),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({ text: 'Sources officielles : ', bold: true, size: 26, color: '475569' }),
              new TextRun({ text: wrapLongTokens(parsed.sources), italics: true, size: 26, color: '475569' }),
            ],
            spacing: { before: 160, after: 80 },
          }),
          makeInitiativeFooterParagraph(),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  saveBlobAsFile(blob, `Guide_${res.id}_${res.title.slice(0, 30).replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`);
}

export async function exportActionPlanWord(plan: ActionPlanDraft): Promise<void> {
  const doc = new Document({
    sections: [
      {
        properties: A4_SECTION_PROPS,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: 'MIGRATION VIGILANCE — PLAN D’ACTION COMMUNAUTAIRE',
                bold: true,
                size: 24,
                color: '1E3A8A',
              }),
            ],
            spacing: { after: 120 },
          }),
          makeHeading(`Plan d’action — ${plan.communityOrLocality || 'Localité'}`),
          makeBody(plan.authorOrGroup || 'Équipe communautaire', 'Élaboré par : '),
          makeKeyValueTable([
            ['1. Problème identifié', plan.identifiedProblem || 'À compléter'],
            ['2. Publics visés', plan.targetAudiences || 'À compléter'],
            ['3. Objectifs', plan.objectives || 'À compléter'],
            ['4. Activités prévues', plan.plannedActivities || 'À compléter'],
            ['5. Partenaires locaux', plan.localPartners || 'À compléter'],
            ['6. Calendrier', plan.schedule || 'À compléter'],
            ['7. Moyens nécessaires', plan.requiredResources || 'À compléter'],
            ['8. Résultats attendus', plan.expectedResults || 'À compléter'],
          ]),
          makeInitiativeFooterParagraph(),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  saveBlobAsFile(
    blob,
    `Plan_Action_Communautaire_${(plan.communityOrLocality || 'Localite').replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`
  );
}

export async function exportGeneralTrainingGuideWord(
  modules: TrainingModuleRecord[],
  _resources?: TrainingResourceRecord[]
): Promise<void> {
  const ordered = [...modules].sort((a, b) => a.moduleNumber - b.moduleNumber);
  const parseArr = <T,>(raw: string): T[] => {
    try {
      return JSON.parse(raw) as T[];
    } catch {
      return [];
    }
  };

  // Continuous flow without unconditional per-module PageBreak (eliminates blank half-pages)
  const moduleBlocks: Array<Paragraph | Table> = [new Paragraph({ children: [new PageBreak()] })];

  for (const mod of ordered) {
    moduleBlocks.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `SÉQUENCE ${mod.dayNumber} · MODULE ${mod.moduleNumber} / ${ordered.length}`,
            bold: true,
            size: 28,
            color: '0369A1',
          }),
        ],
        spacing: { before: 260, after: 40 },
        keepNext: true,
      }),
      makeGuideTitle16(`Module ${mod.moduleNumber} — ${mod.title}`),
      makeGuideSubtitle14(mod.axisName),
      makeGuideCalloutBox('En bref — Explication', [mod.introduction], 'F1F5F9', '0369A1'),
      makeGuideSubtitle14('Objectifs pédagogiques'),
      ...makeGuideBullets13(mod.objectives)
    );

    const sections = parseArr<TrainingSectionBlock>(mod.detailedContentJson);
    for (const sec of sections) {
      moduleBlocks.push(makeGuideSubtitle14(sec.heading));
      for (const p of sec.paragraphs) {
        moduleBlocks.push(makeGuidePara13(p));
      }
      if (sec.bullets && sec.bullets.length > 0) {
        moduleBlocks.push(...makeGuideBullets13(sec.bullets));
      }
      if (sec.toolCard) {
        moduleBlocks.push(
          makeGuideSubtitle14(
            sec.toolCard.toolUrl
              ? `Outil pratique : ${sec.toolCard.toolName} (${sec.toolCard.toolUrl})`
              : `Outil pratique : ${sec.toolCard.toolName}`
          ),
          makeGuidePara13(sec.toolCard.fonction, 'Fonction : '),
          ...makeGuideBullets13(sec.toolCard.modeUtilisation.map((s, idx) => `Étape ${idx + 1} : ${s}`))
        );
      }
      if (sec.sources && sec.sources.length > 0) {
        moduleBlocks.push(
          makeGuidePara13(
            sec.sources.map((s) => `${s.label}${s.url ? ` (${s.url})` : ''}`).join(' ; '),
            'Sources citées : '
          )
        );
      }
    }

    const defs = parseArr<TrainingDefinitionItem>(mod.definitionsJson);
    if (defs.length > 0) {
      moduleBlocks.push(
        makeGuideSubtitle14('Définitions et sources'),
        makeGuideKeyValueTable(
          defs.map((d) => [
            d.term,
            `${d.definition}${d.sourceLabel ? `\nSource : ${d.sourceLabel}${d.sourceUrl ? ` (${d.sourceUrl})` : ''}` : ''}`,
          ])
        )
      );
    }

    const cases = parseArr<TrainingCaseStudy>(mod.caseStudiesJson);
    if (cases.length > 0) {
      moduleBlocks.push(makeGuideSubtitle14('Études de cas et orientation'));
      for (const c of cases) {
        moduleBlocks.push(
          makeGuidePara13(`${c.situation}\nOrientation : ${c.recommendedOrientation}`, `${c.title} : `)
        );
      }
    }

    if (mod.keyTakeaways.length > 0) {
      moduleBlocks.push(
        new Paragraph({ spacing: { before: 100, after: 40 }, children: [] }),
        makeGuideCalloutBox('JE RETIENS L’ESSENTIEL', mod.keyTakeaways, 'FEF9C3', 'CA8A04', true)
      );
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { size: 26 },
          paragraph: { alignment: AlignmentType.JUSTIFIED },
        },
      },
    },
    sections: [
      {
        properties: A4_SECTION_PROPS,
        children: [
          makeGuideTitle16('MIGRATION VIGILANCE — GUIDE GÉNÉRAL DE FORMATION COMMUNAUTAIRE'),
          makeGuidePara13(
            `Programme structuré en ${ordered.length} modules progressifs : titres, petites explications, guides étape par étape et points « Je retiens » avec sources officielles vérifiées.`
          ),
          makeGuidePara13('Une initiative de Aka et Migration Consulting', 'Portage institutionnel : '),
          makeGuideTitle16('Les quatre axes pédagogiques'),
          makeGuideKeyValueTable(TRAINING_FOUR_AXES.map((a) => [`Axe ${a.number} — ${a.title}`, a.description])),
          makeGuideTitle16('Organisation des séquences pédagogiques'),
          makeGuideKeyValueTable(
            TRAINING_DAYS.map((d) => [d.label, `${d.title} (Modules ${d.moduleNumbers.join(', ')})`])
          ),
          makeGuideTitle16('Contacts de protection et d’orientation (Exemple Côte d’Ivoire)'),
          makeGuideKeyValueTable([
            ['Lutte contre la traite des personnes', 'Ex. 1308 (CNLTP Côte d’Ivoire) ou ligne nationale anti-traite'],
            ['Protection de l’enfance en danger', 'Ex. 116 (Allô Enfance) ou brigade des mineurs'],
            ['Police / Gendarmerie (Urgences)', 'Ex. 110 / 111 / 170 ou 17 / 117 selon le pays'],
            ['Urgences médicales (SAMU)', 'Ex. 185 ou 15'],
            ['Agence publique emploi jeunes', 'Ex. 1399 (AEJ) ou agence nationale (ANPE, FNE, ONEF)'],
            ['Partenaires humanitaires et sociaux', 'Bureaux pays OIM, HCR, Croix-Rouge, Centres sociaux publics'],
          ]),
          ...moduleBlocks,
          makeInitiativeFooterParagraph(),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveBlobAsFile(blob, 'Guide_General_Formation_Migration_Vigilance.docx');
}

export async function exportDestinationVerificationWord(draft: DestinationProposalVerificationDraft): Promise<void> {
  const doc = new Document({
    sections: [
      {
        properties: A4_SECTION_PROPS,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: 'MIGRATION VIGILANCE — MODULE 17 : GRILLE DE VÉRIFICATION D’UNE PROPOSITION',
                bold: true,
                size: 24,
                color: '0C4A6E',
              }),
            ],
            spacing: { after: 120 },
          }),
          makeHeading(`Vérification — ${draft.targetCountry || 'Pays cible'}`),
          makeBody(draft.participantName || 'Participant', 'Participant(e) : '),
          makeKeyValueTable([
            ['1. Émetteur de l’offre', draft.issuerIdentity || 'À compléter'],
            ['2. Pays & indicatif téléphone', `${draft.targetCountry || '—'} (${draft.phoneIndicativeMatch || 'À vérifier'})`],
            ['3. Entreprise / Agence visée', draft.companyOrAgencyName || 'À compléter'],
            ['4. Registre légal consulté', draft.registryChecked || 'À compléter'],
            ['5. Portail consulaire officiel', draft.consularPortalChecked || 'À compléter'],
            ['6. Salaire annoncé vs réalité', draft.promisedSalaryVsMarket || 'À compléter'],
            ['7. Frais & retenue de papiers', draft.upfrontFeesOrPassportRetention || 'À compléter'],
            ['8. Signaux d’alarme détectés', draft.redFlagsDetected || 'Aucun signal saisi'],
            ['9. Verdict final de vigilance', draft.verdict || 'À compléter'],
          ]),
          makeInitiativeFooterParagraph(),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  saveBlobAsFile(
    blob,
    `Grille_Verification_${(draft.targetCountry || 'Destination').replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`
  );
}

export async function exportCountryInquiryWord(draft: CountryRealityInquiryDraft): Promise<void> {
  const doc = new Document({
    sections: [
      {
        properties: A4_SECTION_PROPS,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: 'MIGRATION VIGILANCE — MODULE 18 : ANALYSE D’UN PAYS DE DESTINATION',
                bold: true,
                size: 24,
                color: '0C4A6E',
              }),
            ],
            spacing: { after: 120 },
          }),
          makeHeading(`Enquête documentaire — ${draft.targetCountry || 'Pays cible'}`),
          makeBody(draft.participantName || 'Participant', 'Auteur : '),
          makeKeyValueTable([
            ['Domaine A · Entrée et séjour régulier', draft.domainAEntryStay || 'À compléter'],
            ['Domaine B · Travail, contrat et salaire net', draft.domainBWorkContract || 'À compléter'],
            ['Domaine C · Vie quotidienne, logement et santé', draft.domainCDailyLifeHousing || 'À compléter'],
            ['Domaine D · Risques juridiques, sécurité & transit', draft.domainDLegalSecurityRisks || 'À compléter'],
            ['Domaine E · Protection, recours et contacts', draft.domainEProtectionRecourse || 'À compléter'],
            ['Sources officielles consultées', draft.sourcesConsulted || 'Portails consulaires / UE / OIM / OIT'],
            ['Conclusion citoyenne', draft.conclusionSummary || 'À compléter'],
          ]),
          makeBody(
            'Cette enquête est un outil d’orientation citoyenne et de prévention. Elle ne remplace pas un conseil juridique officiel ni les services consulaires compétents.',
            'Avertissement important : '
          ),
          makeInitiativeFooterParagraph(),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  saveBlobAsFile(
    blob,
    `Enquete_Pays_${(draft.targetCountry || 'Destination').replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`
  );
}



