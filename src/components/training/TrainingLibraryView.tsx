import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileDown,
  Film,
  Headphones,
  Loader2,
  Search,
} from 'lucide-react';
import { TRAINING_ILLUSTRATIONS, TRAINING_RESOURCE_CATEGORIES } from '../../data/trainingCatalog';
import {
  getCachedSyncModuleAudioUrl,
  getIvorianVoiceForModule,
  getModuleAudioDownloadUrl,
} from '../../lib/ivorianVoiceStore';
import {
  TrainingDefinitionItem,
  TrainingModuleRecord,
  TrainingResourceCategory,
  TrainingResourceRecord,
  TrainingSectionBlock,
} from '../../types/domain';
import {
  exportGeneralTrainingGuidePdf,
  exportTrainingResourcePdf,
} from '../../services/pdfService';
import {
  exportGeneralTrainingGuideWord,
  exportTrainingResourceWord,
} from '../../services/wordExportService';
import { buildNarrationSegments, downloadModuleMp4Video } from '../../utils/moduleVideoExport';

interface TrainingLibraryViewProps {
  resources: TrainingResourceRecord[];
  modules: TrainingModuleRecord[];
  isAdmin?: boolean;
}

export const TrainingLibraryView: React.FC<TrainingLibraryViewProps> = ({
  resources,
  modules,
  isAdmin = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'' | TrainingResourceCategory>('');
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [audioMsg, setAudioMsg] = useState<string | null>(null);
  const [videoBusyMod, setVideoBusyMod] = useState<number | null>(null);
  const [pdfBusyKey, setPdfBusyKey] = useState<string | null>(null);

  const orderedModules = useMemo(
    () => [...modules].sort((a, b) => a.moduleNumber - b.moduleNumber),
    [modules]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((r) => {
      if (selectedCategory && r.category !== selectedCategory) return false;
      if (selectedDay && String(r.dayNumber) !== selectedDay) return false;
      if (q) {
        const hay = `${r.title} ${r.summary} ${r.contentBody || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resources, searchQuery, selectedCategory, selectedDay]);

  const handleDownloadGuidePdf = async () => {
    if (pdfBusyKey) return;
    setPdfBusyKey('general');
    try {
      await exportGeneralTrainingGuidePdf(orderedModules, resources);
    } finally {
      setPdfBusyKey(null);
    }
  };

  const handleDownloadResourcePdf = async (res: TrainingResourceRecord) => {
    if (pdfBusyKey) return;
    setPdfBusyKey(res.id);
    try {
      await exportTrainingResourcePdf(res);
    } finally {
      setPdfBusyKey(null);
    }
  };

  const handleDownloadModuleVideo = async (mod: TrainingModuleRecord) => {
    if (videoBusyMod !== null) return;
    setVideoBusyMod(mod.moduleNumber);
    setAudioMsg(`Préparation de la vidéo MP4 du Module ${mod.moduleNumber}...`);

    try {
      const modVoice = getIvorianVoiceForModule(mod.moduleNumber);
      const primaryImg = TRAINING_ILLUSTRATIONS[mod.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community;
      let defs: TrainingDefinitionItem[] = [];
      let secs: TrainingSectionBlock[] = [];
      try {
        defs = JSON.parse(mod.definitionsJson) as TrainingDefinitionItem[];
      } catch {
        defs = [];
      }
      try {
        secs = JSON.parse(mod.detailedContentJson) as TrainingSectionBlock[];
      } catch {
        secs = [];
      }
      const spokenText =
        mod.audioScript ||
        `Module ${mod.moduleNumber} : ${mod.title}. ${mod.introduction} Points essentiels : ${mod.keyTakeaways.join('. ')}.`;
      const segs = buildNarrationSegments(spokenText, primaryImg, defs, secs);

      await downloadModuleMp4Video(mod, segs, modVoice, (label) => {
        setAudioMsg(`Module ${mod.moduleNumber} · ${label}`);
      });
      setAudioMsg(`Vidéo MP4 du Module ${mod.moduleNumber} téléchargée avec succès.`);
    } catch (err) {
      setAudioMsg(
        err instanceof Error
          ? err.message
          : `Impossible de générer la vidéo MP4 du Module ${mod.moduleNumber}.`
      );
    } finally {
      setVideoBusyMod(null);
    }
  };

  return (
    <div className="space-y-8 font-opensans w-full min-w-0 overflow-x-hidden">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-5 min-w-0">
        <p className="text-xs font-poppins font-bold uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
          Espace documentaire & audio · Bibliothèque pédagogique
        </p>
        <h1 className="font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white flex items-center gap-2.5">
          <BookOpen className="w-6 h-6 text-[#0369A1] dark:text-[#FACC15] shrink-0" />
          <span>Fiches pratiques, audios MP3 & vidéos MP4</span>
        </h1>
        <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl">
          {isAdmin
            ? `Téléchargez le Guide général complet (${orderedModules.length} modules avec sources et illustrations) en PDF ou Word, ainsi que les audios MP3 (voix pure sans son pop-up) et vidéos MP4 de chaque module.`
            : 'Téléchargez les fiches pratiques, les audios MP3 (voix pure sans son pop-up) et les vidéos MP4 de chaque module.'}
        </p>
      </div>

      {/* Featured General Training Guide Banner — Administrator Only */}
      {isAdmin && (
        <section className="rounded-2xl bg-[#0C4A6E] text-white p-5 sm:p-7 border border-[#0369A1] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-sm min-w-0">
          <div className="space-y-2 max-w-2xl min-w-0">
            <p className="font-poppins text-xs uppercase tracking-wider text-[#FACC15] font-bold">
              Document maître illustré · Administrateur uniquement
            </p>
            <h2 className="font-poppins text-xl sm:text-2xl font-bold text-white">
              Guide général de formation communautaire ({orderedModules.length} modules)
            </h2>
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              Réunit en un seul document illustré l’intégralité des objectifs, cours, définitions et données sourcées (OIM, OIT, ONUDC, HCR), cas pratiques et contacts d’orientation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={pdfBusyKey === 'general'}
              onClick={() => void handleDownloadGuidePdf()}
              className="inline-flex items-center gap-2 px-4 py-3 text-xs font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-xl hover:bg-[#EAB308] transition-colors disabled:opacity-60"
            >
              {pdfBusyKey === 'general' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>
                {pdfBusyKey === 'general'
                  ? 'Préparation PDF illustré...'
                  : 'Télécharger Guide général (PDF)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void exportGeneralTrainingGuideWord(orderedModules, resources)}
              className="inline-flex items-center gap-2 px-4 py-3 text-xs font-poppins font-semibold bg-[#0369A1] text-white border border-sky-400/40 rounded-xl hover:bg-[#0284C7] transition-colors"
            >
              <FileDown className="w-4 h-4" />
              <span>Guide général (Word)</span>
            </button>
          </div>
        </section>
      )}

      {/* Downloadable Module MP3 Audios (pure voice) + Synchronized MP4 Video */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs min-w-0">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 min-w-0">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15] flex items-center gap-1.5">
            <Headphones className="w-3.5 h-3.5 shrink-0" />
            <span>Audios MP3 & Vidéos MP4 des {orderedModules.length} modules</span>
          </p>
          <h2 className="font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white mt-0.5">
            Téléchargement hors ligne (MP3 voix seule · MP4 vidéo illustrée)
          </h2>
        </div>

        {audioMsg && (
          <div className="p-3 rounded-xl bg-sky-50 dark:bg-slate-950 border border-sky-200 dark:border-slate-700 text-xs text-[#0C4A6E] dark:text-sky-100 break-words">
            {audioMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {orderedModules.map((mod) => {
            const modVoice = getIvorianVoiceForModule(mod.moduleNumber);
            const downloadHref =
              getCachedSyncModuleAudioUrl(mod.moduleNumber, modVoice) ||
              getModuleAudioDownloadUrl(mod.moduleNumber, modVoice);
            const isVideoBusy = videoBusyMod === mod.moduleNumber;
            return (
              <div
                key={mod.id}
                className="p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-200/85 dark:bg-slate-800 flex flex-col justify-between gap-3 min-w-0 [overflow-wrap:anywhere]"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-mono font-bold text-[#0369A1] dark:text-[#FACC15]">
                    SÉQ. {mod.dayNumber} · MODULE {mod.moduleNumber}
                  </p>
                  <p className="font-poppins text-xs font-semibold text-[#0C4A6E] dark:text-white line-clamp-2 leading-snug break-words">
                    {mod.title}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <a
                    href={downloadHref}
                    download={`Migration_Vigilance_Module_${mod.moduleNumber}.mp3`}
                    onClick={() =>
                      setAudioMsg(
                        `Téléchargement de l’audio MP3 (voix seule) du Module ${mod.moduleNumber} lancé...`
                      )
                    }
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-[11px] font-poppins font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[#0C4A6E] dark:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>MP3</span>
                  </a>
                  <button
                    type="button"
                    disabled={videoBusyMod !== null}
                    onClick={() => void handleDownloadModuleVideo(mod)}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-[11px] font-poppins font-bold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#093854] transition-colors disabled:opacity-50"
                  >
                    {isVideoBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Film className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                    )}
                    <span>{isVideoBusy ? '...' : 'MP4'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un guide ou une fiche..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value as '' | TrainingResourceCategory)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          aria-label="Catégorie de ressource"
        >
          <option value="">Toutes les catégories (8 types)</option>
          {TRAINING_RESOURCE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={selectedDay}
          onChange={(e) => setSelectedDay(e.target.value)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          aria-label="Séquence"
        >
          <option value="">Toutes les séquences</option>
          <option value="0">Supports transversaux</option>
          <option value="1">Séquence 1</option>
          <option value="2">Séquence 2</option>
          <option value="3">Séquence 3</option>
          <option value="4">Séquence 4</option>
          <option value="5">Séquence 5</option>
        </select>
      </div>

      {/* Resource list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
            Aucune ressource trouvée pour ces critères.
          </div>
        ) : (
          filtered.map((res) => {
            const catLabel =
              TRAINING_RESOURCE_CATEGORIES.find((c) => c.id === res.category)?.label || res.category;
            return (
              <div
                key={res.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs min-w-0 [overflow-wrap:anywhere]"
              >
                <div className="space-y-2 min-w-0">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15] break-words">
                    {catLabel} · {res.dayNumber > 0 ? `Séquence ${res.dayNumber}` : 'Transversal'}
                  </p>
                  <h2 className="font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white leading-snug break-words">
                    {res.title}
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                    {res.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500">Format : {res.fileFormat}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {res.downloadUrl && (
                      <a
                        href={res.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Télécharger fichier</span>
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={pdfBusyKey === res.id}
                      onClick={() => void handleDownloadResourcePdf(res)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-poppins font-bold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#093854] disabled:opacity-60"
                    >
                      {pdfBusyKey === res.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5 text-[#FACC15]" />
                      )}
                      <span>Télécharger PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportTrainingResourceWord(res)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-poppins font-semibold border border-slate-300 dark:border-slate-700 text-[#0C4A6E] dark:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Word</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
