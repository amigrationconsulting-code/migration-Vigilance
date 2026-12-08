import React, { useMemo, useState } from 'react';
import { Plus, Radar, ArrowUpRight, ExternalLink, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { REPORT_CATEGORIES, SuspiciousContent, UserProfile, WatchPlatform } from '../types/domain';
import { createGenericRecord, updateGenericRecord } from '../services/firestoreService';

interface DigitalWatchModuleProps {
  contents: SuspiciousContent[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onCreateReportFromWatch: (item: SuspiciousContent) => Promise<void>;
  onTransmitToFactChecking: (item: SuspiciousContent) => Promise<void>;
}

const PLATFORMS: WatchPlatform[] = [
  'Facebook',
  'TikTok',
  'Instagram',
  'Telegram',
  'Site Internet',
  'Plateforme de recrutement',
  'Forum public',
];

export const DigitalWatchModule: React.FC<DigitalWatchModuleProps> = ({
  contents,
  currentUser,
  globalSearch,
  onRefresh,
  onCreateReportFromWatch,
  onTransmitToFactChecking,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [platformFilter, setPlatformFilter] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<WatchPlatform>('Facebook');
  const [url, setUrl] = useState('');
  const [publishedDate, setPublishedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mentionedAccounts, setMentionedAccounts] = useState('');
  const [riskClassification, setRiskClassification] = useState<string>(REPORT_CATEGORIES[0]);
  const [analyticalNotes, setAnalyticalNotes] = useState('');
  const [screenshotRef, setScreenshotRef] = useState('');

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return contents.filter((c) => {
      if (platformFilter && c.platform !== platformFilter) return false;
      if (q) {
        const hay = `${c.title} ${c.platform} ${c.mentionedAccounts || ''} ${c.riskClassification}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contents, platformFilter, globalSearch]);

  const watchStats = useMemo(() => {
    const total = contents.length;
    const analyzing = contents.filter((c) => c.status === 'en_analyse').length;
    const linkedReport = contents.filter((c) => c.status === 'associe_signalement' || Boolean(c.linkedReportId)).length;
    const verified = contents.filter((c) => c.status === 'verifie').length;
    const topPlatform = (() => {
      const m = new Map<string, number>();
      contents.forEach((c) => m.set(c.platform, (m.get(c.platform) || 0) + 1));
      const sorted = Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
      return sorted[0]?.[0] || 'Aucune';
    })();
    return { total, analyzing, linkedReport, verified, topPlatform };
  }, [contents]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!title.trim() || !url.trim()) {
      setFeedback({ type: 'err', text: 'Le titre et l’URL publique sont obligatoires.' });
      return;
    }
    setSubmitting(true);
    try {
      await createGenericRecord(
        'suspiciousContents',
        'watch',
        {
          title: title.trim(),
          platform,
          url: url.trim(),
          publishedDate,
          mentionedAccounts: mentionedAccounts.trim() || undefined,
          riskClassification,
          analyticalNotes: analyticalNotes.trim() || undefined,
          screenshotRef: screenshotRef.trim() || undefined,
          status: 'enregistre',
        },
        currentUser,
        'ENREGISTREMENT_VEILLE_NUMERIQUE',
        title.trim()
      );
      setTitle('');
      setUrl('');
      setMentionedAccounts('');
      setAnalyticalNotes('');
      setScreenshotRef('');
      setShowForm(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Contenu public suspect enregistré dans Digital Migration Watch.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’enregistrement.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: SuspiciousContent['status']) => {
    try {
      await updateGenericRecord('suspiciousContents', id, { status }, currentUser, 'MAJ_STATUT_VEILLE');
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Mise à jour impossible.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">DIGITAL MIGRATION WATCH</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Veille exclusive sur les informations migratoires publiquement accessibles. Aucune surveillance intrusive des comptes privés.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Enregistrer une publication publique</span>
        </button>
      </div>

      {/* Legal & Privacy Compliance Banner */}
      <div className="p-3.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
        <Shield className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Cadre légal et architecture API : </span>
          Seules les annonces et pages publiques sont consignées. Le système respecte strictement les paramètres de confidentialité et prévoit l’intégration future d’API publiques autorisées sans contournement d’accès.
        </div>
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

      {/* Watch KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Contenus enregistrés</p>
          <p className="text-2xl font-mono font-semibold tabular-nums mt-1">{watchStats.total}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">En cours d’analyse</p>
          <p className="text-2xl font-mono font-semibold tabular-nums mt-1">{watchStats.analyzing}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Associés à un signalement</p>
          <p className="text-2xl font-mono font-semibold tabular-nums mt-1">{watchStats.linkedReport}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Contenus vérifiés</p>
          <p className="text-2xl font-mono font-semibold tabular-nums mt-1">{watchStats.verified}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Plateforme principale</p>
          <p className="text-base font-semibold mt-2 truncate">{watchStats.topPlatform}</p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Radar className="w-4 h-4 text-sky-700" />
            <span>Consigner une publication publique suspecte</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-medium mb-1">Titre / Résumé court *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Plateforme publique *</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as WatchPlatform)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Date de publication</label>
              <input
                type="date"
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">URL de la publication publique *</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
                placeholder="https://..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Classification du risque</label>
              <select
                value={riskClassification}
                onChange={(e) => setRiskClassification(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Pages ou entités publiques mentionnées</label>
              <input
                type="text"
                value={mentionedAccounts}
                onChange={(e) => setMentionedAccounts(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Référence capture d’écran (fichier ou archive)</label>
              <input
                type="text"
                value={screenshotRef}
                onChange={(e) => setScreenshotRef(e.target.value)}
                placeholder="ex: capture_fb_2026_12.png"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-medium mb-1">Commentaires analytiques</label>
            <textarea
              rows={3}
              value={analyticalNotes}
              onChange={(e) => setAnalyticalNotes(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg">
              Annuler
            </button>
            <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg">
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {/* Platform Filter */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPlatformFilter('')}
          className={`px-3 py-1.5 text-xs rounded-lg border ${
            platformFilter === ''
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
          }`}
        >
          Toutes plateformes
        </button>
        {PLATFORMS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPlatformFilter(p)}
            className={`px-3 py-1.5 text-xs rounded-lg border ${
              platformFilter === p
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Watch Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Contenu & Plateforme</th>
                <th className="py-3 px-4">Risque</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Actions opérationnelles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    Aucun contenu enregistré dans la veille numérique.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-white">{item.title}</p>
                      <div className="flex items-center gap-2 text-slate-500 mt-0.5">
                        <span>{item.platform}</span>
                        <span>·</span>
                        <span>{item.publishedDate}</span>
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                          >
                            <span>Lien</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">{item.riskClassification}</td>
                    <td className="py-3 px-4">
                      <select
                        value={item.status}
                        onChange={(e) => handleStatusUpdate(item.id, e.target.value as SuspiciousContent['status'])}
                        className="px-2 py-1 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="enregistre">Enregistré</option>
                        <option value="en_analyse">En analyse</option>
                        <option value="associe_signalement">Associé à un signalement</option>
                        <option value="transmis_fact_checking">Transmis Fact-Checking</option>
                        <option value="verifie">Vérifié</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onCreateReportFromWatch(item)}
                        className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Créer signalement
                      </button>
                      <button
                        type="button"
                        onClick={() => onTransmitToFactChecking(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-700 text-white rounded hover:bg-sky-800"
                      >
                        <ArrowUpRight className="w-3 h-3" />
                        <span>Fact-Checking</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
