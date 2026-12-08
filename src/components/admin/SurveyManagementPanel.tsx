import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  deletePortalAdminSurvey,
  savePortalAdminSurvey,
  togglePortalAdminSurveyPublished,
} from '../../services/portalApi';
import {
  SurveyQuestion,
  SurveyQuestionType,
  SurveyResponseRecord,
  TrainingSurvey,
} from '../../types/domain';
import { getMigrationProfileLabel } from '../../utils/learnerAccess';

interface SurveyManagementPanelProps {
  surveys: TrainingSurvey[];
  responses: SurveyResponseRecord[];
  onRefresh: () => Promise<void>;
}

interface DraftQuestion {
  id: string;
  label: string;
  type: SurveyQuestionType;
  optionsText: string;
  required: boolean;
}

export const SurveyManagementPanel: React.FC<SurveyManagementPanelProps> = ({
  surveys,
  responses,
  onRefresh,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selectedSurveyId, setSelectedSurveyId] = useState<string>(surveys[0]?.id || '');

  // Builder State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([
    {
      id: 'q1',
      label: 'Quel est votre avis principal sur les facteurs qui poussent à la migration irrégulière dans votre localité ?',
      type: 'single_choice',
      optionsText: 'Manque d’information fiable;Recherche d’emploi;Pression familiale;Fausses promesses de recruteurs',
      required: true,
    },
    {
      id: 'q2',
      label: 'Votre niveau de satisfaction sur la clarté des modules suivis (1 à 5)',
      type: 'scale',
      optionsText: '',
      required: true,
    },
  ]);

  const activeSurvey = useMemo(
    () => surveys.find((s) => s.id === selectedSurveyId) || surveys[0] || null,
    [surveys, selectedSurveyId]
  );

  const activeResponses = useMemo(
    () => (activeSurvey ? responses.filter((r) => r.surveyId === activeSurvey.id) : []),
    [activeSurvey, responses]
  );

  const addDraftQuestion = () => {
    setDraftQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${prev.length + 1}`,
        label: '',
        type: 'single_choice',
        optionsText: 'Oui;Non;Sans avis',
        required: true,
      },
    ]);
  };

  const handleSaveSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setFeedback({ type: 'err', text: 'Veuillez indiquer un titre de formulaire.' });
      return;
    }

    const formattedQuestions: SurveyQuestion[] = draftQuestions
      .filter((q) => q.label.trim().length > 0)
      .map((q) => ({
        id: q.id,
        prompt: q.label.trim(),
        type: q.type,
        required: q.required,
        options:
          q.type === 'single_choice'
            ? q.optionsText
                .split(';')
                .map((x) => x.trim())
                .filter(Boolean)
            : undefined,
      }));

    if (formattedQuestions.length === 0) {
      setFeedback({ type: 'err', text: 'Ajoutez au moins une question valide.' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const created = await savePortalAdminSurvey({
        title: title.trim(),
        description: description.trim(),
        questions: formattedQuestions,
        published: publishNow,
      });
      setTitle('');
      setDescription('');
      setSelectedSurveyId(created.id);
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: publishNow
          ? 'Formulaire publié : il s’affichera automatiquement et bloquera la suite du cours jusqu’à réponse des apprenants.'
          : 'Formulaire enregistré en brouillon.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement du formulaire.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (s: TrainingSurvey) => {
    setBusy(true);
    setFeedback(null);
    try {
      await togglePortalAdminSurveyPublished(s.id, !s.published);
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: !s.published
          ? `« ${s.title} » publié auprès des apprenants.`
          : `« ${s.title} » retiré de la diffusion.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible de modifier la diffusion.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (s: TrainingSurvey) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deletePortalAdminSurvey(s.id);
      await onRefresh();
      setFeedback({ type: 'ok', text: `Formulaire « ${s.title} » supprimé.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la suppression.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportResponsesCsv = () => {
    if (!activeSurvey) return;
    const header = [
      'Apprenant',
      'Pays',
      'Profil migratoire',
      'Date réponse',
      ...activeSurvey.questions.map((q) => q.prompt),
    ];
    const rows = activeResponses.map((r) => {
      const answerMap = new Map(r.answers.map((a) => [a.questionId, a.answer]));
      return [
        r.learnerName,
        r.learnerCountry,
        getMigrationProfileLabel({ migrationProfile: r.migrationProfile }),
        new Date(r.submittedAtMs).toISOString().slice(0, 16).replace('T', ' '),
        ...activeSurvey.questions.map((q) => answerMap.get(q.id) || ''),
      ];
    });
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((row) => row.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reponses_sondage_${activeSurvey.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#0C4A6E] dark:text-[#FACC15]" />
          <span>Formulaires d’opinion & Suivi / Évaluation</span>
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
          Créez et publiez des questionnaires sur la migration : dès qu’un formulaire est publié, il s’affiche automatiquement à l’apprenant et bloque la poursuite des modules tant qu’il n’y a pas répondu.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="font-semibold hover:underline">
            Fermer
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Builder Column */}
        <form
          onSubmit={handleSaveSurvey}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs"
        >
          <h2 className="text-sm font-bold text-[#0C4A6E] dark:text-white">
            Nouveau formulaire / sondage d’opinion
          </h2>

          <div>
            <label className="block font-semibold mb-1">Titre du formulaire *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Enquête de perception sur la migration régulière"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Contexte / Consigne (facultatif)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Expliquez brièvement l’objectif de cette collecte de données..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Questions ({draftQuestions.length})</span>
              <button
                type="button"
                onClick={addDraftQuestion}
                className="inline-flex items-center gap-1 text-[#0369A1] dark:text-[#FACC15] font-semibold hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter une question</span>
              </button>
            </div>

            {draftQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-600 dark:text-slate-300">Question {idx + 1}</span>
                  {draftQuestions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDraftQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                      className="text-red-600 hover:text-red-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={q.label}
                  onChange={(e) =>
                    setDraftQuestions((prev) =>
                      prev.map((item) => (item.id === q.id ? { ...item, label: e.target.value } : item))
                    )
                  }
                  placeholder="Intitulé de la question..."
                  className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={q.type}
                    onChange={(e) =>
                      setDraftQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, type: e.target.value as SurveyQuestionType } : item
                        )
                      )
                    }
                    className="px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded"
                  >
                    <option value="single_choice">Choix multiple</option>
                    <option value="scale">Échelle 1 à 5</option>
                    <option value="text">Réponse libre</option>
                  </select>
                  <label className="flex items-center gap-1.5 px-2">
                    <input
                      type="checkbox"
                      checked={q.required}
                      onChange={(e) =>
                        setDraftQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, required: e.target.checked } : item
                          )
                        )
                      }
                    />
                    <span>Obligatoire</span>
                  </label>
                </div>
                {q.type === 'single_choice' && (
                  <input
                    type="text"
                    value={q.optionsText}
                    onChange={(e) =>
                      setDraftQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, optionsText: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Options séparées par ; (ex: Oui;Non;Ne sait pas)"
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[11px]"
                  />
                )}
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={publishNow}
              onChange={(e) => setPublishNow(e.target.checked)}
            />
            <span>Publier immédiatement (affichage automatique bloquant aux apprenants)</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 bg-[#0C4A6E] text-white rounded-lg font-semibold hover:bg-[#075985] inline-flex items-center justify-center gap-2"
          >
            <Send className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>{publishNow ? 'Publier le formulaire' : 'Enregistrer le brouillon'}</span>
          </button>
        </form>

        {/* Surveys List & Responses Analytics Column */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Formulaires créés ({surveys.length})
            </h2>
            {surveys.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Aucun formulaire enregistré. Créez-en un à gauche pour collecter l’avis des apprenants.
              </p>
            ) : (
              <div className="space-y-2">
                {surveys.map((s) => {
                  const count = responses.filter((r) => r.surveyId === s.id).length;
                  const isSelected = activeSurvey?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => setSelectedSurveyId(s.id)}
                      className={`p-3 rounded-lg border cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs transition-colors ${
                        isSelected
                          ? 'border-[#0C4A6E] bg-sky-50/70 dark:bg-sky-950/30 dark:border-[#FACC15]'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white truncate">{s.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              s.published
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {s.published ? 'Publié (Bloquant)' : 'Brouillon'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {s.questions.length} question(s) · <strong>{count} réponse(s)</strong>
                        </p>
                      </div>
                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleTogglePublish(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 font-semibold"
                        >
                          {s.published ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{s.published ? 'Masquer' : 'Publier'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(s)}
                          className="p-1.5 rounded border border-slate-300 dark:border-slate-700 text-red-600 hover:bg-red-50"
                          title="Supprimer ce formulaire"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {activeSurvey && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#0369A1]" />
                    <span>Analyse des réponses — {activeSurvey.title}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">{activeResponses.length} apprenant(s) ont répondu</p>
                </div>
                {activeResponses.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportResponsesCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exporter CSV</span>
                  </button>
                )}
              </div>

              {activeResponses.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  Aucune réponse soumise pour ce formulaire pour le moment.
                </p>
              ) : (
                <div className="space-y-4">
                  {/* Chart aggregation for choice & scale questions */}
                  {activeSurvey.questions
                    .filter((q) => q.type !== 'text')
                    .map((q) => {
                      const tally = new Map<string, number>();
                      if (q.type === 'scale') {
                        ['1', '2', '3', '4', '5'].forEach((n) => tally.set(n, 0));
                      }
                      activeResponses.forEach((r) => {
                        const ans = r.answers.find((a) => a.questionId === q.id)?.answer;
                        if (ans) tally.set(ans, (tally.get(ans) || 0) + 1);
                      });
                      const chartData = Array.from(tally.entries()).map(([option, total]) => ({
                        option,
                        total,
                      }));

                      return (
                        <div
                          key={q.id}
                          className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
                        >
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{q.prompt}</p>
                          <div className="h-36 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                                <XAxis dataKey="option" tick={{ fontSize: 10 }} />
                                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                                <Tooltip />
                                <Bar dataKey="total" name="Réponses" fill="#0C4A6E" radius={[4, 4, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      );
                    })}

                  {/* Responses Table */}
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Apprenant</th>
                          <th className="py-2 px-3 font-semibold">Pays & Statut</th>
                          <th className="py-2 px-3 font-semibold">Réponses détaillées</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {activeResponses.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3 align-top">
                              <p className="font-semibold text-slate-900 dark:text-white">{r.learnerName}</p>
                              <p className="text-[10px] text-slate-400">
                                {new Date(r.submittedAtMs).toISOString().slice(0, 16).replace('T', ' ')}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <p>{r.learnerCountry || '—'}</p>
                              <p className="text-[11px] text-slate-500">
                                {getMigrationProfileLabel({ migrationProfile: r.migrationProfile })}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 space-y-1">
                              {activeSurvey.questions.map((q) => {
                                const ans = r.answers.find((a) => a.questionId === q.id)?.answer;
                                return (
                                  <div key={q.id} className="text-[11px]">
                                    <span className="text-slate-500">{q.prompt} : </span>
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      {ans || '—'}
                                    </span>
                                  </div>
                                );
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
