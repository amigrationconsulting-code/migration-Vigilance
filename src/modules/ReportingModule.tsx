import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { BarChart3, BookOpen, FileDown, FileSpreadsheet, FileText, Filter, Search } from 'lucide-react';
import { DOSSIER_CATEGORIES, DOSSIER_CATEGORY_MAP, PREDEFINED_INDICATORS } from '../data/indicatorsCatalog';
import { DossierCategoryId, DossierRecord, UserProfile } from '../types/domain';
import { exportConsolidatedOrBookPdf, exportIndividualDossierPdf } from '../services/pdfService';
import { exportConsolidatedReportWord, exportIndividualDossierWord } from '../services/wordExportService';
import { writeAuditLog } from '../services/firestoreService';

interface ReportingModuleProps {
  dossiers: DossierRecord[];
  currentUser: UserProfile;
  globalSearch?: string;
}

const MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export const ReportingModule: React.FC<ReportingModuleProps> = ({
  dossiers,
  currentUser,
  globalSearch = '',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'' | DossierCategoryId>('');
  const [indicatorFilter, setIndicatorFilter] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [statusScope, setStatusScope] = useState<'analyse_valide' | 'all'>('analyse_valide');

  const [selectedDossierId, setSelectedDossierId] = useState('');
  const [reportTitle, setReportTitle] = useState('Rapport institutionnel de vigilance et fact-checking');
  const [executiveIntro, setExecutiveIntro] = useState(
    'Ce rapport présente les analyses consolidées produites par MIGRATION VIGILANCE à partir des dossiers validés. Chaque catégorie (A, B, C, D) est comptabilisée séparément sans double comptage.'
  );
  const [methodology, setMethodology] = useState(
    'Les dossiers sont analysés selon 14 typologies de sources multicanales (documents paginés/OCR, sites web TLS/RDAP, emails DNS MX/SPF/DKIM/DMARC, réseaux sociaux, QR codes) avec comparaison Gemini + ChatGPT (lorsqu’il est connecté) et validation humaine.'
  );
  const [trendsNote, setTrendsNote] = useState(
    'Les statistiques permettent de suivre mensuellement et annuellement les tentatives d’exploitation moderne, les filières de migration irrégulière et les dossiers impliquant des victimes potentielles.'
  );
  const [recommendations, setRecommendations] = useState(
    '1. Poursuivre la vérification documentaire systématique avant tout engagement contractuel ou financier.\n2. Maintenir la séparation analytique stricte entre les 4 catégories.\n3. Diffuser les synthèses validées aux partenaires et autorités compétentes.'
  );
  const [conclusion, setConclusion] = useState(
    'Les résultats consolidés reposent exclusivement sur les faits corroborés et les validations humaines enregistrées dans le Centre d’analyse.'
  );

  const years = useMemo(
    () => Array.from(new Set(dossiers.map((d) => d.year).filter(Boolean))).sort((a, b) => b - a),
    [dossiers]
  );

  const allIndicatorLabels = useMemo(() => {
    const set = new Set<string>(PREDEFINED_INDICATORS.map((i) => i.label));
    dossiers.forEach((d) => (d.indicatorLabels || []).forEach((lbl) => set.add(lbl)));
    return Array.from(set).sort();
  }, [dossiers]);

  const filteredDossiers = useMemo(() => {
    const q = `${globalSearch} ${searchQuery}`.trim().toLowerCase();
    return dossiers.filter((d) => {
      if (statusScope === 'analyse_valide' && d.statut !== 'analyse_valide') return false;
      if (categoryFilter && d.category !== categoryFilter) return false;
      if (yearFilter && String(d.year) !== yearFilter) return false;
      if (monthFilter && String(d.month) !== monthFilter) return false;
      if (indicatorFilter && !(d.indicatorLabels || []).includes(indicatorFilter)) return false;
      if (q) {
        const hay = `${d.dossierNumber} ${d.title} ${d.originCountry} ${d.destinationCountry} ${d.organizationName || ''} ${(d.indicatorLabels || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dossiers, globalSearch, searchQuery, categoryFilter, yearFilter, monthFilter, indicatorFilter, statusScope]);

  // Separate category statistics (no double counting)
  const categoryBreakdown = useMemo(() => {
    return DOSSIER_CATEGORIES.map((cat) => {
      const subset = filteredDossiers.filter((d) => d.category === cat.id);
      const indCount = subset.reduce((s, d) => s + (d.indicatorIds?.length || 0), 0);
      const avgConf = subset.length
        ? Math.round(subset.reduce((s, d) => s + (d.conformityIndex || 0), 0) / subset.length)
        : 0;
      const avgRisk = subset.length
        ? Math.round(subset.reduce((s, d) => s + (d.riskIndex || 0), 0) / subset.length)
        : 0;
      return {
        ...cat,
        dossiersCount: subset.length,
        indicatorsCount: indCount,
        avgConf,
        avgRisk,
      };
    });
  }, [filteredDossiers]);

  // Monthly & Annual analysis by indicator categories
  const indicatorAnalysisRows = useMemo(() => {
    const map = new Map<
      string,
      {
        categoryCode: string;
        categoryLabel: string;
        indicatorLabel: string;
        dossierCount: number;
        monthlyCounts: Record<number, number>;
      }
    >();

    filteredDossiers.forEach((d) => {
      const cat = DOSSIER_CATEGORY_MAP[d.category];
      const labels = Array.from(new Set(d.indicatorLabels || []));
      labels.forEach((lbl) => {
        const key = `${d.category}|${lbl}`;
        const cur = map.get(key) || {
          categoryCode: cat.code,
          categoryLabel: cat.shortLabel,
          indicatorLabel: lbl,
          dossierCount: 0,
          monthlyCounts: {},
        };
        cur.dossierCount += 1;
        cur.monthlyCounts[d.month] = (cur.monthlyCounts[d.month] || 0) + 1;
        map.set(key, cur);
      });
    });

    return Array.from(map.values()).sort((a, b) => b.dossierCount - a.dossierCount);
  }, [filteredDossiers]);

  const activePeriodLabel = useMemo(() => {
    const y = yearFilter || String(new Date().getFullYear());
    if (monthFilter) {
      return `${MONTH_NAMES[Number(monthFilter) - 1] || monthFilter} ${y}`;
    }
    return yearFilter ? `Année ${yearFilter}` : `Toutes périodes (${y})`;
  }, [yearFilter, monthFilter]);

  const handleConsolidatedExport = async (format: 'docx' | 'pdf' | 'xlsx' | 'csv', isAnnualBook = false) => {
    const dataset = filteredDossiers;
    const yearStr = yearFilter || String(new Date().getFullYear());
    const params = {
      reportTitle: isAnnualBook ? `Livre annuel ${yearStr}` : reportTitle,
      periodLabel: isAnnualBook ? `Année ${yearStr}` : activePeriodLabel,
      isAnnualBook,
      yearLabel: yearStr,
      validatedDossiers: dataset,
      executiveIntro,
      methodology,
      trendsNote,
      recommendations,
      conclusion,
    };

    if (format === 'docx') {
      await exportConsolidatedReportWord(params);
    } else if (format === 'pdf') {
      exportConsolidatedOrBookPdf(params);
    } else if (format === 'xlsx') {
      const wb = XLSX.utils.book_new();
      const catSheet = XLSX.utils.json_to_sheet(
        categoryBreakdown.map((c) => ({
          Catégorie: c.label,
          Dossiers_Uniques: c.dossiersCount,
          Indicateurs_Associés: c.indicatorsCount,
          Conformité_Moyenne: c.avgConf,
          Risque_Moyen: c.avgRisk,
        }))
      );
      const indSheet = XLSX.utils.json_to_sheet(
        indicatorAnalysisRows.map((r) => ({
          Catégorie: `${r.categoryCode} — ${r.categoryLabel}`,
          Indicateur: r.indicatorLabel,
          Dossiers_Concernés: r.dossierCount,
        }))
      );
      const dosSheet = XLSX.utils.json_to_sheet(
        dataset.map((d) => ({
          Numéro: d.dossierNumber,
          Titre: d.title,
          Catégorie: DOSSIER_CATEGORY_MAP[d.category]?.label,
          Statut: d.statut === 'analyse_valide' ? 'VERT : ANALYSE ET VALIDÉ' : 'ROUGE : ANALYSE EN COURS',
          Origine: d.originCountry,
          Destination: d.destinationCountry,
          Date: d.dossierDate,
          Conformité: d.conformityIndex ?? '',
          Risque: d.riskIndex ?? '',
          Conclusion: d.agentModifiedConclusion || d.officialConclusion || '',
        }))
      );
      XLSX.utils.book_append_sheet(wb, catSheet, 'Catégories_A_B_C_D');
      XLSX.utils.book_append_sheet(wb, indSheet, 'Indicateurs');
      XLSX.utils.book_append_sheet(wb, dosSheet, 'Dossiers');
      XLSX.writeFile(wb, `Statistiques_Migration_Vigilance_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } else {
      const lines = [
        ['Catégorie', 'Dossiers uniques', 'Indicateurs associés', 'Conformité moyenne', 'Risque moyen'].join(';'),
        ...categoryBreakdown.map((c) =>
          [`"${c.label}"`, c.dossiersCount, c.indicatorsCount, c.avgConf, c.avgRisk].join(';')
        ),
        '',
        ['Catégorie', 'Indicateur', 'Dossiers concernés'].join(';'),
        ...indicatorAnalysisRows.map((r) =>
          [`"${r.categoryCode} - ${r.categoryLabel}"`, `"${r.indicatorLabel.replace(/"/g, '""')}"`, r.dossierCount].join(';')
        ),
      ];
      const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Statistiques_Migration_Vigilance_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }

    await writeAuditLog({
      actionType: isAnnualBook ? `EXPORT_LIVRE_ANNUEL_${format.toUpperCase()}` : `EXPORT_RAPPORT_${format.toUpperCase()}`,
      targetCollection: 'dossiers',
      targetId: yearStr,
      targetLabel: isAnnualBook ? `Livre annuel ${yearStr}` : reportTitle,
      newValue: `${dataset.length} dossier(s) inclus`,
      userRole: currentUser.role,
      userName: currentUser.displayName,
    });
  };

  const selectedDossier = dossiers.find((d) => d.id === selectedDossierId) || filteredDossiers[0] || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-sky-700" />
          <span>Rapports et statistiques</span>
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Analyse mensuelle et annuelle par catégories d’indicateurs, rapports individuels par dossier, rapports consolidés et Livre annuel (Word .docx, PDF, Excel, CSV).
        </p>
      </div>

      {/* Search & Multi-Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
          <Filter className="w-3.5 h-3.5" />
          <span>Recherche et filtres statistiques</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher dossier, indicateur..."
              className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as '' | DossierCategoryId)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="">Toutes catégories (séparées)</option>
            {DOSSIER_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={indicatorFilter}
            onChange={(e) => setIndicatorFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="">Tous indicateurs</option>
            {allIndicatorLabels.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl.slice(0, 60)}
              </option>
            ))}
          </select>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="">Toutes années</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="">Tous mois</option>
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={String(idx + 1)}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as 'analyse_valide' | 'all')}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="analyse_valide">Dossiers validés (VERT)</option>
            <option value="all">Tous dossiers (validés + en cours)</option>
          </select>
        </div>
      </div>

      {/* Category Table (Strictly separated A/B/C/D) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          Synthèse statistique séparée par catégorie (dossiers uniques vs indicateurs) — {activePeriodLabel}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-2.5 px-4">Catégorie</th>
                <th className="py-2.5 px-4 text-right">Dossiers uniques</th>
                <th className="py-2.5 px-4 text-right">Indicateurs associés</th>
                <th className="py-2.5 px-4 text-right">Conformité moy.</th>
                <th className="py-2.5 px-4 text-right">Risque moy.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {categoryBreakdown.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 px-4 font-medium">{c.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{c.dossiersCount}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                    {c.indicatorsCount}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.avgConf} / 100</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.avgRisk} / 100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Indicator Categories Monthly & Annual Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          Analyse mensuelle et annuelle par indicateur (nombre de dossiers rattachés par catégorie)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-2.5 px-4">Catégorie</th>
                <th className="py-2.5 px-4">Indicateur</th>
                <th className="py-2.5 px-4 text-right">Total dossiers</th>
                <th className="py-2.5 px-4">Ventilation mensuelle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {indicatorAnalysisRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    Aucun indicateur enregistré pour les filtres sélectionnés.
                  </td>
                </tr>
              ) : (
                indicatorAnalysisRows.map((row) => (
                  <tr key={`${row.categoryCode}-${row.indicatorLabel}`}>
                    <td className="py-2.5 px-4 font-mono font-semibold whitespace-nowrap">
                      [{row.categoryCode}] {row.categoryLabel}
                    </td>
                    <td className="py-2.5 px-4">{row.indicatorLabel}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                      {row.dossierCount}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                      {Object.entries(row.monthlyCounts)
                        .sort((a, b) => Number(a[0]) - Number(b[0]))
                        .map(([m, cnt]) => `${MONTH_NAMES[Number(m) - 1]?.slice(0, 3) || m}: ${cnt}`)
                        .join(' · ')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mode 1: Individual Dossier Export */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          1. Rapport individuel complet par dossier (12 sections · Word & PDF)
        </h2>
        <div className="flex flex-col md:flex-row gap-3">
          <select
            value={selectedDossier?.id || ''}
            onChange={(e) => setSelectedDossierId(e.target.value)}
            className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            {dossiers.length === 0 ? (
              <option value="">Aucun dossier disponible</option>
            ) : (
              dossiers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.dossierNumber} — {d.title} ({d.statut === 'analyse_valide' ? 'VERT' : 'ROUGE'})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            disabled={!selectedDossier}
            onClick={() => selectedDossier && exportIndividualDossierWord(selectedDossier)}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Télécharger Word (.docx)</span>
          </button>
          <button
            type="button"
            disabled={!selectedDossier}
            onClick={() => selectedDossier && exportIndividualDossierPdf(selectedDossier)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Télécharger PDF (.pdf)</span>
          </button>
        </div>
      </div>

      {/* Mode 2 & 3: Consolidated Report & Annual Book */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-700" />
            <span>2. Rapports consolidés (Mensuel / Annuel) & Livre annuel de l’Observatoire</span>
          </h2>
          <span className="font-mono text-[11px] text-slate-500">
            {filteredDossiers.length} dossier(s) inclus selon les filtres
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block font-medium mb-1">Titre de couverture</label>
            <input
              type="text"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Introduction générale</label>
            <textarea
              rows={3}
              value={executiveIntro}
              onChange={(e) => setExecutiveIntro(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Méthodologie et séparation A/B/C/D</label>
            <textarea
              rows={3}
              value={methodology}
              onChange={(e) => setMethodology(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Tendances observées</label>
            <textarea
              rows={3}
              value={trendsNote}
              onChange={(e) => setTrendsNote(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Recommandations & Conclusion</label>
            <textarea
              rows={3}
              value={`${recommendations}\n\n${conclusion}`}
              onChange={(e) => setRecommendations(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleConsolidatedExport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleConsolidatedExport('xlsx')}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => handleConsolidatedExport('docx', false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Rapport consolidé Word</span>
            </button>
            <button
              type="button"
              onClick={() => handleConsolidatedExport('pdf', false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Rapport consolidé PDF</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleConsolidatedExport('docx', true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-700 text-white rounded-lg font-medium hover:bg-sky-800"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Livre annuel Word (.docx)</span>
            </button>
            <button
              type="button"
              onClick={() => handleConsolidatedExport('pdf', true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-sky-800 text-white rounded-lg font-medium hover:bg-slate-800"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Livre annuel PDF (.pdf)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
