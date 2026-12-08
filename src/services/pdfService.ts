import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  ActionPlanDraft,
  AUTHENTICITY_VERDICT_LABELS,
  AutomatedVerificationReport,
  CountryRealityInquiryDraft,
  CredibilityDeductionSummary,
  DestinationProposalVerificationDraft,
  InstitutionalAlert,
  LearnerEnrollment,
  ResourceExistenceStatus,
  TrainingCaseStudy,
  TrainingDefinitionItem,
  TrainingExerciseRecord,
  TrainingModuleRecord,
  TrainingPracticalExample,
  TrainingResourceRecord,
  TrainingSectionBlock,
} from '../types/domain';
import {
  GUIDE_COVER_PORTRAIT_SRC,
  TRAINING_AUDIO_SLIDESHOW_IMAGES,
  TRAINING_DAYS,
  TRAINING_FOUR_AXES,
  TRAINING_ILLUSTRATIONS,
} from '../data/trainingCatalog';
import { buildResourceVerificationItems } from '../utils/credibilityCalculator';

// =========================================================
// HELPERS IMAGES PDF (COUVERTURE PORTRAIT, BANNIÈRE, LETTRINE, FOND TRANSPARENT)
// =========================================================
async function loadPdfHtmlImage(src: string): Promise<HTMLImageElement | null> {
  if (!src || typeof window === 'undefined' || typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 7000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawCoverImageToCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const iw = img.naturalWidth || targetW;
  const ih = img.naturalHeight || targetH;
  const scale = Math.max(targetW / iw, targetH / ih);
  const sw = iw * scale;
  const sh = ih * scale;
  const sx = (targetW - sw) / 2;
  const sy = (targetH - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh);
}

async function createBlendedPortraitCoverJpeg(src: string): Promise<string | null> {
  const img = await loadPdfHtmlImage(src);
  if (!img) return null;
  const w = 840;
  const h = 1188;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0C4A6E';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.86;
  drawCoverImageToCanvas(ctx, img, w, h);
  ctx.restore();

  // Vertical Ocean Blue blender so crisp white & yellow titles read everywhere cleanly
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(7, 43, 66, 0.84)');
  grad.addColorStop(0.22, 'rgba(12, 74, 110, 0.44)');
  grad.addColorStop(0.50, 'rgba(12, 74, 110, 0.25)');
  grad.addColorStop(0.70, 'rgba(7, 43, 66, 0.78)');
  grad.addColorStop(1, 'rgba(7, 43, 66, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural edge vignette
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.2, w * 0.5, h * 0.45, w * 0.85);
  rad.addColorStop(0, 'rgba(0,0,0,0)');
  rad.addColorStop(1, 'rgba(7, 43, 66, 0.48)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  return canvas.toDataURL('image/jpeg', 0.88);
}

async function createModuleHeaderBannerJpeg(src: string): Promise<string | null> {
  const img = await loadPdfHtmlImage(src);
  if (!img) return null;
  const w = 1092;
  const h = 228;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0C4A6E';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.46; // Reduced image transparency/brightness for instant white title readability
  drawCoverImageToCanvas(ctx, img, w, h);
  ctx.restore();

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(7, 43, 66, 0.88)');
  grad.addColorStop(0.65, 'rgba(12, 74, 110, 0.62)');
  grad.addColorStop(1, 'rgba(12, 74, 110, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return canvas.toDataURL('image/jpeg', 0.86);
}

async function createWideFeaturePhotoJpeg(src: string): Promise<string | null> {
  const img = await loadPdfHtmlImage(src);
  if (!img) return null;
  const w = 1092;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0C4A6E';
  ctx.fillRect(0, 0, w, h);
  drawCoverImageToCanvas(ctx, img, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(12, 74, 110, 0.14)');
  grad.addColorStop(0.55, 'rgba(12, 74, 110, 0.28)');
  grad.addColorStop(1, 'rgba(7, 43, 66, 0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return canvas.toDataURL('image/jpeg', 0.88);
}

async function createDropCapThumbJpeg(src: string): Promise<string | null> {
  const img = await loadPdfHtmlImage(src);
  if (!img) return null;
  const size = 260;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0C4A6E';
  ctx.fillRect(0, 0, size, size);
  drawCoverImageToCanvas(ctx, img, size, size);

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  return canvas.toDataURL('image/jpeg', 0.86);
}

async function createFullPageBgWatermarkJpeg(src: string): Promise<string | null> {
  const img = await loadPdfHtmlImage(src);
  if (!img) return null;
  const w = 840;
  const h = 1188;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.095; // Low-opacity full-page background photo so dark prose stays crystal clear
  drawCoverImageToCanvas(ctx, img, w, h);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.82);
}

function addInstitutionalHeader(doc: jsPDF, subtitle: string) {
  doc.setFillColor(12, 74, 110);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(14, 5, 18, 1.4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MIGRATION VIGILANCE', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(224, 242, 254);
  doc.text('Observatoire de vigilance, de vérification et de prévention des risques migratoires', 14, 18.5);
  doc.text(subtitle, 14, 23.2);
  doc.setTextColor(12, 74, 110);
}

function safeSplitText(doc: jsPDF, rawText: string, maxWidthMm: number): string[] {
  const input = String(rawText || '').replace(/\r\n/g, '\n');
  const firstPass = doc.splitTextToSize(input, maxWidthMm) as string[];
  const safeLines: string[] = [];
  for (const line of firstPass) {
    if (doc.getTextWidth(line) <= maxWidthMm) {
      safeLines.push(line);
      continue;
    }
    // Break very long unbroken tokens (URLs, IDs) cleanly inside maxWidthMm
    let current = '';
    for (const ch of Array.from(line)) {
      const candidate = current + ch;
      if (doc.getTextWidth(candidate) > maxWidthMm && current.length > 0) {
        safeLines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) safeLines.push(current);
  }
  return safeLines;
}

function addPageNumbers(doc: jsPDF, footerTitle: string) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.setDrawColor(203, 213, 225);
    doc.line(14, 282, 196, 282);
    const trimmedTitle = footerTitle.length > 58 ? `${footerTitle.slice(0, 55)}…` : footerTitle;
    doc.text(`${trimmedTitle} · Une initiative de Aka et Migration Consulting`, 14, 287);
    doc.text(`Page ${i} / ${pageCount}`, 196, 287, { align: 'right' });
  }
}

export function exportAlertPdf(alert: InstitutionalAlert): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addInstitutionalHeader(doc, `BULLETIN D'ALERTE INSTITUTIONNELLE · ${alert.alertNumber}`);

  const disseminationMap: Record<string, string> = {
    interne_confidentiel: 'Interne et confidentiel',
    partage_institutionnel_restreint: 'Partage institutionnel restreint',
    public_valide: 'Public après validation',
  };

  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(alert.title, 182);
  doc.text(titleLines, 14, y);
  y += titleLines.length * 6 + 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    head: [['Référence', 'Catégorie', 'Diffusion', 'Validation', 'Date']],
    body: [
      [
        alert.alertNumber,
        alert.category,
        disseminationMap[alert.disseminationLevel] || alert.disseminationLevel,
        alert.validatorName || 'En cours de validation',
        alert.publishedDate || new Date().toISOString().slice(0, 10),
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  const sections = [
    { label: '1. Résumé de vigilance', body: alert.summary },
    { label: '2. Informations vérifiées', body: alert.verifiedInfo || 'Non renseigné.' },
    { label: '3. Risques identifiés', body: alert.identifiedRisks || 'Non renseigné.' },
    { label: '4. Recommandations préventives', body: alert.recommendations || 'Non renseigné.' },
    { label: '5. Sources institutionnelles de référence', body: alert.sources || 'Sources internes de vérification.' },
  ];

  for (const sec of sections) {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 58, 95);
    doc.text(sec.label, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(sec.body, 182);
    doc.text(lines, 14, y);
    y += lines.length * 4.8 + 6;
  }

  addPageNumbers(doc, `MIGRATION VIGILANCE — ${alert.alertNumber}`);
  doc.save(`${alert.alertNumber}.pdf`);
}

export interface InstitutionalReportPayload {
  reportType: string;
  title: string;
  periodLabel: string;
  executiveSummary: string;
  methodology: string;
  analysisText: string;
  conclusions: string;
  recommendations: string;
  anonymizedForExternal: boolean;
  statsRows: Array<{ indicator: string; value: string | number; share?: string }>;
  regionalRows: Array<{ region: string; reportsCount: number; casesCount: number; alertsCount: number }>;
}

export function exportInstitutionalReportPdf(payload: InstitutionalReportPayload): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // Cover page
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(14, 34, 24, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('MIGRATION VIGILANCE', 14, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text('Observatoire de vigilance, de vérification et de prévention des risques migratoires', 14, 53);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  const coverTitleLines = doc.splitTextToSize(payload.title, 180);
  doc.text(coverTitleLines, 14, 96);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(203, 213, 225);
  doc.text(`Type de rapport : ${payload.reportType}`, 14, 130);
  doc.text(`Période couverte : ${payload.periodLabel}`, 14, 138);
  doc.text(
    `Diffusion : ${payload.anonymizedForExternal ? 'Données agrégées et anonymisées (diffusion externe autorisée)' : 'Usage interne institutionnel'}`,
    14,
    146
  );
  doc.text(`Date d'édition : ${new Date().toLocaleDateString('fr-FR')}`, 14, 154);

  // Page 2: Executive Summary & Methodology
  doc.addPage();
  addInstitutionalHeader(doc, `${payload.reportType.toUpperCase()} · ${payload.periodLabel}`);

  let y = 36;
  const textBlocks = [
    { heading: '1. Résumé exécutif', content: payload.executiveSummary },
    { heading: '2. Méthodologie et périmètre des données', content: payload.methodology },
  ];

  for (const blk of textBlocks) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 95);
    doc.text(blk.heading, 14, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(blk.content, 182);
    doc.text(lines, 14, y);
    y += lines.length * 4.8 + 8;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 58, 95);
  doc.text('3. Indicateurs statistiques consolidés', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    head: [['Indicateur', 'Valeur observée', 'Observation / Part']],
    body: payload.statsRows.map((r) => [r.indicator, String(r.value), r.share || '—']),
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  if (y > 210) {
    doc.addPage();
    y = 25;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 58, 95);
  doc.text('4. Répartition statistique régionale (données agrégées)', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    head: [['Région', 'Signalements', 'Vérifications', 'Alertes liées']],
    body:
      payload.regionalRows.length > 0
        ? payload.regionalRows.map((r) => [r.region, String(r.reportsCount), String(r.casesCount), String(r.alertsCount)])
        : [['Aucune donnée régionale enregistrée sur cette période', '0', '0', '0']],
  });

  doc.addPage();
  addInstitutionalHeader(doc, `${payload.reportType.toUpperCase()} · ANALYSE & RECOMMANDATIONS`);
  y = 36;

  const closingBlocks = [
    { heading: '5. Analyse approfondie des tendances', content: payload.analysisText },
    { heading: '6. Conclusions institutionnelles', content: payload.conclusions },
    { heading: '7. Recommandations opérationnelles et préventives', content: payload.recommendations },
  ];

  for (const blk of closingBlocks) {
    if (y > 245) {
      doc.addPage();
      y = 25;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 95);
    doc.text(blk.heading, 14, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(blk.content, 182);
    doc.text(lines, 14, y);
    y += lines.length * 4.8 + 8;
  }

  addPageNumbers(doc, `MIGRATION VIGILANCE — ${payload.reportType}`);
  const safeName = payload.reportType.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  doc.save(`rapport_${safeName}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportInstitutionalReportExcel(payload: InstitutionalReportPayload): void {
  const wb = XLSX.utils.book_new();
  const metaSheet = XLSX.utils.json_to_sheet([
    { Champ: 'Titre', Valeur: payload.title },
    { Champ: 'Type', Valeur: payload.reportType },
    { Champ: 'Période', Valeur: payload.periodLabel },
    { Champ: 'Anonymisation externe', Valeur: payload.anonymizedForExternal ? 'Oui' : 'Interne' },
    { Champ: 'Date export', Valeur: new Date().toISOString() },
  ]);
  const statsSheet = XLSX.utils.json_to_sheet(
    payload.statsRows.map((s) => ({
      Indicateur: s.indicator,
      Valeur: s.value,
      Observation: s.share || '',
    }))
  );
  const regionalSheet = XLSX.utils.json_to_sheet(
    payload.regionalRows.map((r) => ({
      Région: r.region,
      Signalements: r.reportsCount,
      Dossiers_Verification: r.casesCount,
      Alertes: r.alertsCount,
    }))
  );
  XLSX.utils.book_append_sheet(wb, metaSheet, 'Synthèse');
  XLSX.utils.book_append_sheet(wb, statsSheet, 'Indicateurs');
  XLSX.utils.book_append_sheet(wb, regionalSheet, 'Régions');
  XLSX.writeFile(wb, `migration_vigilance_donnees_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportInstitutionalReportCsv(payload: InstitutionalReportPayload): void {
  const lines = [
    ['Indicateur', 'Valeur', 'Observation'].join(';'),
    ...payload.statsRows.map((r) =>
      [
        `"${String(r.indicator).replace(/"/g, '""')}"`,
        `"${String(r.value).replace(/"/g, '""')}"`,
        `"${String(r.share || '').replace(/"/g, '""')}"`,
      ].join(';')
    ),
    '',
    ['Région', 'Signalements', 'Dossiers de vérification', 'Alertes'].join(';'),
    ...payload.regionalRows.map((r) =>
      [`"${r.region.replace(/"/g, '""')}"`, r.reportsCount, r.casesCount, r.alertsCount].join(';')
    ),
  ];
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `migration_vigilance_export_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// =========================================================
// PARTIE 18 — MANUEL OPÉRATIONNEL DES INTERVENTIONS COMMUNAUTAIRES (PDF COMPLET 24 CHAPITRES)
// =========================================================
export function exportFieldOperationsManualPdf(): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // Page 1: Institutional Cover
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(18, 36, 30, 2.5, 'F');

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MIGRATION VIGILANCE', 18, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Observatoire de vigilance, de vérification et de prévention des risques migratoires', 18, 55);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  const titleLines = safeSplitText(
    doc,
    'MANUEL OPÉRATIONNEL DES INTERVENTIONS COMMUNAUTAIRES ET DE PRÉVENTION MIGRATOIRE – MIGRATION VIGILANCE',
    174
  );
  doc.text(titleLines, 18, 95);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(203, 213, 225);
  const subtitleLines = safeSplitText(
    doc,
    'Document de référence institutionnel destiné aux équipes communautaires, points focaux, relais locaux et coordonnateurs de terrain. Cadre strict de prévention, d’information vérifiée, de recueil sécurisé et d’orientation vers les services compétents.',
    174
  );
  doc.text(subtitleLines, 18, 145);

  doc.setDrawColor(51, 65, 85);
  doc.rect(18, 210, 174, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(248, 250, 252);
  doc.text('CADRE DE MANDAT INSTITUTIONNEL', 24, 220);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(203, 213, 225);
  const mandateBox = safeSplitText(
    doc,
    'Les agents communautaires et points focaux de MIGRATION VIGILANCE assurent exclusivement des missions de prévention, de sensibilisation, d’information vérifiée, d’écoute sécurisée et d’orientation. Ils ne sont en aucun cas des enquêteurs, des officiers de police judiciaire ou des agents de maintien de l’ordre, et ne se substituent jamais aux autorités policières, judiciaires, consulaires ou sociales compétentes.',
    162
  );
  doc.text(mandateBox, 24, 227);

  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(`Édition institutionnelle · ${new Date().getFullYear()}`, 18, 276);

  // Page 2: Sommaire (Table of Contents)
  const chapters: Array<{ num: string; title: string; body: string }> = [
    {
      num: '1',
      title: 'Présentation du programme',
      body: 'Le programme MIGRATION VIGILANCE repose sur l’articulation rigoureuse entre un observatoire numérique interne (vérification factuelle des offres, veille publique, cartographie des risques et alertes) et des interventions communautaires de proximité. Le volet communautaire a pour mission d’apporter aux populations exposées aux risques de migration irrégulière ou frauduleuse une information objective, vérifiée et accessible, tout en facilitant le recueil sécurisé des signalements et l’orientation vers les structures de protection compétentes.',
    },
    {
      num: '2',
      title: 'Objectifs des interventions communautaires',
      body: 'Les interventions poursuivent cinq objectifs opérationnels : (1) renforcer la capacité de discernement des candidats à la mobilité face aux offres d’emploi, de bourses ou de visas ; (2) diffuser les alertes institutionnelles validées par l’observatoire ; (3) recueillir de manière confidentielle et volontaire les faits signalés par les citoyens ; (4) orienter sans délai les personnes vulnérables vers les partenaires spécialisés (assistance juridique, sociale, psychologique, protection contre la traite) ; (5) alimenter l’observatoire en tendances territoriales agrégées.',
    },
    {
      num: '3',
      title: 'Méthodologie de mobilisation des populations',
      body: 'Toute intervention débute par une cartographie participative des acteurs locaux (chefferies, associations de jeunesse, groupements féminins, établissements scolaires et centres de formation professionnelle, syndicats de transport). Les activités privilégient des formats d’échange interactifs plutôt que des discours descendants, en adaptant les messages aux réalités socio-économiques de chaque localité (zones urbaines d’Abidjan, bassins frontaliers, villes universitaires et localités rurales de départ).',
    },
    {
      num: '4',
      title: 'Identification et formation des points focaux communautaires',
      body: 'Les points focaux sont sélectionnés selon des critères d’intégrité, d’ancrage local reconnu, d’absence de conflit d’intérêts avec des agences de placement informelles et de maîtrise des langues locales. Ils suivent un cycle de formation obligatoire de 5 modules : éthique et confidentialité, typologie des fraudes migratoires, distinction entre vérification et enquête policière, protocole de recueil sécurisé sans exposition des personnes, et circuits d’orientation d’urgence.',
    },
    {
      num: '5',
      title: 'Organisation des relais communautaires',
      body: 'Chaque région couverte s’appuie sur un binôme de coordination territoriale supervisant un réseau de relais communautaires de proximité. Les relais assurent une présence de veille préventive lors des rassemblements locaux, marchés, gares routières et forums jeunesse. Ils rendent compte de manière hebdomadaire via des fiches agrégées transmises au point focal régional sans conservation locale de données personnelles sensibles.',
    },
    {
      num: '6',
      title: 'Organisation des séances de sensibilisation',
      body: 'Une séance type dure 90 minutes et comprend : (a) accueil et présentation claire du mandat non policier de l’observatoire ; (b) étude de cas anonymisés issus des bulletins validés ; (c) exercice pratique de lecture critique d’une offre d’emploi ou de visa ; (d) présentation des procédures légales vérifiées ; (e) remise des coordonnées sécurisées de signalement et d’écoute individuelle en espace discret.',
    },
    {
      num: '7',
      title: 'Formation des populations à la vérification des offres migratoires',
      body: 'Les ateliers apprennent aux participants à appliquer la règle des cinq vérifications réflexes : vérifier l’existence légale de l’employeur ou de l’université sur les registres officiels ; contrôler le nom de domaine des adresses de contact (méfiance envers les adresses gratuites usurpant un ministère) ; comparer les frais demandés avec les barèmes consulaires officiels ; refuser toute promesse de « visa garanti » ou de « paiement urgent par transfert mobile » ; consulter la bibliothèque officielle avant tout versement financier.',
    },
    {
      num: '8',
      title: 'Utilisation des boîtes à outils de prévention',
      body: 'Les équipes disposent de boîtes à outils standardisées comprenant : fiches illustrées en français et langues locales, grilles d’auto-évaluation d’une offre migratoire, répertoire vérifié des autorités consulaires et services publics de l’emploi, affiches d’alerte validées par le coordinateur et bordereaux papier scellés pour le recueil hors ligne.',
    },
    {
      num: '9',
      title: 'Sensibilisation aux fausses promesses d’emploi',
      body: 'Les fausses offres d’emploi exploitent la promesse de salaires élevés sans qualification ni entretien formel, exigent des frais de « dossier », d’« assurance voyage » ou de « billet prioritaire » avant même l’obtention d’un contrat visé par les autorités du pays d’accueil. Les séances rappellent qu’un recrutement international régulier respecte des conventions bilatérales ou des procédures publiques transparentes et ne se conclut jamais exclusivement sur messagerie instantanée.',
    },
    {
      num: '10',
      title: 'Prévention des arnaques aux visas',
      body: 'Aucun intermédiaire privé ne détient le pouvoir d’accorder ou de « garantir » un visa. Seules les représentations diplomatiques et consulaires, ainsi que leurs prestataires officiellement mandatés et listés sur les portails gouvernementaux, traitent les demandes. Les relais apprennent aux usagers à repérer les faux cachets, les lettres d’invitation standardisées vendues contre paiement et les usurpations de logos institutionnels.',
    },
    {
      num: '11',
      title: 'Prévention de la traite des personnes',
      body: 'La sensibilisation met en évidence les mécanismes d’emprise : promesse d’emploi domestique, de stage sportif ou de mannequinat débouchant sur la confiscation des documents d’identité, l’endettement forcé (« dette de voyage »), l’isolement linguistique et la contrainte. Les équipes communautaires veillent à ne jamais culpabiliser les survivants et activent immédiatement la procédure d’orientation confidentielle vers l’Unité Protection & Référencement.',
    },
    {
      num: '12',
      title: 'Prévention du trafic illicite de migrants',
      body: 'Les interventions informent avec réalisme sur les risques vitaux des itinéraires clandestins (désert, traversées maritimes, détention arbitraire, extorsion par des réseaux de passeurs). L’approche reste factuelle, respectueuse de la dignité humaine et orientée vers les alternatives régulières de mobilité professionnelle, universitaire et de formation locale.',
    },
    {
      num: '13',
      title: 'Organisation des campagnes radiophoniques',
      body: 'En partenariat avec les radios de proximité et radios rurales, des émissions de 30 à 45 minutes sont programmées aux heures de forte écoute. Chaque diffusion s’appuie sur un conducteur validé par l’Agent de communication et le Coordinateur de l’observatoire, incluant des témoignages anonymisés, l’intervention d’un juriste ou partenaire social et un créneau de questions-réponses sans divulgation de noms d’entreprises non confirmés.',
    },
    {
      num: '14',
      title: 'Utilisation des langues locales',
      body: 'Pour garantir l’inclusivité, les messages essentiels de prévention sont traduits et testés en Dioula, Baoulé, Bété, Sénoufo, Agni, Yacouba et autres parlers locaux pertinents selon les zones d’intervention. Les lexiques validés veillent à éviter toute stigmatisation des migrants ou des communautés et utilisent des termes clairs pour décrire la vérification de documents et les recours d’aide.',
    },
    {
      num: '15',
      title: 'Recueil sécurisé des signalements physiques',
      body: 'Lorsqu’une personne souhaite signaler une offre suspecte ou une situation préoccupante après une séance, l’entretien se déroule dans un espace calme garantissant la confidentialité visuelle et auditive. Le déclarant est informé du caractère facultatif de la communication de son identité. Les pièces présentées sont photographiées uniquement avec son consentement explicite et saisies dans le module Signalements sous numéro MV-SIG.',
    },
    {
      num: '16',
      title: 'Orientation des victimes et personnes vulnérables',
      body: 'Face à une situation de détresse (mineur non accompagné, suspicion de traite, menace physique, rupture de ressources), l’agent communautaire n’entreprend ni médiation avec les auteurs présumés ni investigation policière. Il recueille le consentement éclairé de la personne pour transmettre immédiatement le besoin identifié au Responsable protection et référencement, qui active les partenaires juridiques, médicaux, psychologiques ou consulaires compétents.',
    },
    {
      num: '17',
      title: 'Collaboration avec les autorités et partenaires locaux',
      body: 'MIGRATION VIGILANCE coopère dans un cadre institutionnel respectueux des compétences de chaque acteur : ministères techniques, services sociaux, brigades de protection des mineurs, représentations consulaires, agences des Nations Unies et ONG spécialisées. Toute transmission vers les autorités judiciaires ou policières s’effectue exclusivement par les canaux habilités de la Direction et de l’Unité Protection.',
    },
    {
      num: '18',
      title: 'Protection des personnes signalantes',
      body: 'La sécurité physique et morale des personnes signalantes prime sur toute autre considération. Aucune identité de déclarant, de témoin ou de victime ne doit figurer dans une alerte publique, une émission radio ou un rapport statistique externe. Tout risque de représailles signalé entraîne la restriction immédiate d’accès au dossier et l’alerte au Responsable protection.',
    },
    {
      num: '19',
      title: 'Confidentialité et protection des données',
      body: 'Conformément à la législation ivoirienne relative à la protection des données à caractère personnel et aux standards internationaux applicables, la collecte est strictement limitée aux données nécessaires à la vérification et à l’orientation. Les formulaires papier sont détruits dès numérisation sécurisée et validation de l’enregistrement dans l’observatoire ; aucune copie ne doit subsister sur des téléphones personnels non chiffrés.',
    },
    {
      num: '20',
      title: 'Gestion des situations urgentes',
      body: 'Sont classées urgences critiques : danger immédiat d’exploitation ou de traite, présence d’un mineur en situation de vulnérabilité extrême, départ imminent via un réseau présumé de passeurs, ou menace directe contre un agent ou un déclarant. Procédure : (1) mise en sécurité immédiate en lien avec les services d’urgence publics ; (2) contact téléphonique direct avec la permanence Protection ; (3) ouverture prioritaire du dossier MV-PRO.',
    },
    {
      num: '21',
      title: 'Fiches pratiques pour les agents de terrain',
      body: 'Chaque agent applique avant toute sortie la check-list de préparation (supports validés, annuaire d’urgence à jour, consentement éclairé), la posture d’écoute active sans jugement (ne jamais promettre un résultat financier ou judiciaire garanti), et la règle de neutralité factuelle (rapporter les propos entre guillemets et distinguer faits observés, documents remis et déclarations).',
    },
    {
      num: '22',
      title: 'Modèles de rapports d’activité',
      body: 'À l’issue de chaque action communautaire, le point focal renseigne sous 48 heures un compte rendu structuré comportant : date, localité, format de l’activité, nombre de participants ventilé de façon anonyme (femmes/hommes/jeunes), thématiques abordées, questions récurrentes du public, nombre de signalements recueillis et transmis, difficultés logistiques et recommandations.',
    },
    {
      num: '23',
      title: 'Indicateurs de suivi et d’évaluation',
      body: 'Le suivi repose sur des indicateurs quantitatifs et qualitatifs mesurables : taux de couverture des localités prioritaires, nombre de séances communautaires et d’émissions radiophoniques réalisées, nombre de participants formés à la vérification d’offres, délai moyen de remontée des signalements vers l’observatoire (< 24h pour les cas urgents), et taux de référencements effectifs vers les partenaires.',
    },
    {
      num: '24',
      title: 'Mécanismes de remontée des informations vers l’observatoire numérique',
      body: 'Les informations recueillies sur le terrain remontent selon trois canaux sécurisés : (1) saisie directe dans le module Signalements par l’agent habilité via l’application ; (2) transmission chiffrée au point focal régional en cas d’absence de connectivité ; (3) remontée de tendances agrégées hebdomadaires pour alimenter la carte MIGRATION RISK MAP et déclencher les travaux de la Migration Fact-Checking Unit.',
    },
  ];

  doc.addPage();
  addInstitutionalHeader(doc, 'MANUEL OPÉRATIONNEL · SOMMAIRE GÉNÉRAL');
  let y = 35;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('SOMMAIRE', 14, y);
  y += 7;

  autoTable(doc, {
    startY: y,
    theme: 'plain',
    tableWidth: 182,
    styles: { fontSize: 8.5, cellPadding: 1.8, overflow: 'linebreak' },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 20, bottom: 18 },
    head: [['Chapitre', 'Intitulé de la section']],
    body: chapters.map((c) => [`Chapitre ${c.num}`, c.title]),
  });

  // Chapters content flowing cleanly without blank gaps
  doc.addPage();
  addInstitutionalHeader(doc, 'MANUEL OPÉRATIONNEL · PROCÉDURES & CONTENU');
  y = 35;

  for (const ch of chapters) {
    const chTitleLines = safeSplitText(doc, `${ch.num}. ${ch.title}`, 182);
    const lines = safeSplitText(doc, ch.body, 182);
    const neededHeight = chTitleLines.length * 5 + 3 + Math.min(lines.length, 4) * 4.5 + 4;
    if (y + neededHeight > 276) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(12, 74, 110);
    doc.text(chTitleLines, 14, y);
    y += chTitleLines.length * 4.8 + 1;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(30, 41, 59);
    for (const ln of lines) {
      if (y > 276) {
        doc.addPage();
        y = 20;
      }
      doc.text(ln, 14, y);
      y += 4.5;
    }
    y += 5.5;
  }

  // Annexes flowing cleanly from remaining space if possible, else new page
  if (y > 200) {
    doc.addPage();
    addInstitutionalHeader(doc, 'ANNEXES OPÉRATIONNELLES & TABLEAUX DE RÉFÉRENCE');
    y = 35;
  } else {
    y += 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(12, 74, 110);
  doc.text('Annexe A — Distinction des responsabilités institutionnelles', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    tableWidth: 182,
    styles: { fontSize: 8.2, overflow: 'linebreak', cellPadding: 2.2 },
    headStyles: { fillColor: [12, 74, 110], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2 },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 20, bottom: 18 },
    head: [['Domaine', 'Rôle de MIGRATION VIGILANCE (Prévention & Veille)', 'Compétence exclusive des Autorités (Police, Justice, Services sociaux)']],
    body: [
      ['Offres suspectes', 'Vérification documentaire et information préventive', 'Enquête pénale, perquisition, interpellation et poursuites judiciaires'],
      ['Protection victimes', 'Écoute confidentielle, évaluation initiale et orientation', 'Mesures de protection judiciaire, placement légal, titres de séjour'],
      ['Documents remis', 'Détection d’anomalies formelles à des fins d’alerte', 'Expertise criminalistique officielle et certification légale'],
      ['Réseaux illicites', 'Signalement factuel aux canaux institutionnels habilités', 'Démantèlement opérationnel, arrestations et coopération policière'],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (y > 225) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(12, 74, 110);
  doc.text('Annexe B — Matrice des indicateurs de suivi et d’évaluation', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    tableWidth: 182,
    styles: { fontSize: 8.2, overflow: 'linebreak', cellPadding: 2.2 },
    headStyles: { fillColor: [3, 105, 161], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2 },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 20, bottom: 18 },
    head: [['Code', 'Indicateur', 'Fréquence', 'Seuil cible / Délai']],
    body: [
      ['IND-01', 'Séances communautaires tenues par région', 'Mensuelle', 'Selon plan régional approuvé'],
      ['IND-02', 'Délai de remontée des signalements critiques', 'Continue', '< 24 heures vers l’observatoire'],
      ['IND-03', 'Taux d’orientation effective des cas vulnérables', 'Trimestrielle', '100 % des cas consentants orientés'],
      ['IND-04', 'Conformité confidentialité et zéro exposition PII', 'Continue', '0 incident de divulgation publique'],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (y > 220) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(12, 74, 110);
  doc.text('Annexe C — Modèle synthétique de fiche d’activité communautaire', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    tableWidth: 182,
    styles: { fontSize: 8.2, overflow: 'linebreak', cellPadding: 2.2 },
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2 },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 20, bottom: 18 },
    head: [['Rubrique', 'Informations à consigner par le point focal']],
    body: [
      ['Identification', 'Date, Région, Localité, Type d’intervention (atelier / radio / relais), Nom du point focal'],
      ['Participation (anonyme)', 'Effectif total, répartition indicative (femmes, hommes, jeunes), langues utilisées'],
      ['Contenus diffusés', 'Thématiques traitées, numéros des alertes officielles présentées, outils distribués'],
      ['Remontées', 'Nombre de signalements MV-SIG créés, nombre d’orientations Protection MV-PRO déclenchées'],
      ['Observations', 'Nouvelles tendances de discours frauduleux observées localement, besoins logistiques'],
    ],
  });

  addPageNumbers(doc, 'MIGRATION VIGILANCE — Manuel opérationnel des interventions communautaires');
  doc.save('Manuel_Operationnel_Interventions_Communautaires_Migration_Vigilance.pdf');
}

export function exportVerificationAnalysisPdf(params: {
  reference: string;
  subjectTitle: string;
  organizationName?: string;
  destinationCountry?: string;
  report: AutomatedVerificationReport;
  customCitizenMessage?: string;
  recipientLabel?: string;
}): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addInstitutionalHeader(doc, `RAPPORT DE VÉRIFICATION ET D'AUTHENTICITÉ · ${params.reference}`);

  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(params.subjectTitle, 182);
  doc.text(titleLines, 14, y);
  y += titleLines.length * 6 + 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.8 },
    bodyStyles: { fontSize: 8.8, textColor: [30, 41, 59] },
    head: [['Référence', 'Verdict technique', 'Indice de confiance', 'Organisation / Pays']],
    body: [
      [
        params.reference,
        AUTHENTICITY_VERDICT_LABELS[params.report.authenticityVerdict] || params.report.verdictLabel,
        `${params.report.authenticityScore} / 100`,
        `${params.organizationName || 'Non précisée'} · ${params.destinationCountry || 'N/C'}`,
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  const sections: Array<{ heading: string; content: string }> = [
    { heading: '1. Synthèse de l’analyse automatisée', content: params.report.executiveSummary },
    {
      heading: '2. Résultats des recherches Internet et moteurs de recherche',
      content:
        params.report.webVerificationFindings.length > 0
          ? params.report.webVerificationFindings.map((f) => `• ${f}`).join('\n')
          : 'Aucun élément supplémentaire indexé.',
    },
    { heading: '3. Vérification de l’entité / organisation', content: params.report.organizationCheck },
    { heading: '4. Comparaison avec les procédures officielles', content: params.report.officialProcedureComparison },
    {
      heading: '5. Anomalies formelles et signaux techniques relevés',
      content:
        params.report.documentAndTechnicalAnomalies.length > 0
          ? params.report.documentAndTechnicalAnomalies.map((a) => `• ${a}`).join('\n')
          : 'Aucune anomalie critique détectée automatiquement.',
    },
    {
      heading: '6. Recommandations et message destiné au demandeur',
      content: params.customCitizenMessage || params.report.responseMessageForCitizen,
    },
  ];

  if (params.report.webSources && params.report.webSources.length > 0) {
    sections.push({
      heading: '7. Sources Web consultées lors de l’analyse',
      content: params.report.webSources.map((s) => `• ${s.title} (${s.uri})`).join('\n'),
    });
  }

  for (const sec of sections) {
    if (y > 248) {
      doc.addPage();
      addInstitutionalHeader(doc, `RAPPORT DE VÉRIFICATION · ${params.reference}`);
      y = 35;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(30, 58, 95);
    doc.text(sec.heading, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(sec.content || '—', 182);
    doc.text(lines, 14, y);
    y += lines.length * 4.5 + 6;
  }

  if (params.report.extractedEntities) {
    const ent = params.report.extractedEntities;
    const rows: Array<[string, string]> = [
      ['Adresses e-mail', (ent.emails || []).join(', ')],
      ['Téléphones / WhatsApp', (ent.phones || []).join(', ')],
      ['Sites web & URLs', (ent.websites || []).join(', ')],
      ['Réseaux sociaux', (ent.socialNetworks || []).join(', ')],
      ['Adresses physiques', (ent.addresses || []).join(' | ')],
      ['Localités / Villes', (ent.locations || []).join(', ')],
      ['Pays cités', (ent.countries || []).join(', ')],
      ['Organisations / Entités', (ent.organizations || []).join(', ')],
      ['Personnes / Interlocuteurs', (ent.personNames || []).join(', ')],
      ['Identifiants & références', (ent.identifiers || []).join(', ')],
      ['Mentions financières', (ent.financialMentions || []).join(' | ')],
      ['Dates & échéances', (ent.datesAndDeadlines || []).join(', ')],
    ].filter((r): r is [string, string] => Boolean(r[1]));

    if (rows.length > 0) {
      if (y > 235) {
        doc.addPage();
        addInstitutionalHeader(doc, `DONNÉES EXTRAITES · ${params.reference}`);
        y = 35;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.2);
      doc.setTextColor(30, 58, 95);
      doc.text('8. Coordonnées et données extraites pour vérification', 14, y);
      y += 4;
      autoTable(doc, {
        startY: y,
        theme: 'grid',
        headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8.2, textColor: [30, 41, 59] },
        head: [['Catégorie', 'Valeurs extraites']],
        body: rows,
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    }
  }

  if (y > 260) {
    doc.addPage();
    y = 25;
  }
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.2);
  doc.setTextColor(100, 116, 139);
  const discLines = doc.splitTextToSize(
    `${params.report.disclaimer}${params.recipientLabel ? ` Destinataire : ${params.recipientLabel}.` : ''}`,
    182
  );
  doc.text(discLines, 14, y);

  addPageNumbers(doc, `MIGRATION VIGILANCE — ${params.reference}`);
  doc.save(`Rapport_Verification_${params.reference}.pdf`);
}

// =========================================================
// RECONSTRUCTION — RAPPORT INDIVIDUEL DOSSIER & LIVRE ANNUEL PDF
// =========================================================
import {
  DOSSIER_CATEGORIES,
  DOSSIER_CATEGORY_MAP,
} from '../data/indicatorsCatalog';
import type {
  DossierRecord,
  MultichannelAnalysisOutput,
} from '../types/domain';
import type { ConsolidatedReportParams } from './wordExportService';

function parseDossierAnalysis(dossier: DossierRecord): MultichannelAnalysisOutput | null {
  if (!dossier.analysisJson) return null;
  try {
    return JSON.parse(dossier.analysisJson) as MultichannelAnalysisOutput;
  } catch {
    return null;
  }
}

function parseDossierVerifications(dossier: DossierRecord): Record<string, ResourceExistenceStatus | null> {
  if (!dossier.resourceVerificationsJson) return {};
  try {
    return JSON.parse(dossier.resourceVerificationsJson) as Record<string, ResourceExistenceStatus | null>;
  } catch {
    return {};
  }
}

function parseDossierDeduction(dossier: DossierRecord): CredibilityDeductionSummary | null {
  if (!dossier.credibilityAssessmentJson) return null;
  try {
    return JSON.parse(dossier.credibilityAssessmentJson) as CredibilityDeductionSummary;
  } catch {
    return null;
  }
}

export function exportIndividualDossierPdf(dossier: DossierRecord): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const catMeta = DOSSIER_CATEGORY_MAP[dossier.category];
  const analysis = parseDossierAnalysis(dossier);
  const verificationsMap = parseDossierVerifications(dossier);
  const deduction = parseDossierDeduction(dossier);

  addInstitutionalHeader(doc, `${catMeta.label.toUpperCase()} · ${dossier.dossierNumber}`);
  let y = 35;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const tLines = doc.splitTextToSize(dossier.title, 182);
  doc.text(tLines, 14, y);
  y += tLines.length * 6 + 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [['Identification', 'Détail']],
    body: [
      ['N° Dossier & Statut', `${dossier.dossierNumber} · ${dossier.statut === 'analyse_valide' ? 'VERT : ANALYSE ET VALIDÉ' : 'ROUGE : ANALYSE EN COURS'}`],
      ['Catégorie', catMeta.label],
      ['Origine / Destination', `${dossier.originCountry} → ${dossier.destinationCountry}`],
      ['Date / Tranche d’âge', `${dossier.dossierDate} · ${dossier.ageGroup}`],
      ['Organisation / Agent', `${dossier.organizationName || 'N/C'} · Agent : ${dossier.assignedAgentName || 'N/C'}`],
      ['Indice conformité / Risque', `Conformité : ${dossier.conformityIndex ?? analysis?.conformityIndex ?? 'N/C'}/100 · Risque : ${dossier.riskIndex ?? analysis?.riskIndex ?? 'N/C'}/100`],
      ['Déduction combinée (Ressources + Indicateurs)', deduction ? `${deduction.deducedVerdictLabel} (Crédibilité ${deduction.combinedCredibilityScore}/100 · Existe ${deduction.existenceRate}%)` : 'Non évalué'],
      ['Conclusion officielle', dossier.agentModifiedConclusion || dossier.officialConclusion || analysis?.officialConclusion || 'Non statué'],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  const resourceItems = analysis?.extractedEntities
    ? buildResourceVerificationItems(analysis.extractedEntities, verificationsMap)
    : [];

  const sections: Array<{ heading: string; body: string }> = [
    {
      heading: '2. Méthodologie',
      body: 'Analyse multicanale avec extraction documentaire/OCR paginée, vérification unitaire d’existence des ressources extraites (Existe / Inexistante), contrôles techniques, double analyse Gemini + ChatGPT (si configuré) et validation humaine.',
    },
    {
      heading: '3. Indicateurs analysés',
      body: dossier.indicatorLabels.length ? dossier.indicatorLabels.map((l) => `• ${l}`).join('\n') : 'Aucun indicateur rattaché.',
    },
    {
      heading: '4. Résultats des vérifications documentaires et Internet',
      body: analysis?.toolResults?.length
        ? analysis.toolResults.map((t) => `• [${t.toolName} | ${t.status}] ${t.summary}`).join('\n')
        : 'Aucune vérification exécutée.',
    },
    {
      heading: '5. Comparaison Gemini vs ChatGPT',
      body: analysis?.dualAiComparison
        ? `Gemini : ${analysis.dualAiComparison.geminiSummary}\nChatGPT : ${analysis.dualAiComparison.chatgptSummary}\nConcordances : ${analysis.dualAiComparison.concordances.join(' ; ') || 'N/C'}\nContradictions : ${analysis.dualAiComparison.contradictions.join(' ; ') || 'Aucune'}`
        : 'Non disponible.',
    },
    {
      heading: '6. Preuves et éléments recueillis',
      body: `Faits vérifiés : ${(analysis?.verifiedFacts || []).join(' ; ') || '—'}\nAffirmations non vérifiées : ${(analysis?.unverifiedClaims || []).join(' ; ') || '—'}\nContradictions / Cross-source : ${[...(analysis?.contradictoryElements || []), ...(analysis?.crossSourceContradictions || [])].join(' ; ') || 'Aucune'}`,
    },
    {
      heading: '7. Évaluation de crédibilité (Ressources vérifiées + Indicateurs)',
      body: deduction
        ? `Ressources cochées : ${deduction.checkedResources}/${deduction.totalResources} · Taux Existe : ${deduction.existenceRate}% (${deduction.existeCount}) · Taux Inexistante : ${deduction.inexistenceRate}% (${deduction.inexistanteCount}) · Indicateurs : ${deduction.indicatorCount}\nScore combiné : ${deduction.combinedCredibilityScore}/100 → Déduction : ${deduction.deducedVerdictLabel}\n${deduction.explanation}`
        : 'Vérification manuelle des ressources extraites non encore complétée.',
    },
    {
      heading: '8. Sources consultées',
      body: analysis?.webSources?.length ? analysis.webSources.map((s) => `• ${s.title} (${s.uri})`).join('\n') : 'Aucune source web externe indexée.',
    },
    {
      heading: '9. Décision finale proposée & Recommandations',
      body: `${dossier.agentModifiedDecision || analysis?.proposedFinalDecision || 'À valider'}\n\nRecommandations :\n${dossier.agentModifiedRecommendations || (analysis?.recommendations || []).map((r) => `• ${r}`).join('\n') || '—'}`,
    },
    {
      heading: '10. Validation humaine & Observations',
      body: `Validé par : ${dossier.validatedByName || 'En attente de validation'} (${dossier.validatedAt || '—'})\nNotes : ${dossier.agentNotes || 'Aucune note complémentaire.'}`,
    },
  ];

  for (const sec of sections) {
    if (y > 246) {
      doc.addPage();
      addInstitutionalHeader(doc, `${catMeta.label.toUpperCase()} · ${dossier.dossierNumber}`);
      y = 34;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 95);
    doc.text(sec.heading, 14, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(sec.body, 182);
    doc.text(lines, 14, y);
    y += lines.length * 4.3 + 5;
  }

  if (resourceItems.length > 0) {
    if (y > 220) {
      doc.addPage();
      addInstitutionalHeader(doc, `CONTRÔLE DES RESSOURCES · ${dossier.dossierNumber}`);
      y = 34;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 95);
    doc.text('11. Détail des ressources identifiées (Existe / Inexistante)', 14, y);
    y += 4;
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8.2 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      head: [['Catégorie', 'Ressource identifiée', 'Contrôle agent']],
      body: resourceItems.map((it) => [
        it.groupLabel,
        it.value,
        it.status === 'existe' ? '[X] Existe' : it.status === 'inexistante' ? '[X] Inexistante' : '[ ] Non vérifiée',
      ]),
    });
  }

  addPageNumbers(doc, `MIGRATION VIGILANCE — ${dossier.dossierNumber}`);
  doc.save(`Rapport_${dossier.dossierNumber}.pdf`);
}

export function exportConsolidatedOrBookPdf(params: ConsolidatedReportParams): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { validatedDossiers } = params;

  // Cover page
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(16, 36, 28, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('MIGRATION VIGILANCE', 16, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Observatoire institutionnel de veille, fact-checking et vérification documentaire', 16, 55);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  const titleText = params.isAnnualBook
    ? `LIVRE ANNUEL DE L’OBSERVATOIRE MIGRATION VIGILANCE (${params.yearLabel})`
    : params.reportTitle.toUpperCase();
  const coverLines = doc.splitTextToSize(titleText, 178);
  doc.text(coverLines, 16, 98);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(203, 213, 225);
  doc.text(`Période : ${params.periodLabel}`, 16, 138);
  doc.text(`Dossiers validés inclus : ${validatedDossiers.length} (statistiques strictement séparées par catégorie)`, 16, 146);
  doc.text(`Édition : ${new Date().toLocaleDateString('fr-FR')}`, 16, 154);

  // Page 2: Sommaire & Intro
  doc.addPage();
  addInstitutionalHeader(doc, params.isAnnualBook ? `LIVRE ANNUEL ${params.yearLabel} · SOMMAIRE` : `${params.reportTitle.toUpperCase()} · SOMMAIRE`);
  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('SOMMAIRE', 14, y);
  y += 5;

  autoTable(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.8 },
    body: [
      ['1.', 'Introduction générale et méthodologie'],
      ...DOSSIER_CATEGORIES.map((c, idx) => [`Chapitre ${idx + 1}`, c.label]),
      ['6.', 'Analyse géographique par pays'],
      ['7.', 'Tendances, recommandations, conclusion générale et annexes'],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 58, 95);
  doc.text('Introduction générale', 14, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const introLines = doc.splitTextToSize(params.executiveIntro, 182);
  doc.text(introLines, 14, y);
  y += introLines.length * 4.5 + 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 58, 95);
  doc.text('Méthodologie', 14, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const methLines = doc.splitTextToSize(params.methodology, 182);
  doc.text(methLines, 14, y);

  // Chapters A, B, C, D strictly separated
  DOSSIER_CATEGORIES.forEach((cat, idx) => {
    doc.addPage();
    addInstitutionalHeader(doc, `CHAPITRE ${idx + 1} · ${cat.shortLabel.toUpperCase()}`);
    let cy = 36;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`Chapitre ${idx + 1} — ${cat.label}`, 14, cy);
    cy += 6;

    const subset = validatedDossiers.filter((d) => d.category === cat.id);
    const indicatorTotal = subset.reduce((s, d) => s + (d.indicatorIds?.length || 0), 0);
    const avgRisk = subset.length ? Math.round(subset.reduce((s, d) => s + (d.riskIndex || 0), 0) / subset.length) : 0;

    autoTable(doc, {
      startY: cy,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
      head: [['Métrique (catégorie isolée)', 'Valeur']],
      body: [
        ['Nombre distinct de dossiers validés', String(subset.length)],
        ['Total des indicateurs rattachés', String(indicatorTotal)],
        ['Indice de risque moyen', `${avgRisk} / 100`],
      ],
    });

    cy = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

    autoTable(doc, {
      startY: cy,
      theme: 'striped',
      headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.8 },
      head: [['N° Dossier', 'Objet', 'Origine → Dest.', 'Risque', 'Conclusion']],
      body:
        subset.length > 0
          ? subset.map((d) => [
              d.dossierNumber,
              d.title.slice(0, 48),
              `${d.originCountry} → ${d.destinationCountry}`,
              `${d.riskIndex ?? 'N/C'}/100`,
              d.agentModifiedConclusion || d.officialConclusion || '—',
            ])
          : [['—', 'Aucun dossier validé dans cette catégorie sur la période', '—', '—', '—']],
    });
  });

  // Closing page: Country analysis, trends, recommendations, conclusion
  doc.addPage();
  addInstitutionalHeader(doc, 'ANALYSE PAR PAYS, TENDANCES & RECOMMANDATIONS');
  y = 35;

  const countryMap = new Map<string, number>();
  validatedDossiers.forEach((d) => {
    const key = `${d.originCountry} → ${d.destinationCountry}`;
    countryMap.set(key, (countryMap.get(key) || 0) + 1);
  });

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [['Corridor Pays (Origine → Destination)', 'Dossiers validés']],
    body:
      countryMap.size > 0
        ? Array.from(countryMap.entries()).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, String(v)])
        : [['Aucune donnée géographique sur la période', '0']],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  const endBlocks = [
    { h: 'Tendances observées', b: params.trendsNote },
    { h: 'Recommandations', b: params.recommendations },
    { h: 'Conclusion générale', b: params.conclusion },
  ];
  for (const blk of endBlocks) {
    if (y > 248) {
      doc.addPage();
      y = 25;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 58, 95);
    doc.text(blk.h, 14, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(blk.b, 182);
    doc.text(lines, 14, y);
    y += lines.length * 4.5 + 6;
  }

  addPageNumbers(doc, `MIGRATION VIGILANCE — ${params.isAnnualBook ? `Livre Annuel ${params.yearLabel}` : params.periodLabel}`);
  doc.save(
    params.isAnnualBook
      ? `Livre_Annuel_Migration_Vigilance_${params.yearLabel}.pdf`
      : `Rapport_Consolide_Migration_Vigilance_${params.periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
  );
}

interface StructuredGuideSections {
  subtitle: string;
  explanation: string;
  steps: string[];
  keyTakeaways: string[];
  sources: string;
}

function parseStructuredGuideContent(res: TrainingResourceRecord): StructuredGuideSections {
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

function drawSingleJustifiedLinePdf(
  doc: jsPDF,
  line: string,
  x: number,
  y: number,
  maxWidthMm: number,
  isLastLine: boolean
): void {
  if (isLastLine) {
    doc.text(line, x, y);
    return;
  }
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    doc.text(line, x, y);
    return;
  }
  const wordWidths = words.map((w) => doc.getTextWidth(w));
  const totalWordsWidth = wordWidths.reduce((a, b) => a + b, 0);
  const spaceLeft = maxWidthMm - totalWordsWidth;
  if (spaceLeft <= 0 || spaceLeft > maxWidthMm * 0.48) {
    doc.text(line, x, y);
    return;
  }
  const gap = spaceLeft / (words.length - 1);
  let curX = x;
  for (let i = 0; i < words.length; i += 1) {
    doc.text(words[i], curX, y);
    curX += wordWidths[i] + gap;
  }
}

function measureParagraphLinesCountPdf(
  doc: jsPDF,
  rawText: string,
  maxWidthMm: number
): number {
  const paragraphs = (rawText || '')
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  let total = 0;
  for (const para of paragraphs) {
    total += safeSplitText(doc, para, maxWidthMm).length;
  }
  return Math.max(1, total);
}

function drawJustifiedStaticBlockPdf(
  doc: jsPDF,
  rawText: string,
  x: number,
  startY: number,
  maxWidthMm: number,
  lineHeightMm: number,
  paragraphGapMm = 1.4
): number {
  let curY = startY;
  const paragraphs = (rawText || '')
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const para of paragraphs) {
    const lines = safeSplitText(doc, para, maxWidthMm);
    for (let i = 0; i < lines.length; i += 1) {
      drawSingleJustifiedLinePdf(doc, lines[i], x, curY, maxWidthMm, i === lines.length - 1);
      curY += lineHeightMm;
    }
    curY += paragraphGapMm;
  }
  return curY;
}

function drawJustifiedParagraphsPdf(
  doc: jsPDF,
  rawText: string,
  x: number,
  maxWidthMm: number,
  lineHeightMm: number,
  getY: () => number,
  setY: (nextY: number) => void,
  ensureSpaceFn: (needed: number) => void,
  paragraphGapMm = 1.8
): void {
  const paragraphs = (rawText || '')
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const para of paragraphs) {
    const lines = safeSplitText(doc, para, maxWidthMm);
    for (let i = 0; i < lines.length; i += 1) {
      ensureSpaceFn(lineHeightMm + 1);
      const curY = getY();
      drawSingleJustifiedLinePdf(doc, lines[i], x, curY, maxWidthMm, i === lines.length - 1);
      setY(curY + lineHeightMm);
    }
    setY(getY() + paragraphGapMm);
  }
}

export async function exportTrainingResourcePdf(res: TrainingResourceRecord): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const parsed = parseStructuredGuideContent(res);

  const dayMeta = TRAINING_DAYS.find((d) => d.dayNumber === res.dayNumber);
  const heroPhotoSrc =
    (dayMeta && TRAINING_ILLUSTRATIONS[dayMeta.illustrationKey]?.src) ||
    TRAINING_AUDIO_SLIDESHOW_IMAGES[Math.max(0, res.dayNumber) % TRAINING_AUDIO_SLIDESHOW_IMAGES.length]?.src ||
    TRAINING_ILLUSTRATIONS.hero_community.src;
  const lettrinePhotoSrc =
    TRAINING_AUDIO_SLIDESHOW_IMAGES[(Math.max(1, res.dayNumber) + 4) % TRAINING_AUDIO_SLIDESHOW_IMAGES.length]?.src ||
    heroPhotoSrc;

  const [bgWatermark, headerBanner, lettrineThumb] = await Promise.all([
    createFullPageBgWatermarkJpeg(heroPhotoSrc),
    createModuleHeaderBannerJpeg(heroPhotoSrc),
    createDropCapThumbJpeg(lettrinePhotoSrc),
  ]);

  if (bgWatermark) {
    doc.addImage(bgWatermark, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }

  // Ocean Blue Header Bar + Yellow Accent
  doc.setFillColor(12, 74, 110);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(14, 4.5, 18, 1.4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MIGRATION VIGILANCE', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(224, 242, 254);
  doc.text(
    `GUIDE PRATIQUE COMMUNAUTAIRE · ${res.dayNumber > 0 ? `SÉQUENCE ${res.dayNumber}` : 'SUPPORT TRANSVERSAL'}`,
    14,
    18
  );

  let y = 27;
  const ensureSpace = (needed = 16) => {
    if (y + needed > 274) {
      doc.addPage();
      if (bgWatermark) {
        doc.addImage(bgWatermark, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
      y = 18;
    }
  };

  // Title (16 pt) over Ocean Blue header banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const titleLines = safeSplitText(doc, res.title, 170);
  const bannerH = Math.max(36, 18 + titleLines.length * 6.5);
  if (headerBanner) {
    doc.addImage(headerBanner, 'JPEG', 14, y, 182, bannerH, undefined, 'FAST');
  } else {
    doc.setFillColor(12, 74, 110);
    doc.rect(14, y, 182, bannerH, 'F');
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(250, 204, 21);
  doc.text(
    res.dayNumber > 0 ? `SÉQUENCE ${res.dayNumber} · FICHE PRATIQUE ILLUSTRÉE` : 'GUIDE TRANSVERSAL ILLUSTRÉ',
    19,
    y + 7.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(titleLines, 19, y + 16);
  y += bannerH + 6;

  // Subtitle (14 pt)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(51, 65, 85);
  const subLines = safeSplitText(doc, parsed.subtitle, 182);
  doc.text(subLines, 14, y);
  y += subLines.length * 5.8 + 4;

  // Box 1: Petite explication ("En bref") — Subtitle 14pt + Justified Paragraph 13pt
  const hasLettrine = Boolean(lettrineThumb);
  const textX = hasLettrine ? 47 : 20;
  const textW = hasLettrine ? 144 : 170;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  const expLineCount = measureParagraphLinesCountPdf(doc, parsed.explanation, textW);
  const expBoxH = Math.max(hasLettrine ? 36 : 24, expLineCount * 5.4 + 16);
  ensureSpace(Math.min(expBoxH + 4, 240));
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, expBoxH, 'F');
  doc.setFillColor(12, 74, 110);
  doc.rect(14, y, 2.2, expBoxH, 'F');
  if (lettrineThumb) {
    doc.addImage(lettrineThumb, 'JPEG', 19, y + 4, 24, 24, undefined, 'FAST');
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(12, 74, 110);
  doc.text('EN BREF — PETITE EXPLICATION', textX, y + 7.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(51, 65, 85);
  drawJustifiedStaticBlockPdf(doc, parsed.explanation, textX, y + 14.5, textW, 5.4);
  y += expBoxH + 7;

  // Section 2: Guide étape par étape (Title 16pt, Step Subtitle 14pt, Paragraphs 13pt Justified)
  if (parsed.steps.length > 0) {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(12, 74, 110);
    doc.text('GUIDE ÉTAPE PAR ÉTAPE', 14, y);
    y += 2;
    doc.setDrawColor(3, 105, 161);
    doc.setLineWidth(0.7);
    doc.line(14, y, 68, y);
    doc.setLineWidth(0.2);
    y += 6.5;

    for (const rawStep of parsed.steps) {
      const dashSplit = rawStep.match(/^(Étape\s+\d+\s*[—:-]\s*[^:]+):(.*)$/i);
      if (dashSplit) {
        const stepTitle = dashSplit[1].trim();
        const stepBody = dashSplit[2].trim();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        const titleWrap = safeSplitText(doc, stepTitle, 177);
        ensureSpace(titleWrap.length * 5.8 + 14);
        doc.setTextColor(12, 74, 110);
        doc.text(titleWrap, 15, y);
        y += titleWrap.length * 5.8 + 1.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(13);
        doc.setTextColor(51, 65, 85);
        drawJustifiedParagraphsPdf(
          doc,
          stepBody,
          17,
          175,
          5.4,
          () => y,
          (v) => {
            y = v;
          },
          ensureSpace,
          2.2
        );
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(13);
        doc.setTextColor(51, 65, 85);
        drawJustifiedParagraphsPdf(
          doc,
          rawStep,
          17,
          175,
          5.4,
          () => y,
          (v) => {
            y = v;
          },
          ensureSpace,
          2.0
        );
      }
    }
    y += 3;
  }

  // Box 3: Encadré "Je retiens" — Subtitle 14pt + Justified Paragraphs 13pt
  if (parsed.keyTakeaways.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    const preparedBullets = parsed.keyTakeaways.map((kt) => safeSplitText(doc, `✓  ${kt}`, 170));
    const totalBulletLines = preparedBullets.reduce((acc, arr) => acc + arr.length, 0);
    const retBoxH = Math.max(24, totalBulletLines * 5.4 + parsed.keyTakeaways.length * 1.8 + 16);
    ensureSpace(Math.min(retBoxH + 4, 240));
    doc.setFillColor(12, 74, 110);
    doc.rect(14, y, 182, retBoxH, 'F');
    doc.setFillColor(250, 204, 21);
    doc.rect(14, y, 2.5, retBoxH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(250, 204, 21);
    doc.text('JE RETIENS L’ESSENTIEL', 20, y + 7.5);

    let ry = y + 14.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    for (const kt of parsed.keyTakeaways) {
      ry = drawJustifiedStaticBlockPdf(doc, `✓  ${kt}`, 20, ry, 170, 5.4, 1.8);
    }
    y += retBoxH + 6;
  }

  // Sources strip (13pt justified)
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  drawJustifiedParagraphsPdf(
    doc,
    `Sources officielles : ${parsed.sources}`,
    14,
    182,
    5.4,
    () => y,
    (v) => {
      y = v;
    },
    ensureSpace,
    1.5
  );

  addPageNumbers(doc, 'MIGRATION VIGILANCE — Guide pratique');
  doc.save(`Guide_${res.id}_${res.title.slice(0, 32).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function exportTrainingExercisePdf(exo: TrainingExerciseRecord): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addInstitutionalHeader(doc, `FICHE D'EXERCICE PRATIQUE · SÉQUENCE ${exo.dayNumber} · MODULE ${exo.moduleNumber}`);
  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  const tLines = safeSplitText(doc, exo.title, 182);
  doc.text(tLines, 14, y);
  y += tLines.length * 6 + 6;

  let questions: string[] = [];
  try {
    questions = JSON.parse(exo.questionsJson) as string[];
  } catch {
    questions = [];
  }

  const blocks = [
    { h: '1. Mise en situation / Document à analyser', b: exo.scenarioText },
    { h: '2. Questions de travail', b: questions.map((q, idx) => `${idx + 1}. ${q}`).join('\n') || 'Travail en groupe.' },
    { h: '3. Repères d’analyse pour le formateur / la restitution', b: exo.correctionGuide },
  ];

  for (const blk of blocks) {
    if (y > 250) {
      doc.addPage();
      y = 22;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    const hLines = safeSplitText(doc, blk.h, 182);
    doc.text(hLines, 14, y);
    y += hLines.length * 5.2 + 0.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const lines = safeSplitText(doc, blk.b, 182);
    for (const line of lines) {
      if (y > 272) {
        doc.addPage();
        y = 22;
      }
      doc.text(line, 14, y);
      y += 5;
    }
    y += 6;
  }

  addPageNumbers(doc, 'MIGRATION VIGILANCE — Exercices pratiques de formation');
  doc.save(`Exercice_J${exo.dayNumber}_M${exo.moduleNumber}.pdf`);
}

export function exportActionPlanPdf(plan: ActionPlanDraft): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addInstitutionalHeader(doc, 'SÉQUENCE 5 · MODULE 16 · PLAN D’ACTION COMMUNAUTAIRE');

  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  const planTitleLines = safeSplitText(
    doc,
    `Plan d’action communautaire — ${plan.communityOrLocality || 'Localité'}`,
    182
  );
  doc.text(planTitleLines, 14, y);
  y += planTitleLines.length * 6.2 + 1;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const planSubLines = safeSplitText(
    doc,
    `Élaboré par : ${plan.authorOrGroup || 'Équipe communautaire'} · Date : ${new Date().toLocaleDateString('fr-FR')}`,
    182
  );
  doc.text(planSubLines, 14, y);
  y += planSubLines.length * 4.5 + 4;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    tableWidth: 182,
    headStyles: { fillColor: [3, 105, 161], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59] },
    styles: { overflow: 'linebreak', cellPadding: 2.5 },
    columnStyles: { 0: { cellWidth: 52, fontStyle: 'bold' }, 1: { cellWidth: 130 } },
    margin: { left: 14, right: 14, top: 18, bottom: 20 },
    head: [['Rubrique du plan', 'Contenu défini par les participants']],
    body: [
      ['1. Problème identifié', plan.identifiedProblem || 'À compléter'],
      ['2. Publics visés', plan.targetAudiences || 'À compléter'],
      ['3. Objectifs', plan.objectives || 'À compléter'],
      ['4. Activités prévues', plan.plannedActivities || 'À compléter'],
      ['5. Partenaires locaux', plan.localPartners || 'À compléter'],
      ['6. Calendrier', plan.schedule || 'À compléter'],
      ['7. Moyens nécessaires', plan.requiredResources || 'À compléter'],
      ['8. Résultats attendus', plan.expectedResults || 'À compléter'],
    ],
  });

  addPageNumbers(doc, 'MIGRATION VIGILANCE — Plan d’action communautaire');
  doc.save(`Plan_Action_Communautaire_${(plan.communityOrLocality || 'Localite').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export async function exportGeneralTrainingGuidePdf(
  modules: TrainingModuleRecord[],
  _resources?: TrainingResourceRecord[]
): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const ordered = [...modules].sort((a, b) => a.moduleNumber - b.moduleNumber);

  // Deduplicated async asset prep cache for fast editorial export
  const bannerCache = new Map<string, string | null>();
  const thumbCache = new Map<string, string | null>();
  const bgCache = new Map<string, string | null>();
  const featureCache = new Map<string, string | null>();

  const getBanner = async (src: string) => {
    if (!bannerCache.has(src)) bannerCache.set(src, await createModuleHeaderBannerJpeg(src));
    return bannerCache.get(src) || null;
  };
  const getThumb = async (src: string) => {
    if (!thumbCache.has(src)) thumbCache.set(src, await createDropCapThumbJpeg(src));
    return thumbCache.get(src) || null;
  };
  const getBg = async (src: string) => {
    if (!bgCache.has(src)) bgCache.set(src, await createFullPageBgWatermarkJpeg(src));
    return bgCache.get(src) || null;
  };
  const getFeature = async (src: string) => {
    if (!featureCache.has(src)) featureCache.set(src, await createWideFeaturePhotoJpeg(src));
    return featureCache.get(src) || null;
  };

  // Preload Portrait Blended Cover + Page 2 Watermark
  const coverBgUrl = await createBlendedPortraitCoverJpeg(GUIDE_COVER_PORTRAIT_SRC);
  const page2WatermarkUrl = await getBg(TRAINING_ILLUSTRATIONS.hero_community.src);

  // =========================================================
  // PAGE 1 : COUVERTURE PORTRAIT PLEINE PAGE BLENDÉE (210x297mm)
  // =========================================================
  doc.setFillColor(12, 74, 110);
  doc.rect(0, 0, 210, 297, 'F');
  if (coverBgUrl) {
    doc.addImage(coverBgUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }

  // Editorial top yellow hairline + brand header over Ocean Blue portrait gradient
  doc.setFillColor(250, 204, 21);
  doc.rect(18, 26, 36, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MIGRATION VIGILANCE', 18, 37);
  doc.setTextColor(224, 242, 254);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Espace numérique de formation et d’autonomisation communautaire', 18, 43.5);

  // Main Cover Titles placed in Ocean Blue lower-mid band over the portrait blend
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('MANUEL COMPLET DE RÉFÉRENCE · ÉDITION ILLUSTRÉE', 18, 162);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const coverTitle = doc.splitTextToSize(
    `GUIDE GÉNÉRAL DE FORMATION COMMUNAUTAIRE (${ordered.length} MODULES)`,
    174
  );
  doc.text(coverTitle, 18, 173);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(224, 242, 254);
  drawJustifiedStaticBlockPdf(
    doc,
    'Manuel structuré destiné aux migrants de retour, jeunes, femmes, leaders communautaires et populations locales : titres illustrés, explications concises, guides étape par étape, repères « Je retiens », vérification des pays de destination et orientation sécurisée.',
    18,
    190,
    174,
    5.4
  );

  // Crisp bottom Ocean Blue metadata box with Yellow border
  doc.setFillColor(12, 74, 110);
  doc.setDrawColor(250, 204, 21);
  doc.rect(18, 228, 174, 52, 'FD');
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('STRUCTURE PÉDAGOGIQUE DU GUIDE', 24, 238);
  doc.setTextColor(224, 242, 254);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`• Parcours complet : 5 séquences thématiques — ${ordered.length} modules illustrés`, 24, 247);
  doc.text('• Design éditorial : Lettrines illustrées, bannières et pages en filigrane', 24, 254);
  doc.text('• Sources vérifiées : OIM, OIT, ONUDC, HCR, portails et registres officiels', 24, 261);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`• Édition hors-ligne (${new Date().toLocaleDateString('fr-FR')}) — Initiative de Aka et Migration Consulting`, 24, 269);

  // =========================================================
  // PAGE 2 : ARCHITECTURE, AXES & CONTACTS (SUR FOND TRANSPARENT)
  // =========================================================
  doc.addPage();
  let activePageBg: string | null = page2WatermarkUrl;
  if (activePageBg) {
    doc.addImage(activePageBg, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }
  doc.setFillColor(12, 74, 110);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('MIGRATION VIGILANCE · GUIDE GÉNÉRAL DE FORMATION', 14, 10.5);
  doc.setTextColor(224, 242, 254);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('ARCHITECTURE DU PROGRAMME & RÉPERTOIRE D’ORIENTATION', 14, 17);

  let cy = 32;
  const ensureGuideSpace = (needed = 20) => {
    if (cy + needed > 274) {
      doc.addPage();
      if (activePageBg) {
        doc.addImage(activePageBg, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
      cy = 18;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(12, 74, 110);
  doc.text('1. Les quatre axes pédagogiques', 14, cy);
  cy += 4.5;

  autoTable(doc, {
    startY: cy,
    theme: 'grid',
    tableWidth: 182,
    headStyles: { fillColor: [12, 74, 110], textColor: 255, fontSize: 10 },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59], fillColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    styles: { overflow: 'linebreak', cellPadding: 2.2 },
    columnStyles: {
      0: { cellWidth: 24, fontStyle: 'bold' },
      1: { cellWidth: 52, fontStyle: 'bold' },
      2: { cellWidth: 106 },
    },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 18, bottom: 20 },
    head: [['Axe', 'Intitulé', 'Finalité communautaire']],
    body: TRAINING_FOUR_AXES.map((a) => [`AXE ${a.number}`, a.title, a.description]),
  });

  cy = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  ensureGuideSpace(44);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(12, 74, 110);
  doc.text('2. Sommaire des séquences pédagogiques', 14, cy);
  cy += 4.5;

  autoTable(doc, {
    startY: cy,
    theme: 'striped',
    tableWidth: 182,
    headStyles: { fillColor: [3, 105, 161], textColor: 255, fontSize: 10 },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    styles: { overflow: 'linebreak', cellPadding: 2.2 },
    columnStyles: {
      0: { cellWidth: 32, fontStyle: 'bold' },
      1: { cellWidth: 106 },
      2: { cellWidth: 44 },
    },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 18, bottom: 20 },
    head: [['Séquence', 'Thématique principale', 'Modules']],
    body: TRAINING_DAYS.map((d) => [d.label, d.title, d.moduleNumbers.map((n) => `M${n}`).join(', ')]),
  });

  cy = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  ensureGuideSpace(50);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(12, 74, 110);
  doc.text('3. Contacts d’orientation (Exemple Côte d’Ivoire)', 14, cy);
  cy += 4.5;

  autoTable(doc, {
    startY: cy,
    theme: 'grid',
    tableWidth: 182,
    headStyles: { fillColor: [12, 74, 110], textColor: 255, fontSize: 10 },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    styles: { overflow: 'linebreak', cellPadding: 2.2 },
    columnStyles: {
      0: { cellWidth: 62, fontStyle: 'bold' },
      1: { cellWidth: 55 },
      2: { cellWidth: 65 },
    },
    rowPageBreak: 'avoid',
    margin: { left: 14, right: 14, top: 18, bottom: 20 },
    head: [['Service / Dispositif', 'Contact (ex. Côte d’Ivoire)', 'Équivalent à renseigner localement']],
    body: [
      ['Cellule / Comité lutte contre la traite', 'CNLTP : 1308', 'Ligne verte anti-traite nationale'],
      ['Protection de l’enfance (< 18 ans)', 'Allô Enfance : 116', 'Ligne enfance / Brigade des mineurs'],
      ['Urgences Police / Gendarmerie', '110 / 111 / 170', 'Numéro national de secours (17 / 117)'],
      ['Urgences sanitaires / médicales', 'SAMU : 185', 'Urgences médicales (15 / SAMU)'],
      ['Insertion professionnelle jeunes', 'AEJ : 1399', 'Agence nationale emploi (ANPE, FNE, etc.)'],
      ['Appui humanitaire & réintégration', 'OIM / Croix-Rouge / Centres sociaux', 'Bureaux OIM, HCR et centres sociaux locaux'],
    ],
  });

  cy = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  const parseArr = <T,>(raw: string): T[] => {
    try {
      return JSON.parse(raw) as T[];
    } catch {
      return [];
    }
  };

  let lastRenderedDay = 0;

  // Editorial module flow: Sequence wide-format divider photo + Module dimmed header banner (Title 16pt, Subtitle 14pt) + Lettrine + 13pt Justified paragraphs
  for (const mod of ordered) {
    const illEntry = TRAINING_ILLUSTRATIONS[mod.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community;
    const altSlideshowEntry =
      TRAINING_AUDIO_SLIDESHOW_IMAGES[(mod.moduleNumber * 2 + 1) % TRAINING_AUDIO_SLIDESHOW_IMAGES.length] || illEntry;

    // Alternating full-page subtle watermark background so content stays legible on low-opacity photography
    const useFullBgForMod = mod.moduleNumber % 2 === 1;
    activePageBg = useFullBgForMod ? await getBg(altSlideshowEntry.src) : null;

    // Wide Feature Image Divider at the start of every new Sequence (Séquences 1..5)
    if (mod.dayNumber !== lastRenderedDay) {
      lastRenderedDay = mod.dayNumber;
      const dayMeta = TRAINING_DAYS.find((d) => d.dayNumber === mod.dayNumber);
      const dayImgSrc =
        (dayMeta && TRAINING_ILLUSTRATIONS[dayMeta.illustrationKey]?.src) || illEntry.src;
      const wideDayBanner = await getFeature(dayImgSrc);

      doc.addPage();
      if (activePageBg) {
        doc.addImage(activePageBg, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
      cy = 18;

      if (wideDayBanner) {
        doc.addImage(wideDayBanner, 'JPEG', 14, cy, 182, 62, undefined, 'FAST');
      } else {
        doc.setFillColor(12, 74, 110);
        doc.rect(14, cy, 182, 62, 'F');
      }
      doc.setFillColor(250, 204, 21);
      doc.rect(20, cy + 29, 22, 1.3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(250, 204, 21);
      doc.text(dayMeta ? dayMeta.label : `SÉQUENCE ${mod.dayNumber}`, 20, cy + 37);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      const dTitleLines = safeSplitText(doc, dayMeta?.title || mod.axisName, 170);
      doc.text(dTitleLines.slice(0, 2), 20, cy + 46);
      cy += 68;
    }

    const [modBannerImg, modLettrineImg] = await Promise.all([
      getBanner(illEntry.src),
      getThumb(altSlideshowEntry.src),
    ]);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    const mTitle = safeSplitText(doc, `Module ${mod.moduleNumber} — ${mod.title}`, 170);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(14);
    const axisLines = safeSplitText(doc, mod.axisName, 170);
    const headerBannerH = Math.max(40, 20 + mTitle.length * 6.5 + axisLines.length * 5.8);
    ensureGuideSpace(Math.min(headerBannerH + 42, 240));

    // Module Image Banner with Title (16pt) & Subtitle (14pt) Directly On Top
    if (modBannerImg) {
      doc.addImage(modBannerImg, 'JPEG', 14, cy, 182, headerBannerH, undefined, 'FAST');
    } else {
      doc.setFillColor(12, 74, 110);
      doc.rect(14, cy, 182, headerBannerH, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(250, 204, 21);
    doc.text(`SÉQUENCE ${mod.dayNumber}  ·  MODULE ${mod.moduleNumber} / ${ordered.length}`, 19, cy + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text(mTitle, 19, cy + 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(14);
    doc.setTextColor(224, 242, 254);
    doc.text(axisLines, 19, cy + 17 + mTitle.length * 6.5);
    cy += headerBannerH + 5;

    // Petite explication ("En bref") with Lettrine — Subtitle 14pt + Justified Paragraph 13pt
    const hasLettrine = Boolean(modLettrineImg);
    const introTextX = hasLettrine ? 47 : 19;
    const introTextW = hasLettrine ? 144 : 171;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    const introLineCount = measureParagraphLinesCountPdf(doc, mod.introduction, introTextW);
    const introBoxH = Math.max(hasLettrine ? 36 : 24, introLineCount * 5.4 + 16);
    ensureGuideSpace(Math.min(introBoxH + 4, 240));

    doc.setFillColor(241, 245, 249);
    doc.rect(14, cy, 182, introBoxH, 'F');
    doc.setFillColor(12, 74, 110);
    doc.rect(14, cy, 2, introBoxH, 'F');
    if (modLettrineImg) {
      doc.addImage(modLettrineImg, 'JPEG', 19, cy + 4, 24, 24, undefined, 'FAST');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(12, 74, 110);
    doc.text('En bref — Explication', introTextX, cy + 7.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.setTextColor(51, 65, 85);
    drawJustifiedStaticBlockPdf(doc, mod.introduction, introTextX, cy + 14.2, introTextW, 5.4);
    cy += introBoxH + 6;

    // Objectifs pédagogiques — Sous-titre 14pt + Paragraphes 13pt Justifiés
    ensureGuideSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(12, 74, 110);
    doc.text('Objectifs pédagogiques :', 14, cy);
    cy += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.setTextColor(51, 65, 85);
    for (const obj of mod.objectives) {
      drawJustifiedParagraphsPdf(
        doc,
        `• ${obj}`,
        16,
        178,
        5.4,
        () => cy,
        (v) => {
          cy = v;
        },
        ensureGuideSpace,
        1.5
      );
    }
    cy += 2.5;

    // Contenu détaillé — Sous-titres 14pt + Paragraphes 13pt Justifiés
    const sections = parseArr<TrainingSectionBlock>(mod.detailedContentJson);
    for (const sec of sections) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      const hLines = safeSplitText(doc, sec.heading, 182);
      ensureGuideSpace(hLines.length * 5.8 + 14);
      doc.setTextColor(12, 74, 110);
      doc.text(hLines, 14, cy);
      cy += hLines.length * 5.8 + 2;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(51, 65, 85);
      for (const p of sec.paragraphs) {
        drawJustifiedParagraphsPdf(
          doc,
          p,
          14,
          182,
          5.4,
          () => cy,
          (v) => {
            cy = v;
          },
          ensureGuideSpace,
          2.0
        );
      }
      if (sec.bullets) {
        for (const b of sec.bullets) {
          drawJustifiedParagraphsPdf(
            doc,
            `- ${b}`,
            17,
            177,
            5.4,
            () => cy,
            (v) => {
              cy = v;
            },
            ensureGuideSpace,
            1.4
          );
        }
      }
      if (sec.toolCard) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        const tcHeader = safeSplitText(
          doc,
          `Étape pratique — ${sec.toolCard.toolName}${sec.toolCard.toolUrl ? ` (${sec.toolCard.toolUrl})` : ''}`,
          176
        );
        ensureGuideSpace(tcHeader.length * 5.8 + 12);
        doc.setTextColor(12, 74, 110);
        doc.text(tcHeader, 17, cy);
        cy += tcHeader.length * 5.8 + 1.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(13);
        doc.setTextColor(51, 65, 85);
        for (let sIdx = 0; sIdx < sec.toolCard.modeUtilisation.length; sIdx += 1) {
          drawJustifiedParagraphsPdf(
            doc,
            `${sIdx + 1}. ${sec.toolCard.modeUtilisation[sIdx]}`,
            19,
            175,
            5.4,
            () => cy,
            (v) => {
              cy = v;
            },
            ensureGuideSpace,
            1.4
          );
        }
      }
      if (sec.sources && sec.sources.length > 0) {
        const srcText = `Sources : ${sec.sources.map((s) => `${s.label}${s.url ? ` (${s.url})` : ''}`).join(' ; ')}`;
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(13);
        doc.setTextColor(71, 85, 105);
        drawJustifiedParagraphsPdf(
          doc,
          srcText,
          14,
          182,
          5.4,
          () => cy,
          (v) => {
            cy = v;
          },
          ensureGuideSpace,
          2.0
        );
      }
      cy += 2;
    }

    const defs = parseArr<TrainingDefinitionItem>(mod.definitionsJson);
    if (defs.length > 0) {
      ensureGuideSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(12, 74, 110);
      doc.text('Définitions clés :', 14, cy);
      cy += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(51, 65, 85);
      for (const d of defs) {
        const txt = `• ${d.term} : ${d.definition}${d.sourceLabel ? ` [Source : ${d.sourceLabel}]` : ''}`;
        drawJustifiedParagraphsPdf(
          doc,
          txt,
          16,
          178,
          5.4,
          () => cy,
          (v) => {
            cy = v;
          },
          ensureGuideSpace,
          1.6
        );
      }
      cy += 2;
    }

    const cases = parseArr<TrainingCaseStudy>(mod.caseStudiesJson);
    if (cases.length > 0) {
      ensureGuideSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(12, 74, 110);
      doc.text('Cas pratiques et orientation :', 14, cy);
      cy += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(51, 65, 85);
      for (const c of cases) {
        drawJustifiedParagraphsPdf(
          doc,
          `• ${c.title} : ${c.situation} → ${c.recommendedOrientation}`,
          16,
          178,
          5.4,
          () => cy,
          (v) => {
            cy = v;
          },
          ensureGuideSpace,
          1.8
        );
      }
      cy += 2;
    }

    // Encadré "Je retiens" à la fin de chaque module — Sous-titre 14pt + Paragraphes 13pt Justifiés
    if (mod.keyTakeaways.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      const preparedTakeaways = mod.keyTakeaways.map((kt) => safeSplitText(doc, `✓  ${kt}`, 170));
      const ktLinesTotal = preparedTakeaways.reduce((acc, l) => acc + l.length, 0);
      const boxH = Math.max(22, ktLinesTotal * 5.4 + mod.keyTakeaways.length * 1.6 + 15);
      ensureGuideSpace(Math.min(boxH + 4, 240));
      doc.setFillColor(12, 74, 110);
      doc.rect(14, cy, 182, boxH, 'F');
      doc.setFillColor(250, 204, 21);
      doc.rect(14, cy, 2.2, boxH, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(250, 204, 21);
      doc.text('JE RETIENS (POINTS CLÉS DU MODULE)', 19, cy + 7.2);
      let ky = cy + 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(255, 255, 255);
      for (const kt of mod.keyTakeaways) {
        ky = drawJustifiedStaticBlockPdf(doc, `✓  ${kt}`, 19, ky, 170, 5.4, 1.6);
      }
      cy += boxH + 7;
    } else {
      cy += 5;
    }
  }

  addPageNumbers(doc, `MIGRATION VIGILANCE — Guide général (${ordered.length} modules)`);
  doc.save('Guide_General_Formation_Migration_Vigilance.pdf');
}

export function exportDestinationVerificationPdf(draft: DestinationProposalVerificationDraft): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addInstitutionalHeader(doc, 'SÉQUENCE 5 · MODULE 17 · GRILLE DE VÉRIFICATION D’UNE PROPOSITION MIGRATOIRE');

  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(12, 74, 110);
  const destTitleLines = safeSplitText(doc, `Grille de vérification — ${draft.targetCountry || 'Pays cible'}`, 182);
  doc.text(destTitleLines, 14, y);
  y += destTitleLines.length * 5.8 + 1;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const destSubLines = safeSplitText(
    doc,
    `Participant(e) : ${draft.participantName || 'Participant'} · Date : ${new Date().toLocaleDateString('fr-FR')}`,
    182
  );
  doc.text(destSubLines, 14, y);
  y += destSubLines.length * 4.4 + 3;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    tableWidth: 182,
    headStyles: { fillColor: [12, 74, 110], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [15, 23, 42] },
    styles: { overflow: 'linebreak', cellPadding: 2.5 },
    columnStyles: { 0: { cellWidth: 58, fontStyle: 'bold' }, 1: { cellWidth: 124 } },
    margin: { left: 14, right: 14, top: 18, bottom: 20 },
    head: [['Critère vérifié (sources officielles)', 'Constat du participant']],
    body: [
      ['1. Émetteur de l’offre', draft.issuerIdentity || 'Non renseigné'],
      ['2. Pays cible & téléphone', `${draft.targetCountry || '—'} (${draft.phoneIndicativeMatch || 'Indicatif non vérifié'})`],
      ['3. Employeur / Agence', draft.companyOrAgencyName || 'Non renseigné'],
      ['4. Registre légal consulté', draft.registryChecked || 'Non renseigné'],
      ['5. Portail consulaire officiel', draft.consularPortalChecked || 'Non renseigné'],
      ['6. Salaire annoncé vs réalité', draft.promisedSalaryVsMarket || 'Non renseigné'],
      ['7. Frais & retenue de papiers', draft.upfrontFeesOrPassportRetention || 'Non renseigné'],
      ['8. Signaux d’alarme détectés', draft.redFlagsDetected || 'Aucun signal saisi'],
      ['9. Verdict final de vigilance', draft.verdict || 'À compléter'],
    ],
  });

  addPageNumbers(doc, 'MIGRATION VIGILANCE — Module 17 · Prévention exclusive');
  doc.save(`Grille_Verification_Proposition_${(draft.targetCountry || 'Destination').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function exportCountryInquiryPdf(draft: CountryRealityInquiryDraft): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addInstitutionalHeader(doc, 'SÉQUENCE 5 · MODULE 18 · ANALYSE D’UN PAYS DE DESTINATION');

  let y = 36;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(12, 74, 110);
  const inqTitleLines = safeSplitText(doc, `Enquête documentaire — ${draft.targetCountry || 'Pays cible'}`, 182);
  doc.text(inqTitleLines, 14, y);
  y += inqTitleLines.length * 5.8 + 1;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const inqSubLines = safeSplitText(
    doc,
    `Auteur : ${draft.participantName || 'Participant'} · Date : ${new Date().toLocaleDateString('fr-FR')}`,
    182
  );
  doc.text(inqSubLines, 14, y);
  y += inqSubLines.length * 4.4 + 3;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    tableWidth: 182,
    headStyles: { fillColor: [3, 105, 161], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.8, textColor: [15, 23, 42] },
    styles: { overflow: 'linebreak', cellPadding: 2.5 },
    columnStyles: { 0: { cellWidth: 58, fontStyle: 'bold' }, 1: { cellWidth: 124 } },
    margin: { left: 14, right: 14, top: 18, bottom: 20 },
    head: [['Domaine d’enquête (A à E)', 'Synthèse documentaire sourcée']],
    body: [
      ['Domaine A · Entrée & séjour', draft.domainAEntryStay || 'À compléter'],
      ['Domaine B · Travail & contrat', draft.domainBWorkContract || 'À compléter'],
      ['Domaine C · Vie & logement', draft.domainCDailyLifeHousing || 'À compléter'],
      ['Domaine D · Risques & transit', draft.domainDLegalSecurityRisks || 'À compléter'],
      ['Domaine E · Protection & recours', draft.domainEProtectionRecourse || 'À compléter'],
      ['Sources officielles consultées', draft.sourcesConsulted || 'Portails consulaires / UE / OIM / OIT'],
      ['Conclusion de vigilance', draft.conclusionSummary || 'À compléter'],
    ],
  });

  let finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (finalY > 266) {
    doc.addPage();
    finalY = 20;
  }
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  const disclaimer = safeSplitText(
    doc,
    'Avertissement important : Cette enquête est un outil citoyen d’information et de prévention. Elle ne remplace pas un conseil juridique officiel ni les décisions des services consulaires ou gouvernementaux compétents.',
    182
  );
  doc.text(disclaimer, 14, finalY);

  addPageNumbers(doc, 'MIGRATION VIGILANCE — Module 18 · Enquête documentaire citoyenne');
  doc.save(`Enquete_Pays_${(draft.targetCountry || 'Destination').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

function normalizeCertificateLatin1(value: string): string {
  return String(value || '')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u0153/g, 'oe')
    .replace(/\u0152/g, 'OE');
}

export function exportTrainingCertificatePdf(
  learner: Pick<LearnerEnrollment, 'fullName' | 'country' | 'hostCountry' | 'email' | 'completedModules'>,
  completionDate?: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = 297;
  const h = 210;

  // Classic warm ivory parchment background
  doc.setFillColor(251, 248, 240);
  doc.rect(0, 0, w, h, 'F');

  // Crisp inner white diploma mat
  doc.setFillColor(255, 254, 250);
  doc.rect(14, 14, w - 28, h - 28, 'F');

  // Architectural triple-rule classic frame: Outer Deep Navy + Burnished Gold + Inner Fine Navy
  doc.setDrawColor(12, 74, 110);
  doc.setLineWidth(2.1);
  doc.rect(8.5, 8.5, w - 17, h - 17);

  doc.setDrawColor(186, 142, 46);
  doc.setLineWidth(0.75);
  doc.rect(11.8, 11.8, w - 23.6, h - 23.6);

  doc.setDrawColor(12, 74, 110);
  doc.setLineWidth(0.45);
  doc.rect(14.5, 14.5, w - 29, h - 29);

  // Classic corner ornaments (navy-and-gold architectural brackets)
  const corners: Array<[number, number, number, number]> = [
    [14.5, 14.5, 1, 1],
    [w - 14.5, 14.5, -1, 1],
    [14.5, h - 14.5, 1, -1],
    [w - 14.5, h - 14.5, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    doc.setFillColor(186, 142, 46);
    doc.rect(sx > 0 ? cx : cx - 3.6, sy > 0 ? cy : cy - 3.6, 3.6, 3.6, 'F');
    doc.setDrawColor(12, 74, 110);
    doc.setLineWidth(0.6);
    doc.line(cx, cy + sy * 9, cx + sx * 9, cy + sy * 9);
    doc.line(cx + sx * 9, cy, cx + sx * 9, cy + sy * 9);
  }

  // Top Institutional Crest & Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(154, 111, 22);
  doc.text('OBSERVATOIRE ET PROGRAMME COMMUNAUTAIRE DE FORMATION', w / 2, 26, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(12, 74, 110);
  doc.text('MIGRATION VIGILANCE', w / 2, 34, { align: 'center' });

  // Classic gold & diamond divider rule under institutional title
  doc.setDrawColor(186, 142, 46);
  doc.setLineWidth(0.5);
  doc.line(w / 2 - 58, 38.5, w / 2 - 4, 38.5);
  doc.line(w / 2 + 4, 38.5, w / 2 + 58, 38.5);
  doc.setFillColor(12, 74, 110);
  doc.circle(w / 2, 38.5, 1.3, 'F');

  // Main Diploma Title
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(12, 74, 110);
  doc.text('CERTIFICAT DE FORMATION', w / 2, 54, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(154, 111, 22);
  doc.text(
    'ATTESTATION OFFICIELLE DE REUSSITE ET DE VIGILANCE MIGRATOIRE',
    w / 2,
    61.5,
    { align: 'center' }
  );

  // Presentation salutation
  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text(normalizeCertificateLatin1('Le présent certificat est décerné avec distinction à'), w / 2, 74, {
    align: 'center',
  });

  // Recipient Name (classic large Times bolditalic + gold underline)
  const displayName = normalizeCertificateLatin1((learner.fullName || 'Participant(e)').trim());
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(29);
  doc.setTextColor(12, 74, 110);
  doc.text(displayName, w / 2, 90, { align: 'center' });

  doc.setDrawColor(186, 142, 46);
  doc.setLineWidth(0.75);
  doc.line(w / 2 - 72, 93.5, w / 2 + 72, 93.5);

  // Origin & contact line
  const originLine = normalizeCertificateLatin1(
    [
      learner.country ? `Pays : ${learner.country}` : '',
      learner.hostCountry ? `Résidence actuelle : ${learner.hostCountry}` : '',
      learner.email || '',
    ]
      .filter(Boolean)
      .join('   |   ')
  );
  if (originLine) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(originLine, w / 2, 101.5, { align: 'center' });
  }

  // Official Citation Text
  const completedCount = learner.completedModules?.length || 18;
  const citationText = normalizeCertificateLatin1(
    `Pour avoir suivi et validé avec succès l'intégralité du parcours de formation « Migration Vigilance » (${completedCount} / 18 modules répartis sur 5 séquences pédagogiques), dédié à la prévention de l'exploitation moderne, de la traite des personnes, des risques de la migration irrégulière et à la maîtrise des outils citoyens de vérification.`
  );
  doc.setFont('times', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  const bodyLines = doc.splitTextToSize(citationText, 214) as string[];
  doc.text(bodyLines, w / 2, 114, { align: 'center', lineHeightFactor: 1.42 });

  // Center Engraved Rosette Seal + Badge Title
  const sealX = w / 2;
  const sealY = 160;
  doc.setFillColor(186, 142, 46);
  doc.circle(sealX, sealY, 15.5, 'F');
  doc.setFillColor(251, 248, 240);
  doc.circle(sealX, sealY, 13.3, 'F');
  doc.setFillColor(12, 74, 110);
  doc.circle(sealX, sealY, 11.8, 'F');
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(0.45);
  doc.circle(sealX, sealY, 10.3, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(250, 204, 21);
  doc.text('BADGE OFFICIEL', sealX, sealY - 3.2, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(255, 255, 255);
  doc.text('SENTINELLE', sealX, sealY + 1.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(224, 242, 254);
  doc.text('18 / 18 MODULES', sealX, sealY + 5.8, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(12, 74, 110);
  doc.text('Badge : Sentinelle de la Vigilance Migratoire', sealX, 182.5, { align: 'center' });

  // Left Block: Date & Unique Certificate Number
  const dateStr = normalizeCertificateLatin1(
    completionDate || new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
  );
  const serialSeed = `${displayName}|${learner.email || ''}|${dateStr}`
    .split('')
    .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 999999, 104729);
  const serialCode = `MV-${new Date().getFullYear()}-${String(serialSeed).padStart(6, '0')}`;

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Délivré le ${dateStr}`, 64, 169, { align: 'center' });
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.4);
  doc.line(30, 173, 98, 173);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`N° d'enregistrement : ${serialCode}`, 64, 178.5, { align: 'center' });

  // Right Block: Coordination Signature
  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(12, 74, 110);
  doc.text('Aka & Migration Consulting', w - 64, 169, { align: 'center' });
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.4);
  doc.line(w - 98, 173, w - 30, 173);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Direction Pédagogique · Migration Vigilance', w - 64, 178.5, { align: 'center' });

  // Bottom fine institutional attribution inside frame
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Document officiel de fin de formation · Programme citoyen de prévention et de vigilance migratoire',
    w / 2,
    191,
    { align: 'center' }
  );

  doc.save(`Certificat_Migration_Vigilance_${displayName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}
