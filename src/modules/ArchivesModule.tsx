import React, { useMemo, useState } from 'react';
import { Archive, ChevronDown, ChevronUp, ExternalLink, FileDown, History, Search } from 'lucide-react';
import { DOSSIER_CATEGORIES, DOSSIER_CATEGORY_MAP } from '../data/indicatorsCatalog';
import {
  ArchiveRecord,
  DocumentRecord,
  DossierCategoryId,
  DossierRecord,
  MigrationReport,
  MultichannelAnalysisOutput,
  VerificationCase,
} from '../types/domain';
import { exportIndividualDossierWord } from '../services/wordExportService';
import { exportIndividualDossierPdf } from '../services/pdfService';
import { MultichannelAnalysisPanel } from '../components/MultichannelAnalysisPanel';

interface ArchivesModuleProps {
  archives: ArchiveRecord[];
  dossiers: DossierRecord[];
  legacyDocuments: DocumentRecord[];
  legacyReports: MigrationReport[];
  legacyCases: VerificationCase[];
  globalSearch: string;
  onOpenDossier: (dossierId: string) => void;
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

export const ArchivesModule: React.FC<ArchivesModuleProps> = ({
  archives,
  dossiers,
  legacyDocuments,
  legacyReports,
  legacyCases,
  globalSearch,
  onOpenDossier,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'' | DossierCategoryId>('');
  const [previewArchive, setPreviewArchive] = useState<ArchiveRecord | null>(null);
  const [showLegacy, setShowLegacy] = useState(false);

  const years = useMemo(
    () => Array.from(new Set(archives.map((a) => a.year).filter(Boolean))).sort((a, b) => b - a),
    [archives]
  );

  const filtered = useMemo(() => {
    const q = `${globalSearch} ${searchQuery}`.trim().toLowerCase();
    return archives.filter((a) => {
      if (yearFilter && String(a.year) !== yearFilter) return false;
      if (monthFilter && String(a.month) !== monthFilter) return false;
      if (categoryFilter && a.category !== categoryFilter) return false;
      if (q) {
        const hay = `${a.dossierNumber} ${a.title} ${a.country} ${a.destinationCountry} ${a.officialConclusion} ${(a.indicatorLabels || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [archives, globalSearch, searchQuery, yearFilter, monthFilter, categoryFilter]);

  const reconstructDossierFromArchive = (arc: ArchiveRecord): DossierRecord => {
    const liveMatch = dossiers.find((d) => d.id === arc.dossierId);
    if (liveMatch) return liveMatch;
    let parsedSnap: {
      ageGroup?: string;
      recommendations?: string;
      agentNotes?: string;
      analysisJson?: string;
    } = {};
    try {
      parsedSnap = JSON.parse(arc.snapshotJson);
    } catch {
      // ignore
    }
    return {
      id: arc.dossierId,
      dossierNumber: arc.dossierNumber,
      title: arc.title,
      category: arc.category,
      indicatorIds: arc.indicatorIds || [],
      indicatorLabels: arc.indicatorLabels || [],
      contentTypes: ['document_fichier'],
      statut: 'analyse_valide',
      originCountry: arc.country,
      destinationCountry: arc.destinationCountry,
      ageGroup: parsedSnap.ageGroup || 'Non précisé',
      dossierDate: arc.dossierDate,
      year: arc.year,
      month: arc.month,
      conformityIndex: arc.conformityIndex,
      riskIndex: arc.riskIndex,
      officialConclusion: arc.officialConclusion,
      agentModifiedConclusion: arc.officialConclusion,
      agentModifiedDecision: arc.proposedDecision,
      agentModifiedRecommendations: parsedSnap.recommendations,
      agentNotes: parsedSnap.agentNotes,
      validatedById: arc.validatedById,
      validatedByName: arc.validatedByName,
      validatedAt: arc.validatedAt,
      analysisJson: parsedSnap.analysisJson,
      createdBy: arc.createdBy,
    };
  };

  const previewAnalysis = useMemo<MultichannelAnalysisOutput | null>(() => {
    if (!previewArchive) return null;
    try {
      const snap = JSON.parse(previewArchive.snapshotJson) as { analysisJson?: string };
      if (!snap.analysisJson) return null;
      return JSON.parse(snap.analysisJson) as MultichannelAnalysisOutput;
    } catch {
      return null;
    }
  }, [previewArchive]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Archive className="w-6 h-6 text-emerald-700" />
            <span>Archives institutionnelles</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Classement permanent par année, mois et catégorie des dossiers validés (VERT : ANALYSE ET VALIDÉ) avec conservation des pièces originales et rapports.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowLegacy((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <History className="w-3.5 h-3.5" />
          <span>Archives historiques antérieures ({legacyDocuments.length + legacyReports.length + legacyCases.length})</span>
          {showLegacy ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Filters by Year / Month / Category */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher n°, titre, pays..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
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
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as '' | DossierCategoryId)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes catégories (A, B, C, D)</option>
          {DOSSIER_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Archived Snapshot Preview */}
      {previewArchive && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                ARCHIVE PERMANENTE · {previewArchive.dossierNumber}
              </span>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                {previewArchive.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setPreviewArchive(null)}
              className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Fermer l’aperçu
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <p className="text-slate-500">Validateur & Date</p>
              <p className="font-semibold mt-0.5">{previewArchive.validatedByName}</p>
              <p className="font-mono text-[11px] text-slate-500">{previewArchive.validatedAt.slice(0, 10)}</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <p className="text-slate-500">Conclusion officielle</p>
              <p className="font-semibold mt-0.5">{previewArchive.officialConclusion}</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <p className="text-slate-500">Pièces originales archivées</p>
              {previewArchive.originalDownloadUrls.length > 0 ? (
                <div className="mt-1 space-y-1">
                  {previewArchive.originalDownloadUrls.map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-sky-700 hover:underline truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{previewArchive.originalFileNames[idx] || `Fichier ${idx + 1}`}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-slate-500">Aucun fichier binaire joint</p>
              )}
            </div>
          </div>

          {previewAnalysis && <MultichannelAnalysisPanel analysis={previewAnalysis} />}
        </div>
      )}

      {/* Main Archives Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">N° Dossier & Titre</th>
                <th className="py-3 px-4">Année / Mois / Catégorie</th>
                <th className="py-3 px-4">Pays & Indices</th>
                <th className="py-3 px-4">Validé par</th>
                <th className="py-3 px-4 text-right">Exports & Pièces</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Aucun dossier archivé pour ces critères. Validez un dossier dans le Centre d’analyse pour l’archiver automatiquement ici.
                  </td>
                </tr>
              ) : (
                filtered.map((arc) => {
                  const cat = DOSSIER_CATEGORY_MAP[arc.category];
                  const dossierObj = reconstructDossierFromArchive(arc);
                  return (
                    <tr key={arc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                          {arc.dossierNumber}
                        </span>
                        <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{arc.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{arc.officialConclusion}</p>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="font-mono font-medium">
                          {arc.year} · {MONTH_NAMES[arc.month - 1] || arc.month}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{cat?.shortLabel || arc.category}</p>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p>
                          {arc.country} → {arc.destinationCountry}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Conf. {arc.conformityIndex}/100 · Risque {arc.riskIndex}/100
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="font-medium">{arc.validatedByName}</p>
                        <p className="font-mono text-[11px] text-slate-500">{arc.validatedAt.slice(0, 10)}</p>
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewArchive(arc)}
                            className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                          >
                            Consulter
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDossier(arc.dossierId)}
                            className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Ouvrir dossier
                          </button>
                          <button
                            type="button"
                            onClick={() => exportIndividualDossierWord(dossierObj)}
                            className="inline-flex items-center gap-1 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>Word</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportIndividualDossierPdf(dossierObj)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-slate-900 dark:bg-sky-700 text-white rounded"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Preserved Historical Records Read-Only Archive */}
      {showLegacy && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Données historiques antérieures à la refonte (conservées intégralement sans suppression)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2 max-h-72 overflow-y-auto">
              <p className="font-semibold">Documents archivés ({legacyDocuments.length})</p>
              {legacyDocuments.map((d) => (
                <div key={d.id} className="border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <p className="font-medium truncate">{d.title}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{d.fileFormat}</span>
                    {d.downloadUrl && (
                      <a href={d.downloadUrl} target="_blank" rel="noopener noreferrer" className="text-sky-700 hover:underline">
                        Télécharger
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2 max-h-72 overflow-y-auto">
              <p className="font-semibold">Signalements historiques ({legacyReports.length})</p>
              {legacyReports.map((r) => (
                <div key={r.id} className="border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <p className="font-mono text-[11px] text-slate-500">{r.referenceNumber}</p>
                  <p className="font-medium truncate">{r.riskType} · {r.country}</p>
                </div>
              ))}
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2 max-h-72 overflow-y-auto">
              <p className="font-semibold">Dossiers Fact-Checking antérieurs ({legacyCases.length})</p>
              {legacyCases.map((c) => (
                <div key={c.id} className="border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <p className="font-mono text-[11px] text-slate-500">{c.caseNumber}</p>
                  <p className="font-medium truncate">{c.organizationName} ({c.classification})</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
