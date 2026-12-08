import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardList, Send } from 'lucide-react';
import { submitLearnerSurveyAnswers } from '../../services/portalApi';
import { TrainingSurvey } from '../../types/domain';

interface BlockingSurveyModalProps {
  surveys: TrainingSurvey[];
  onSubmittedSurvey: (surveyId: string) => void;
}

export const BlockingSurveyModal: React.FC<BlockingSurveyModalProps> = ({
  surveys,
  onSubmittedSurvey,
}) => {
  const currentSurvey = surveys[0] || null;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setAnswers({});
    setErrorMsg(null);
  }, [currentSurvey?.id]);

  if (!currentSurvey) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    for (const q of currentSurvey.questions) {
      const val = (answers[q.id] || '').trim();
      if (q.required && !val) {
        setErrorMsg(`Veuillez répondre à la question obligatoire : « ${q.prompt} »`);
        return;
      }
    }

    setSubmitting(true);
    try {
      await submitLearnerSurveyAnswers(
        currentSurvey.id,
        currentSurvey.questions.map((q) => ({
          questionId: q.id,
          answer: (answers[q.id] || '').trim(),
        }))
      );
      onSubmittedSurvey(currentSurvey.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’envoi de vos réponses.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mv-blocking-survey-title"
      className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-slate-950/80 backdrop-blur-xs"
    >
      <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-5">
        <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-3">
          {/* Header */}
          <div className="px-5 py-4 bg-[#0C4A6E] text-white space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-poppins font-bold uppercase tracking-wider text-[#FACC15]">
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>Formulaire d’opinion & suivi obligatoire</span>
              </span>
              {surveys.length > 1 && (
                <span className="text-[11px] text-sky-100 tabular-nums">
                  1 sur {surveys.length}
                </span>
              )}
            </div>
            <h2 id="mv-blocking-survey-title" className="font-poppins text-base sm:text-xl font-bold text-white">
              {currentSurvey.title}
            </h2>
            {currentSurvey.description && (
              <p className="font-opensans text-xs sm:text-sm text-sky-100 leading-relaxed">
                {currentSurvey.description}
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 font-opensans">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0369A1] dark:text-[#FACC15]" />
              <span>
                Merci de répondre à ce court formulaire pour continuer votre parcours de formation. Vos réponses aident l’équipe pédagogique à améliorer l’accompagnement.
              </span>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-4">
              {currentSurvey.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5"
                >
                  <label className="block font-poppins text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {q.prompt} {q.required && <span className="text-red-600">*</span>}
                  </label>

                  {q.type === 'text' && (
                    <textarea
                      rows={3}
                      required={q.required}
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Votre avis ou réponse..."
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                    />
                  )}

                  {q.type === 'single_choice' && (
                    <div className="space-y-2">
                      {(q.options || []).map((opt) => {
                        const selected = answers[q.id] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors ${
                              selected
                                ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#0369A1]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'scale' && (
                    <div className="grid grid-cols-5 gap-2">
                      {['1', '2', '3', '4', '5'].map((val) => {
                        const selected = answers[q.id] === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
                            className={`py-2.5 rounded-lg border text-sm font-poppins font-bold transition-colors ${
                              selected
                                ? 'bg-[#0C4A6E] text-[#FACC15] border-[#0C4A6E]'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-[#0369A1]'
                            }`}
                          >
                            {val} / 5
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-xl text-sm font-poppins font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4 text-[#FACC15]" />
              <span>{submitting ? 'Envoi en cours...' : 'Envoyer mes réponses et continuer le cours'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
