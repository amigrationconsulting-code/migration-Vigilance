import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Newspaper,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DOSSIER_CATEGORIES, DOSSIER_CATEGORY_MAP } from '../data/indicatorsCatalog';
import { ActualiteRecord, DossierCategoryId, SuspiciousContent, UserProfile } from '../types/domain';
import {
  autoDraftActualiteApi,
  createActualiteRecord,
  deleteActualiteRecord,
} from '../services/firestoreService';
import { parseUploadedDocumentFile } from '../services/documentParserService';

interface ActualitesModuleProps {
  actualites: ActualiteRecord[];
  legacyWatchContents: SuspiciousContent[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onCreateDossierFromNews: (item: ActualiteRecord) => Promise<void>;
  onCreateDossierFromLegacyWatch: (item: SuspiciousContent) => Promise<void>;
}

const TOPICS: ActualiteRecord['topic'][] = [
  'Exploitation moderne',
  'Traite des personnes',
  'Trafic de migrants',
  'Migration irrégulière',
  'Politiques migratoires',
  'Alerte documentaire',
];

export const ActualitesModule: React.FC<ActualitesModuleProps> = ({
  actualites,
  legacyWatchContents,
  currentUser,
  globalSearch,
  onRefresh,
  onCreateDossierFromNews,
  onCreateDossierFromLegacyWatch,
}) => {
  const [showForm, setShowForm] = useState(true);
  const [intakeMode, setIntakeMode] = useState<'url' | 'file' | 'text'>('url');
  const [intakeUrl, setIntakeUrl] = useState('');
  const [intakeFile, setIntakeFile] = useState<File | null>(null);
  const [intakeText, setIntakeText] = useState('');
  const [drafting, setDrafting] = useState(false);

  const [topicFilter, setTopicFilter] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [creatingDossierId, setCreatingDossierId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [publishedDate, setPublishedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [topic, setTopic] = useState<ActualiteRecord['topic']>('Exploitation moderne');
  const [country, setCountry] = useState('Afrique subsaharienne / International');
  const [suggestedCategory, setSuggestedCategory] = useState<DossierCategoryId>('exploitation_moderne_tentative');
  const [summary, setSummary] = useState('');

  const filteredNews = useMemo(() => {
    const q = `${globalSearch} ${localSearch}`.trim().toLowerCase();
    return actualites.filter((a) => {
      if (topicFilter && a.topic !== topicFilter) return false;
      if (q) {
        const hay = `${a.title} ${a.sourceName} ${a.country} ${a.topic} ${a.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [actualites, topicFilter, globalSearch, localSearch]);

  const handleAutoDraft = async () => {
    setFeedback(null);
    if (intakeMode === 'url') {
      const cleaned = intakeUrl.trim();
      if (!cleaned) {
        setFeedback({ type: 'err', text: 'Veuillez saisir le lien (URL) de la publication à rédiger.' });
        return;
      }
      setDrafting(true);
      try {
        const normalizedUrl = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
        const draft = await autoDraftActualiteApi({ mode: 'url', sourceUrl: normalizedUrl });
        setTitle(draft.title);
        setSourceName(draft.sourceName);
        setSourceUrl(draft.sourceUrl);
        setPublishedDate(draft.publishedDate);
        setTopic(draft.topic);
        setCountry(draft.country);
        setSuggestedCategory(draft.suggestedCategory);
        setSummary(draft.summary);
        setFeedback({
          type: 'ok',
          text: 'Article auto-rédigé selon la structure Migration Vigilance avec sources réelles au début et à la fin. Relisez puis cliquez sur « Publier dans le journal ».',
        });
      } catch (err) {
        setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de l’auto-rédaction depuis le lien.' });
      } finally {
        setDrafting(false);
      }
      return;
    }

    if (intakeMode === 'file') {
      if (!intakeFile) {
        setFeedback({ type: 'err', text: 'Veuillez importer un fichier (PDF, Word, Excel, texte, image...).' });
        return;
      }
      setDrafting(true);
      try {
        const parsed = await parseUploadedDocumentFile(intakeFile, true);
        const draft = await autoDraftActualiteApi({
          mode: 'file',
          fileName: parsed.fileName,
          extractedText: parsed.extractedText.slice(0, 18000),
          inlineFile: parsed.inlineFile,
        });
        setTitle(draft.title);
        setSourceName(draft.sourceName);
        setSourceUrl(draft.sourceUrl);
        setPublishedDate(draft.publishedDate);
        setTopic(draft.topic);
        setCountry(draft.country);
        setSuggestedCategory(draft.suggestedCategory);
        setSummary(draft.summary);
        setFeedback({
          type: 'ok',
          text: `Article auto-rédigé à partir du fichier « ${parsed.fileName} » avec sources réelles au début et à la fin.`,
        });
      } catch (err) {
        setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de l’auto-rédaction depuis le fichier.' });
      } finally {
        setDrafting(false);
      }
      return;
    }

    if (intakeText.trim().length < 15) {
      setFeedback({ type: 'err', text: 'Veuillez saisir un texte d’au moins 15 caractères pour générer l’article.' });
      return;
    }
    setDrafting(true);
    try {
      const draft = await autoDraftActualiteApi({
        mode: 'text',
        rawText: intakeText.trim().slice(0, 18000),
      });
      setTitle(draft.title);
      setSourceName(draft.sourceName);
      setSourceUrl(draft.sourceUrl);
      setPublishedDate(draft.publishedDate);
      setTopic(draft.topic);
      setCountry(draft.country);
      setSuggestedCategory(draft.suggestedCategory);
      setSummary(draft.summary);
      setFeedback({
        type: 'ok',
        text: 'Article auto-rédigé à partir du texte saisi avec sources réelles au début et à la fin.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de l’auto-rédaction depuis le texte.' });
    } finally {
      setDrafting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!title.trim() || !sourceName.trim() || !summary.trim()) {
      setFeedback({ type: 'err', text: 'Le titre, la source et le contenu structuré de l’article sont obligatoires.' });
      return;
    }
    setSubmitting(true);
    try {
      await createActualiteRecord(
        {
          title: title.trim(),
          sourceName: sourceName.trim(),
          sourceUrl: sourceUrl.trim() || 'https://',
          publishedDate,
          topic,
          country: country.trim() || 'International',
          summary: summary.trim(),
          suggestedCategory,
        },
        currentUser
      );
      setTitle('');
      setSourceName('');
      setSourceUrl('');
      setSummary('');
      setIntakeUrl('');
      setIntakeFile(null);
      setIntakeText('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Article publié dans le Journal d’actualités Migration Vigilance.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’enregistrement.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: ActualiteRecord) => {
    try {
      await deleteActualiteRecord(item.id, item.title, currentUser);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Actualité supprimée.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Suppression refusée.' });
    }
  };

  const handleConvert = async (item: ActualiteRecord) => {
    setCreatingDossierId(item.id);
    try {
      await onCreateDossierFromNews(item);
    } finally {
      setCreatingDossierId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-sky-700" />
            <span>Journal d’actualités et veille migratoire</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Saisissez un lien de publication, importez un fichier ou collez un texte : l’article se rédige automatiquement selon la structure Migration Vigilance avec sources réelles au début et à la fin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Masquer l’éditeur' : 'Rédiger une actualité'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {showForm && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 text-xs">
          {/* 3-OPTION RESOURCE INTAKE FOR AUTO-DRAFTING */}
          <div className="bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-sky-700 dark:text-sky-400 font-semibold">
                  Rédaction automatique Migration Vigilance · 3 options de ressource
                </p>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  Source à transformer en article structuré
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setIntakeMode('url')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border ${
                    intakeMode === 'url'
                      ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>1. Lien de publication</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIntakeMode('file')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border ${
                    intakeMode === 'file'
                      ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>2. Fichier</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIntakeMode('text')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border ${
                    intakeMode === 'text'
                      ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>3. Texte saisi</span>
                </button>
              </div>
            </div>

            {intakeMode === 'url' && (
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Lien (URL) de l’article, communiqué officiel ou publication
                </label>
                <input
                  type="url"
                  value={intakeUrl}
                  onChange={(e) => setIntakeUrl(e.target.value)}
                  placeholder="https://www.iom.int/... ou lien d’un média / ministère / réseau"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            )}

            {intakeMode === 'file' && (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-sky-300 dark:border-sky-800 bg-white/80 dark:bg-slate-950/60 rounded-lg p-4 cursor-pointer text-center hover:bg-white">
                <Upload className="w-5 h-5 text-sky-700 mb-1" />
                <span className="font-semibold text-slate-900 dark:text-white">
                  {intakeFile
                    ? `Fichier sélectionné : ${intakeFile.name}`
                    : 'Cliquer pour sélectionner un fichier (PDF, DOCX, XLSX, TXT, EML, JPG, PNG)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.eml,.csv,.jpg,.jpeg,.png"
                  onChange={(e) => setIntakeFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            )}

            {intakeMode === 'text' && (
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Collez ou saisissez le texte brut de la ressource
                </label>
                <textarea
                  rows={4}
                  value={intakeText}
                  onChange={(e) => setIntakeText(e.target.value)}
                  placeholder="Collez ici un communiqué, une dépêche, une alerte communautaire, une annonce ou un extrait d’information..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Structure produite : Sources réelles (début) · Chapeau · Faits & Contexte · Angle Migration Vigilance · Prévention · Sources réelles (fin).
              </p>
              <button
                type="button"
                disabled={drafting}
                onClick={() => void handleAutoDraft()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {drafting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{drafting ? 'Rédaction automatique en cours...' : 'Auto-rédiger l’article'}</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <h2 className="text-sm font-semibold">Article structuré prêt pour révision et publication</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">Titre de l’article *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Thématique *</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as ActualiteRecord['topic'])}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Source réelle principale *</label>
                <input
                  type="text"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  required
                  placeholder="Ex : OIM, Ministère, Presse, Document officiel..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">URL source réelle (facultatif)</label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Date de publication</label>
                <input
                  type="date"
                  value={publishedDate}
                  onChange={(e) => setPublishedDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Pays / Zone</label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium mb-1">Catégorie analytique suggérée si ouverture de dossier</label>
                <select
                  value={suggestedCategory}
                  onChange={(e) => setSuggestedCategory(e.target.value as DossierCategoryId)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {DOSSIER_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block font-medium mb-1">
                  Corps structuré du journal (sources réelles au début et à la fin) *
                </label>
                <textarea
                  rows={10}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg leading-relaxed"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium"
              >
                {submitting ? 'Publication...' : 'Publier dans le journal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Topic Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTopicFilter('')}
            className={`px-3 py-1.5 rounded-lg border ${
              topicFilter === ''
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            Toutes thématiques
          </button>
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopicFilter(t)}
              className={`px-3 py-1.5 rounded-lg border ${
                topicFilter === t
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filtrer les actualités..."
            className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
      </div>

      {/* Actualites Feed */}
      <div className="grid grid-cols-1 gap-4 text-xs">
        {filteredNews.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500">
            Aucune actualité enregistrée pour ces critères.
          </div>
        ) : (
          filteredNews.map((item) => (
            <article
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                  <span className="font-semibold text-sky-700 dark:text-sky-400">{item.topic}</span>
                  <span>·</span>
                  <span>{item.publishedDate}</span>
                  <span>·</span>
                  <span>{item.country}</span>
                  <span>·</span>
                  <span>Source initiale : {item.sourceName}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                <div className="text-slate-900 dark:text-slate-200 leading-relaxed whitespace-pre-line bg-slate-50/70 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded-lg p-3.5">
                  {item.summary}
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px]">
                  <span className="text-slate-500">
                    Catégorie suggérée : {DOSSIER_CATEGORY_MAP[item.suggestedCategory]?.shortLabel}
                  </span>
                  {item.sourceUrl && item.sourceUrl !== 'https://' && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium"
                    >
                      <span>Source vérifiée : {item.sourceName}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {item.linkedDossierNumber && (
                    <span className="font-mono text-emerald-700 font-semibold">
                      Lié au dossier {item.linkedDossierNumber}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={creatingDossierId === item.id}
                  onClick={() => handleConvert(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>
                    {creatingDossierId === item.id
                      ? 'Création...'
                      : 'Enregistrer dans un dossier de vérification'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="p-2 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                  title="Supprimer cette actualité"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Legacy Suspicious Watch Compatibility List */}
      {legacyWatchContents.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Publications de veille antérieures conservées ({legacyWatchContents.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {legacyWatchContents.slice(0, 10).map((w) => (
              <div key={w.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{w.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {w.platform} · {w.publishedDate} · {w.riskClassification}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCreateDossierFromLegacyWatch(w)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-medium hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Ouvrir en dossier</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
