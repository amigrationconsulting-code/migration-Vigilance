import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileDown,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { TRAINING_EXERCISE_TYPES } from '../../data/trainingCatalog';
import {
  ActionPlanDraft,
  TrainingExerciseRecord,
  TrainingExerciseType,
} from '../../types/domain';
import { exportActionPlanPdf, exportTrainingExercisePdf } from '../../services/pdfService';
import { exportActionPlanWord } from '../../services/wordExportService';

interface TrainingExercisesViewProps {
  exercises: TrainingExerciseRecord[];
}

export const TrainingExercisesView: React.FC<TrainingExercisesViewProps> = ({ exercises }) => {
  const [typeFilter, setTypeFilter] = useState<'' | TrainingExerciseType>('');
  const [dayFilter, setDayFilter] = useState<string>('');
  const [revealedCorrections, setRevealedCorrections] = useState<Record<string, boolean>>({});

  // Projector / Classroom Screen Presentation Mode
  const [presentationMode, setPresentationMode] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [showSlideCorrection, setShowSlideCorrection] = useState(false);

  // Module 16 Interactive Community Action Plan Builder
  const [plan, setPlan] = useState<ActionPlanDraft>({
    communityOrLocality: '',
    authorOrGroup: '',
    identifiedProblem: '',
    targetAudiences: 'Jeunes, femmes, parents et migrants de retour',
    objectives: '',
    plannedActivities: '',
    localPartners: '',
    schedule: '3 mois (actions mensuelles)',
    requiredResources: 'Salle de quartier, fiches imprimées, téléphones des membres du comité',
    expectedResults: '',
  });

  const filtered = useMemo(() => {
    return exercises.filter((ex) => {
      if (typeFilter && ex.exerciseType !== typeFilter) return false;
      if (dayFilter && String(ex.dayNumber) !== dayFilter) return false;
      return true;
    });
  }, [exercises, typeFilter, dayFilter]);

  const currentSlide = filtered[slideIdx] || filtered[0] || null;

  const parseQuestions = (raw: string): string[] => {
    try {
      return JSON.parse(raw) as string[];
    } catch {
      return [];
    }
  };

  return (
    <div className="space-y-8 font-opensans w-full min-w-0 overflow-x-hidden [overflow-wrap:anywhere]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-sky-200 dark:border-slate-800 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-widest text-[#0369A1] dark:text-[#FACC15]">
            Espace exercices pratiques
          </p>
          <h1 className="font-poppins text-3xl font-bold text-[#0C4A6E] dark:text-white flex items-center gap-2.5">
            <ClipboardCheck className="w-6 h-6 text-[#0369A1] dark:text-[#FACC15]" />
            <span>Ateliers, études de cas et plan d’action</span>
          </h1>
          <p className="text-sm text-black dark:text-slate-100 max-w-2xl">
            Consultez les 7 catégories d’exercices pratiques en salle (avec mode projection grand écran) ou téléchargez les fiches en PDF pour le travail de groupe.
          </p>
        </div>

        <button
          type="button"
          disabled={filtered.length === 0}
          onClick={() => {
            setSlideIdx(0);
            setShowSlideCorrection(false);
            setPresentationMode(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-xl hover:bg-yellow-300 shrink-0 disabled:opacity-40 shadow-xs"
        >
          <Maximize2 className="w-4 h-4" />
          <span>Mode présentation à l’écran</span>
        </button>
      </div>

      {/* Projector / Screen Presentation Modal */}
      {presentationMode && currentSlide && (
        <div className="fixed inset-0 z-50 bg-[#0C4A6E] text-white flex flex-col justify-between p-6 sm:p-10 overflow-y-auto">
          <div className="flex items-center justify-between gap-4 border-b border-sky-800 pb-4">
            <div className="text-xs font-mono uppercase tracking-wider text-[#FACC15]">
              Projection en salle · Séquence {currentSlide.dayNumber} · Module {currentSlide.moduleNumber} ({slideIdx + 1}/{filtered.length})
            </div>
            <button
              type="button"
              onClick={() => setPresentationMode(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-poppins font-medium border border-sky-400/40 rounded-lg hover:bg-sky-900"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Quitter l’écran complet</span>
            </button>
          </div>

          <div className="max-w-4xl mx-auto w-full py-8 space-y-6">
            <h2 className="font-poppins text-2xl sm:text-4xl font-bold text-white leading-tight">
              {currentSlide.title}
            </h2>

            <div className="bg-sky-950/70 border border-sky-700 rounded-2xl p-6 text-base sm:text-lg leading-relaxed whitespace-pre-wrap text-sky-50">
              {currentSlide.scenarioText}
            </div>

            <div className="space-y-3">
              <p className="text-xs font-mono uppercase tracking-wider text-[#FACC15]">
                Questions de réflexion collective
              </p>
              <ol className="list-decimal list-inside space-y-2 text-base sm:text-lg text-white">
                {parseQuestions(currentSlide.questionsJson).map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowSlideCorrection((v) => !v)}
                className="px-4 py-2 text-xs font-poppins font-bold border border-[#FACC15] text-[#FACC15] rounded-xl hover:bg-sky-900"
              >
                {showSlideCorrection ? 'Masquer les repères d’analyse' : 'Afficher les repères d’analyse (Restitution)'}
              </button>
              {showSlideCorrection && (
                <div className="mt-4 p-5 rounded-xl bg-emerald-950/50 border border-emerald-700 text-sm sm:text-base text-emerald-100 leading-relaxed">
                  {currentSlide.correctionGuide}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-sky-800 pt-4">
            <button
              type="button"
              disabled={slideIdx <= 0}
              onClick={() => {
                setSlideIdx((i) => Math.max(0, i - 1));
                setShowSlideCorrection(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-poppins border border-sky-400/40 rounded-lg disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Exercice précédent</span>
            </button>
            <button
              type="button"
              disabled={slideIdx >= filtered.length - 1}
              onClick={() => {
                setSlideIdx((i) => Math.min(filtered.length - 1, i + 1));
                setShowSlideCorrection(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-lg disabled:opacity-40"
            >
              <span>Exercice suivant</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as '' | TrainingExerciseType)}
          className="px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-sky-200 dark:border-slate-700 rounded-xl"
          aria-label="Type d’exercice"
        >
          <option value="">Tous les types d’exercices (7 catégories)</option>
          {TRAINING_EXERCISE_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          value={dayFilter}
          onChange={(e) => setDayFilter(e.target.value)}
          className="px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-sky-200 dark:border-slate-700 rounded-xl"
          aria-label="Séquence"
        >
          <option value="">Toutes les séquences (1 à 5)</option>
          <option value="1">Séquence 1</option>
          <option value="2">Séquence 2</option>
          <option value="3">Séquence 3</option>
          <option value="4">Séquence 4</option>
          <option value="5">Séquence 5</option>
        </select>
      </div>

      {/* Exercise Cards */}
      <div className="space-y-4">
        {filtered.map((ex) => {
          const typeLabel =
            TRAINING_EXERCISE_TYPES.find((t) => t.id === ex.exerciseType)?.label || ex.exerciseType;
          const questions = parseQuestions(ex.questionsJson);
          const isOpen = Boolean(revealedCorrections[ex.id]);

          return (
            <div
              key={ex.id}
              className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900 rounded-2xl p-6 space-y-4 shadow-xs min-w-0 [overflow-wrap:anywhere]"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 min-w-0">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15] break-words">
                    {typeLabel} · Séquence {ex.dayNumber} · Module {ex.moduleNumber} · {ex.durationMinutes} min
                  </p>
                  <h2 className="font-poppins text-xl font-bold text-[#0C4A6E] dark:text-white break-words">
                    {ex.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {ex.attachmentUrl && (
                    <a
                      href={ex.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-poppins font-medium border border-sky-300 dark:border-slate-700 rounded-xl hover:bg-sky-50 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{ex.attachmentName || 'Support joint'}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => exportTrainingExercisePdf(ex)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-poppins font-bold bg-[#0C4A6E] text-white rounded-xl hover:bg-[#075985]"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Télécharger fiche PDF</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-slate-950 border border-sky-100 dark:border-slate-800 text-sm text-black dark:text-slate-100 whitespace-pre-wrap leading-relaxed break-words">
                {ex.scenarioText}
              </div>

              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-mono uppercase text-[#0369A1] dark:text-sky-400">Consignes / Questions</p>
                <ol className="list-decimal list-inside space-y-1 text-sm text-black dark:text-slate-100 break-words">
                  {questions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ol>
              </div>

              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setRevealedCorrections((p) => ({ ...p, [ex.id]: !p[ex.id] }))}
                  className="text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
                >
                  {isOpen ? 'Masquer la fiche de restitution' : 'Voir les repères de restitution / correction'}
                </button>
                {isOpen && (
                  <div className="mt-3 p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-950 dark:text-emerald-200 leading-relaxed break-words">
                    {ex.correctionGuide}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODULE 16 INTERACTIVE COMMUNITY ACTION PLAN BUILDER */}
      <section className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900 rounded-2xl p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 dark:border-slate-800 pb-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
              Séquence 5 · Module 16 · Outil interactif
            </p>
            <h2 className="font-poppins text-2xl font-bold text-[#0C4A6E] dark:text-white mt-0.5">
              Constructeur de Plan d’action communautaire
            </h2>
            <p className="text-xs text-black dark:text-slate-100 mt-1">
              Renseignez les 8 rubriques ci-dessous puis téléchargez votre Plan d’action complet en PDF ou Word.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void exportActionPlanWord(plan)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-poppins font-semibold border border-sky-300 dark:border-slate-700 rounded-xl hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <FileDown className="w-4 h-4" />
              <span>Télécharger Word</span>
            </button>
            <button
              type="button"
              onClick={() => exportActionPlanPdf(plan)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-xl hover:bg-yellow-300"
            >
              <FileDown className="w-4 h-4" />
              <span>Télécharger PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
              Localité / Quartier / Village
            </label>
            <input
              type="text"
              value={plan.communityOrLocality}
              onChange={(e) => setPlan({ ...plan, communityOrLocality: e.target.value })}
              placeholder="Ex : Commune de Yopougon / Association Espoir"
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
              Groupe ou participant(s) responsable(s)
            </label>
            <input
              type="text"
              value={plan.authorOrGroup}
              onChange={(e) => setPlan({ ...plan, authorOrGroup: e.target.value })}
              placeholder="Ex : Comité local des jeunes & migrants de retour"
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
              1. Problème identifié dans la communauté
            </label>
            <textarea
              rows={2}
              value={plan.identifiedProblem}
              onChange={(e) => setPlan({ ...plan, identifiedProblem: e.target.value })}
              placeholder="Ex : Circulation de fausses offres d’emploi à l’étranger sur WhatsApp ciblant les jeunes diplômés..."
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">2. Publics visés</label>
            <input
              type="text"
              value={plan.targetAudiences}
              onChange={(e) => setPlan({ ...plan, targetAudiences: e.target.value })}
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">6. Calendrier prévu</label>
            <input
              type="text"
              value={plan.schedule}
              onChange={(e) => setPlan({ ...plan, schedule: e.target.value })}
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">3. Objectifs</label>
            <textarea
              rows={2}
              value={plan.objectives}
              onChange={(e) => setPlan({ ...plan, objectives: e.target.value })}
              placeholder="Ex : Former 100 jeunes et familles aux réflexes gratuits de vérification d’offres..."
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">4. Activités prévues</label>
            <textarea
              rows={2}
              value={plan.plannedActivities}
              onChange={(e) => setPlan({ ...plan, plannedActivities: e.target.value })}
              placeholder="Ex : 4 causeries de quartier, atelier pratique smartphone (Google Lens/Maps), affichage des contacts d’orientation..."
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">5. Partenaires locaux</label>
            <textarea
              rows={2}
              value={plan.localPartners}
              onChange={(e) => setPlan({ ...plan, localPartners: e.target.value })}
              placeholder="Ex : Centre social communal, association des femmes, chefs de quartier, radio locale..."
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
              7. Moyens nécessaires (simples et accessibles)
            </label>
            <textarea
              rows={2}
              value={plan.requiredResources}
              onChange={(e) => setPlan({ ...plan, requiredResources: e.target.value })}
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
              8. Résultats attendus
            </label>
            <textarea
              rows={2}
              value={plan.expectedResults}
              onChange={(e) => setPlan({ ...plan, expectedResults: e.target.value })}
              placeholder="Ex : Réduction des paiements précipités à des démarcheurs, orientation rapide et sécurisée des personnes vulnérables..."
              className="w-full px-3 py-2 bg-[#FBF9F5] dark:bg-stone-950 border border-stone-300 dark:border-stone-700 rounded-lg"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
