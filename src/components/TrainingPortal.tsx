import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Clock,
  Headphones,
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { evaluateLearnerAccess } from '../utils/learnerAccess';
import {
  DEFAULT_TRAINING_EXERCISES,
  DEFAULT_TRAINING_MODULES,
  DEFAULT_TRAINING_RESOURCES,
  TRAINING_DAYS,
  TRAINING_FOUR_AXES,
  TRAINING_ILLUSTRATIONS,
} from '../data/trainingCatalog';
import {
  fetchTrainingExercises,
  fetchTrainingModules,
  fetchTrainingResources,
} from '../services/firestoreService';
import {
  fetchPendingSurveysForLearner,
  recordPortalLearnerModuleProgress,
  setSavedLearnerToken,
} from '../services/portalApi';
import {
  LabStationId,
  LearnerEnrollment,
  TrainingExerciseRecord,
  TrainingModuleRecord,
  TrainingResourceRecord,
  TrainingSurvey,
} from '../types/domain';
import { TrainingModuleReader } from './training/TrainingModuleReader';
import { TrainingLibraryView } from './training/TrainingLibraryView';
import { TrainingExercisesView } from './training/TrainingExercisesView';
import { TrainingAuthModal } from './training/TrainingAuthModal';
import { ToolsPracticeLab } from './training/ToolsPracticeLab';
import { BlockingSurveyModal } from './training/BlockingSurveyModal';
import { TrainingCompletionModal } from './training/TrainingCompletionModal';

type PortalTab = 'home' | 'days' | 'module' | 'lab' | 'library' | 'exercises';

interface TrainingPortalProps {
  learnerProfile: LearnerEnrollment | null;
  onLearnerProfileChange: (learner: LearnerEnrollment | null) => void;
  onRefreshLearner: () => Promise<LearnerEnrollment | null>;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBackToEntry: () => void;
}

const PROGRAM_OBJECTIVES = [
  'Comprendre, à partir de sources officielles (OIM, OIT, ONU), les réalités migratoires, l’exploitation moderne et la traite des personnes.',
  'Repérer rapidement les signaux d’alerte dans les offres d’emploi, messages reçus, documents et promesses de voyage.',
  'Vérifier par soi-même toute proposition grâce à des outils gratuits et simples sur smartphone (Google, Lens, Maps, sites officiels).',
  'Accueillir avec respect une personne vulnérable, préserver son anonymat et l’orienter vers les services compétents.',
  'Mettre en place des actions de sensibilisation concrètes et accessibles au sein de son quartier, village ou association.',
];

const TARGET_AUDIENCES = [
  { label: 'Migrants de retour', detail: 'Partage d’expérience utile, accueil sans jugement et pair-aidance protectrice' },
  { label: 'Jeunes et femmes', detail: 'Vigilance face aux fausses offres de recrutement, stages ou bourses à l’étranger' },
  { label: 'Leaders communautaires', detail: 'Animation de causeries et orientation fiable au plus près des familles' },
  { label: 'Populations locales', detail: 'Réflexes de vérification simples et gratuits accessibles sur tout téléphone' },
];

export const TrainingPortal: React.FC<TrainingPortalProps> = ({
  learnerProfile,
  onLearnerProfileChange,
  onRefreshLearner,
  darkMode,
  onToggleDarkMode,
  onBackToEntry,
}) => {
  const [activeTab, setActiveTab] = useState<PortalTab>('home');
  const [selectedDay, setSelectedDay] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedModuleId, setSelectedModuleId] = useState<string>(DEFAULT_TRAINING_MODULES[0].id);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [labInitialStation, setLabInitialStation] = useState<LabStationId>('file_text');
  const [trialWelcomeNotice, setTrialWelcomeNotice] = useState<string | null>(null);
  const [pendingSurveys, setPendingSurveys] = useState<TrainingSurvey[]>([]);
  const [completionModalOpen, setCompletionModalOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  const [remoteModules, setRemoteModules] = useState<TrainingModuleRecord[]>([]);
  const [remoteResources, setRemoteResources] = useState<TrainingResourceRecord[]>([]);
  const [remoteExercises, setRemoteExercises] = useState<TrainingExerciseRecord[]>([]);

  const learnerAccess = useMemo(() => evaluateLearnerAccess(learnerProfile), [learnerProfile]);
  const hasTrainingAccess = Boolean(learnerProfile) && learnerAccess.hasAccess;

  // Poll / check blocking surveys published from Admin automatically
  const checkPendingSurveys = useCallback(async () => {
    if (!hasTrainingAccess) {
      setPendingSurveys([]);
      return;
    }
    const list = await fetchPendingSurveysForLearner().catch(() => []);
    setPendingSurveys(list);
  }, [hasTrainingAccess]);

  useEffect(() => {
    void checkPendingSurveys();
    if (!hasTrainingAccess) return;
    const interval = window.setInterval(() => {
      void checkPendingSurveys();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [hasTrainingAccess, checkPendingSurveys]);

  // Show the 5-day trial welcome banner once per login session and auto-hide cleanly
  useEffect(() => {
    if (!learnerProfile || learnerAccess.accessMode !== 'trial_active') {
      return;
    }
    const storageKey = `mv_trial_notice_shown_${learnerProfile.id}`;
    try {
      if (window.sessionStorage.getItem(storageKey)) {
        return;
      }
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }
    setTrialWelcomeNotice(
      `Bienvenue ${learnerProfile.fullName} ! Votre accès automatique de 5 jours (${learnerAccess.remainingLabel} restantes) est activé. Au 5e jour, l’administration validera votre dossier pour continuer.`
    );
    const hideTimer = window.setTimeout(() => {
      setTrialWelcomeNotice(null);
    }, 9000);
    return () => window.clearTimeout(hideTimer);
  }, [learnerProfile, learnerAccess.accessMode, learnerAccess.remainingLabel]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mobileMenuOpen]);

  const loadTrainingData = useCallback(async () => {
    const [mods, ress, exos] = await Promise.all([
      fetchTrainingModules(false).catch(() => []),
      fetchTrainingResources(false).catch(() => []),
      fetchTrainingExercises(false).catch(() => []),
    ]);
    setRemoteModules(mods);
    setRemoteResources(ress);
    setRemoteExercises(exos);
  }, []);

  useEffect(() => {
    void loadTrainingData();
  }, [loadTrainingData]);

  const modules = useMemo(
    () =>
      (remoteModules.length > 0 ? remoteModules : DEFAULT_TRAINING_MODULES)
        .slice()
        .sort((a, b) => a.moduleNumber - b.moduleNumber),
    [remoteModules]
  );
  const resources = useMemo(
    () => (remoteResources.length > 0 ? remoteResources : DEFAULT_TRAINING_RESOURCES),
    [remoteResources]
  );
  const exercises = useMemo(
    () => (remoteExercises.length > 0 ? remoteExercises : DEFAULT_TRAINING_EXERCISES),
    [remoteExercises]
  );

  const dayMeta = TRAINING_DAYS.find((d) => d.dayNumber === selectedDay) || TRAINING_DAYS[0];
  const dayModules = useMemo(
    () =>
      modules
        .filter((m) => m.dayNumber === selectedDay)
        .sort((a, b) => a.moduleNumber - b.moduleNumber),
    [modules, selectedDay]
  );
  const activeModule = useMemo(
    () => modules.find((m) => m.id === selectedModuleId) || modules[0],
    [modules, selectedModuleId]
  );

  const totalModulesCount = modules.length || 18;
  const completedCount = learnerProfile?.completedModules?.length || 0;
  const progressPercent = Math.min(100, Math.round((completedCount / totalModulesCount) * 100));
  const isCourseCompleted = completedCount >= totalModulesCount && totalModulesCount > 0;

  const handleLogoutLearner = () => {
    setSavedLearnerToken(null);
    onLearnerProfileChange(null);
    setPendingSurveys([]);
    setActiveTab('home');
    setMobileMenuOpen(false);
  };

  const trackModuleProgress = async (moduleNumber: number, openCertificateIfDone = false) => {
    const prevCount = learnerProfile?.completedModules?.length || 0;
    const updated = await recordPortalLearnerModuleProgress(moduleNumber).catch(() => null);
    if (updated) {
      onLearnerProfileChange(updated);
      const nextCount = updated.completedModules?.length || 0;
      if (
        openCertificateIfDone &&
        (nextCount >= totalModulesCount || moduleNumber === totalModulesCount)
      ) {
        setCompletionModalOpen(true);
      } else if (
        nextCount >= totalModulesCount &&
        prevCount < totalModulesCount &&
        moduleNumber === totalModulesCount
      ) {
        setCompletionModalOpen(true);
      }
    } else if (openCertificateIfDone) {
      setCompletionModalOpen(true);
    }
  };

  const openDay = (day: 1 | 2 | 3 | 4 | 5) => {
    setSelectedDay(day);
    setActiveTab('days');
    setMobileMenuOpen(false);
    void checkPendingSurveys();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openModule = (modId: string) => {
    const found = modules.find((m) => m.id === modId);
    if (found) {
      if (
        learnerProfile?.allowedModules?.length &&
        !learnerProfile.allowedModules.includes(found.moduleNumber)
      ) {
        return;
      }
      setSelectedDay(found.dayNumber);
      // Do not mark final module completed on simple opening; wait until learner finishes it
      if (found.moduleNumber < totalModulesCount) {
        void trackModuleProgress(found.moduleNumber, false);
      }
    }
    setSelectedModuleId(modId);
    setActiveTab('module');
    setMobileMenuOpen(false);
    void checkPendingSurveys();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLab = (station: LabStationId = 'file_text') => {
    setLabInitialStation(station);
    setActiveTab('lab');
    setMobileMenuOpen(false);
    void checkPendingSurveys();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goTab = (tab: PortalTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    void checkPendingSurveys();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Require immediate learner login / registration or display status screen if 5-day trial ended
  if (!hasTrainingAccess) {
    return (
      <TrainingAuthModal
        open={true}
        inlinePage={true}
        initialMode="register"
        learnerProfile={learnerProfile}
        onClose={() => undefined}
        onBackToEntry={onBackToEntry}
        onAuthenticatedLearner={(enrolled) => {
          onLearnerProfileChange(enrolled);
        }}
        onRefreshLearner={onRefreshLearner}
        onSignOutLearner={handleLogoutLearner}
      />
    );
  }

  return (
    <div className="training-portal min-h-screen w-full max-w-full flex flex-col overflow-x-clip bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100">
      {/* Blocking Admin-Published Survey Modal */}
      <BlockingSurveyModal
        surveys={pendingSurveys}
        onSubmittedSurvey={(surveyId) =>
          setPendingSurveys((prev) => prev.filter((s) => s.id !== surveyId))
        }
      />

      {/* Course Completion Felicitation & Certificate Modal */}
      {learnerProfile && (
        <TrainingCompletionModal
          open={completionModalOpen}
          learner={learnerProfile}
          onClose={() => setCompletionModalOpen(false)}
        />
      )}

      {/* Unified Top Navigation Bar & Global Course Progress Bar — Fixed at Top Without Moving on Scroll */}
      <div className="sticky top-0 z-40 w-full bg-white dark:bg-slate-900 shadow-sm">
        <header className="bg-white dark:bg-slate-900 border-t-[3px] border-t-[#0C4A6E] dark:border-t-[#FACC15] border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-2.5 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={() => goTab('home')}
              className="text-left min-w-0 flex-1 lg:flex-none lg:shrink-0 focus:outline-none flex items-center gap-2"
            >
              <div className="bg-white rounded-md p-0.5 border border-slate-200 shrink-0 shadow-2xs">
                <img
                  src="/src/assets/images/observatory_emblem_1796499444977.jpg"
                  alt="Logo Migration Vigilance"
                  className="h-7 w-7 sm:h-9 sm:w-9 rounded object-cover"
                />
              </div>
              <div className="leading-tight min-w-0 max-w-[165px] sm:max-w-[240px]">
                <span className="font-poppins text-sm sm:text-base font-bold tracking-tight text-[#0C4A6E] dark:text-white block truncate">
                  Migration{' '}
                  <span className="text-[#0369A1] dark:text-[#FACC15]">Vigilance</span>
                </span>
                <p className="mv-eyebrow hidden sm:block font-opensans text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  Espace Apprenant · Formation
                </p>
              </div>
            </button>

            {/* Desktop Navigation (Strict Training Tabs Only) */}
            <nav
              aria-label="Navigation principale de la formation"
              className="hidden lg:flex items-center gap-5 text-[13px] font-poppins"
            >
              {[
                { id: 'home' as PortalTab, label: 'Accueil' },
                { id: 'days' as PortalTab, label: 'Modules' },
                { id: 'lab' as PortalTab, label: 'Laboratoire outils' },
                { id: 'library' as PortalTab, label: 'Fiches & Audios' },
                { id: 'exercises' as PortalTab, label: 'Exercices' },
              ].map((item) => {
                const isCurrent =
                  activeTab === item.id || (activeTab === 'module' && item.id === 'days');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTab(item.id)}
                    className={`relative py-5 whitespace-nowrap shrink-0 transition-colors ${
                      isCurrent
                        ? 'text-[#0C4A6E] dark:text-[#FACC15] font-semibold'
                        : 'text-slate-600 dark:text-slate-300 font-medium hover:text-[#0C4A6E] dark:hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[3px] bg-[#0C4A6E] dark:bg-[#FACC15]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Learner Controls: Name + Header Déconnexion + Theme + 3-Line Menu */}
            <div className="flex items-center gap-1.5 shrink-0 min-w-0">
              {learnerProfile && (
                <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-poppins font-semibold border bg-slate-100 border-slate-200 text-[#0C4A6E] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 min-w-0">
                  <span className="max-w-[140px] lg:max-w-[180px] truncate">
                    {learnerProfile.fullName}
                  </span>
                </div>
              )}

              {learnerProfile && (
                <button
                  type="button"
                  onClick={handleLogoutLearner}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0C4A6E] text-white hover:bg-[#093854] text-[11px] sm:text-xs font-poppins font-semibold transition-colors shrink-0"
                  title="Se déconnecter"
                  aria-label="Se déconnecter"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                  <span className="hidden md:inline">Déconnexion</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1.5 sm:p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                aria-label="Changer de thème"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div className="relative lg:hidden" ref={mobileMenuRef}>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-expanded={mobileMenuOpen}
                  aria-haspopup="menu"
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[#0C4A6E] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Menu"
                >
                  {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>

                {mobileMenuOpen && (
                  <div
                    role="menu"
                    className="fixed left-3 right-3 top-[60px] sm:left-auto sm:right-3 sm:w-72 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain overflow-x-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 p-2 space-y-1 text-xs font-poppins"
                  >
                    {learnerProfile && (
                      <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-[#0C4A6E] dark:text-slate-200 truncate">
                        {learnerProfile.fullName}
                      </div>
                    )}

                    {[
                      { id: 'home' as PortalTab, label: 'Accueil' },
                      { id: 'days' as PortalTab, label: `Modules de formation (1 à ${modules.length})` },
                      { id: 'lab' as PortalTab, label: 'Laboratoire pratique avec les outils' },
                      { id: 'library' as PortalTab, label: 'Fiches pratiques, MP3 & Vidéos MP4' },
                      { id: 'exercises' as PortalTab, label: 'Exercices pratiques & Plan d’action' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => goTab(item.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors break-words ${
                          activeTab === item.id || (activeTab === 'module' && item.id === 'days')
                            ? 'bg-[#0C4A6E] text-white font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}

                    {isCourseCompleted && (
                      <div className="pt-1.5 mt-1 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            setCompletionModalOpen(true);
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-lg font-bold text-[#0C4A6E] bg-[#FACC15] hover:bg-[#EAB308]"
                        >
                          Mon certificat & badge (18/18)
                        </button>
                      </div>
                    )}

                    {/* Logout directly inside the 3-line dropdown drawer */}
                    <div className="pt-1.5 mt-1 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogoutLearner}
                        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg font-semibold bg-[#0C4A6E] text-white hover:bg-[#093854] transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                        <span>Se déconnecter</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Global Course Progress Bar Directly Underneath Header — Fixed Together */}
        <div className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 w-full">
          <div className="max-w-7xl mx-auto px-3 sm:px-5 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 flex-1 min-w-[200px]">
              <span className="mv-eyebrow font-poppins font-bold text-[#0C4A6E] dark:text-slate-200 whitespace-nowrap tabular-nums">
                Progression : {completedCount} / {totalModulesCount} modules ({progressPercent}%)
              </span>
              <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden max-w-md">
                <div
                  className="h-full bg-[#0C4A6E] dark:bg-[#FACC15] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {isCourseCompleted && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCompletionModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FACC15] text-[#0C4A6E] font-poppins font-bold text-[11px] hover:bg-[#EAB308] transition-colors"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>Félicitations · Certificat & Badge</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Welcome Hero Banner on Home Tab (Bleu Océan / Blanc / Jaune) */}
      {activeTab === 'home' && (
        <section
          aria-label="Accueil de la formation Migration Vigilance"
          className="relative w-full max-w-full bg-[#0C4A6E] overflow-hidden border-b border-[#0369A1]"
        >
          <div className="md:hidden w-full bg-[#0C4A6E]">
            <img
              src="/assets/aistudio/images__50__71854c83.jpeg"
              alt="Voyageurs progressant sur une carte avec tracés de mobilité"
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-contain"
            />
          </div>

          <div
            aria-hidden="true"
            className="hidden md:block absolute inset-y-0 right-0 w-[62%] lg:w-[58%] pointer-events-none"
          >
            <img
              src="/assets/aistudio/images__50__71854c83.jpeg"
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-right"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(12, 74, 110, 1) 0%, rgba(12, 74, 110, 0.84) 22%, rgba(12, 74, 110, 0.08) 48%)',
              }}
            />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-12 lg:py-16 flex items-center md:min-h-[380px] lg:min-h-[430px]">
            <div className="w-full max-w-lg lg:max-w-xl min-w-0 space-y-4 sm:space-y-5 text-left">
              <div className="flex items-center gap-3">
                <div className="w-12 h-1 bg-[#FACC15] shrink-0" aria-hidden="true" />
                <span className="font-poppins text-xs sm:text-sm font-bold uppercase tracking-wider text-[#FACC15]">
                  Cours · Migration Vigilance
                </span>
              </div>

              <h1 className="mv-hero-title font-poppins text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-white leading-[1.15] tracking-tight break-words">
                Migration Vigilance
              </h1>

              <p className="mv-hero-subtitle font-opensans text-lg sm:text-xl lg:text-[22px] font-semibold text-white/95 leading-snug break-words">
                S’équiper pour se protéger contre l’exploitation, l’esclavage moderne et les dangers de la migration irrégulière.
              </p>

              <p className="mv-body font-opensans text-xs sm:text-sm text-sky-100 leading-relaxed">
                Dix-huit modules accessibles, résumés audio illustrés, vidéos MP4 et exercices pratiques sur smartphone pour vérifier toute offre avant de s’engager.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openModule(modules[0]?.id || DEFAULT_TRAINING_MODULES[0].id)}
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-md hover:bg-[#EAB308] transition-colors shadow-xs"
                >
                  <span>Commencer la formation</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => openDay(1)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-poppins font-medium border border-white/60 text-white rounded-md hover:bg-white/10 transition-colors"
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Explorer les {modules.length} modules</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-full overflow-x-clip bg-white dark:bg-slate-950">
        {trialWelcomeNotice && (
          <div className="bg-amber-50 dark:bg-slate-900 border-b border-amber-200 dark:border-slate-800 w-full max-w-full">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-opensans text-[#0C4A6E] dark:text-amber-200 min-w-0">
              <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
                <Clock className="w-4 h-4 text-[#0369A1] dark:text-[#FACC15] shrink-0 mt-0.5 sm:mt-0" />
                <span className="min-w-0 break-words">{trialWelcomeNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setTrialWelcomeNotice(null)}
                className="font-semibold underline shrink-0"
              >
                Fermer
              </button>
            </div>
          </div>
        )}

        {/* HOME TAB */}
        {activeTab === 'home' && (
          <div>
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-start">
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2">
                  <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                    Finalité du programme
                  </p>
                  <h2 className="mv-subtitle font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white leading-snug">
                    Ce que chaque participant saura faire à l’issue de la formation
                  </h2>
                </div>
                <ul className="space-y-3.5 font-opensans text-[15px] text-slate-700 dark:text-slate-100">
                  {PROGRAM_OBJECTIVES.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-3 leading-relaxed">
                      <span className="mt-1 w-5 h-5 rounded-full bg-sky-100 dark:bg-sky-900/50 text-[#0C4A6E] dark:text-[#FACC15] flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => openModule(modules[0]?.id || DEFAULT_TRAINING_MODULES[0].id)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-poppins font-semibold bg-[#0C4A6E] text-white rounded-md hover:bg-[#093854] transition-colors"
                  >
                    <span>Commencer le Module 1 maintenant</span>
                    <ArrowRight className="w-4 h-4 text-[#FACC15]" />
                  </button>
                </div>
              </div>

              <aside className="lg:col-span-5 bg-slate-200/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-6 sm:p-7 space-y-4">
                <div className="space-y-1">
                  <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                    Publics concernés
                  </p>
                  <h2 className="mv-subtitle font-poppins text-xl font-bold text-[#0C4A6E] dark:text-white">
                    Un parcours ouvert à tous, sans prérequis technique
                  </h2>
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {TARGET_AUDIENCES.map((aud) => (
                    <div key={aud.label} className="py-3 first:pt-1 last:pb-0">
                      <h3 className="mv-subtitle font-poppins font-semibold text-sm text-[#0C4A6E] dark:text-white">
                        {aud.label}
                      </h3>
                      <p className="mv-body font-opensans text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {aud.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </aside>
            </section>

            <section className="bg-slate-200/80 dark:bg-slate-900/50 border-y border-slate-300 dark:border-slate-800 py-10 sm:py-14">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
                <div className="max-w-2xl space-y-1.5">
                  <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                    Architecture pédagogique
                  </p>
                  <h2 className="mv-subtitle font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white">
                    Les quatre axes de la formation
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {TRAINING_FOUR_AXES.map((axe) => (
                    <div
                      key={axe.number}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2.5"
                    >
                      <span className="font-poppins text-lg font-bold text-[#0369A1] dark:text-[#FACC15] block">
                        {axe.number}.
                      </span>
                      <h3 className="mv-subtitle font-poppins text-base font-bold text-[#0C4A6E] dark:text-white leading-snug">
                        {axe.title}
                      </h3>
                      <p className="mv-body font-opensans text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        {axe.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                    Parcours progressif · Modules 1 à {modules.length}
                  </p>
                  <h2 className="mv-subtitle font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white">
                    Explorer les séquences de formation
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => goTab('library')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline self-start sm:self-auto"
                >
                  <span>Fiches pratiques, MP3 & MP4</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {TRAINING_DAYS.map((day) => {
                  const count = modules.filter((m) => m.dayNumber === day.dayNumber).length;
                  const ill = TRAINING_ILLUSTRATIONS[day.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community;
                  return (
                    <React.Fragment key={day.dayNumber}>
                      <button
                        type="button"
                        onClick={() => openDay(day.dayNumber)}
                        className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0369A1] dark:hover:border-[#FACC15] rounded-lg overflow-hidden flex flex-col justify-between transition-all hover:shadow-sm"
                      >
                        <div>
                          <div className="h-44 overflow-hidden bg-slate-100 dark:bg-slate-800">
                            <img
                              src={ill.src}
                              alt={ill.alt}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                            />
                          </div>
                          <div className="p-5 space-y-2">
                            <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                              {day.label} · {count} module{count > 1 ? 's' : ''} (Modules {day.moduleNumbers[0]} à{' '}
                              {day.moduleNumbers[day.moduleNumbers.length - 1]})
                            </p>
                            <h3 className="mv-subtitle font-poppins text-base sm:text-lg font-bold text-[#0C4A6E] dark:text-white leading-snug">
                              {day.title}
                            </h3>
                            <p className="mv-body font-opensans text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                              {day.summary}
                            </p>
                          </div>
                        </div>
                        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-poppins font-semibold text-[#0C4A6E] dark:text-[#FACC15]">
                          <span>Ouvrir les modules ({day.moduleNumbers.map((n) => `M${n}`).join(', ')})</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>

                      {day.dayNumber === 3 && (
                        <button
                          type="button"
                          onClick={() => openLab('file_text')}
                          className="group text-left bg-[#0C4A6E] text-white border border-[#0369A1] hover:border-[#FACC15] rounded-lg overflow-hidden flex flex-col justify-between transition-all hover:shadow-sm"
                        >
                          <div className="p-6 space-y-3">
                            <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#FACC15]">
                              Juste après les modules sur les outils (M8–M10) · 7 ateliers
                            </p>
                            <h3 className="mv-subtitle font-poppins text-lg sm:text-xl font-bold text-white leading-snug">
                              Laboratoire pratique avec les outils
                            </h3>
                            <p className="mv-body font-opensans text-xs sm:text-[13px] text-sky-100 leading-relaxed">
                              Analysez fichiers, textes ou liens pour repérer les indices et vérifier leur authenticité sur place, testez les faux portails, numéros, e-mails, salaires, décodez les QR codes et ouvrez les registres officiels.
                            </p>
                          </div>
                          <div className="px-6 py-3.5 border-t border-white/15 flex items-center justify-between text-xs font-poppins font-semibold text-[#FACC15]">
                            <span>Ouvrir le laboratoire sur place</span>
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </section>

            <section className="bg-slate-100 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 py-10 sm:py-12">
              <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <h3 className="mv-subtitle font-poppins text-lg font-bold text-[#0C4A6E] dark:text-white">
                      Résumés audio MP3 & vidéos MP4
                    </h3>
                    <p className="mv-body font-opensans text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      Chaque module dispose d’un résumé audio téléchargeable (voix seule en MP3 ou lecteur vidéo complet en MP4) pour une lecture hors ligne sur téléphone ou ordinateur.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => goTab('library')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-poppins font-semibold bg-[#0369A1] text-white rounded-md hover:bg-[#0C4A6E]"
                    >
                      <Headphones className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>Accéder aux {modules.length} audios et vidéos</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* MODULES EXPLORER TAB */}
        {activeTab === 'days' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => goTab('home')}
                className="inline-flex items-center gap-1.5 text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Accueil de la formation</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {TRAINING_DAYS.map((day) => {
                const isSelected = selectedDay === day.dayNumber;
                return (
                  <button
                    key={day.dayNumber}
                    type="button"
                    onClick={() => setSelectedDay(day.dayNumber)}
                    className={`p-3.5 rounded-lg border text-left transition-colors ${
                      isSelected
                        ? 'bg-[#0C4A6E] border-[#0C4A6E] text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-[#0369A1]'
                    }`}
                  >
                    <p
                      className={`mv-eyebrow text-[11px] font-poppins font-semibold ${
                        isSelected ? 'text-[#FACC15]' : 'text-[#0369A1] dark:text-[#FACC15]'
                      }`}
                    >
                      {day.label}
                    </p>
                    <p className="mv-body font-poppins text-xs font-semibold mt-0.5 line-clamp-2">{day.title}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8 p-6 sm:p-8 space-y-2.5">
                <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15]">
                  {dayMeta.label} · {dayMeta.axisName}
                </p>
                <h1 className="mv-title font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white leading-tight">
                  {dayMeta.title}
                </h1>
                <p className="mv-body font-opensans text-sm text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl">
                  {dayMeta.summary}
                </p>
              </div>
              <div className="lg:col-span-4 h-48 lg:h-auto bg-slate-100 dark:bg-slate-800">
                <img
                  src={(TRAINING_ILLUSTRATIONS[dayMeta.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community).src}
                  alt={(TRAINING_ILLUSTRATIONS[dayMeta.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community).alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="space-y-4">
              {dayModules.map((mod) => {
                const modPhoto = TRAINING_ILLUSTRATIONS[mod.illustrationKey] || TRAINING_ILLUSTRATIONS.hero_community;
                const isDone = learnerProfile?.completedModules?.includes(mod.moduleNumber);
                return (
                  <div
                    key={mod.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 hover:border-[#0369A1] dark:hover:border-[#FACC15] transition-colors"
                  >
                    <div className="md:col-span-3 h-40 md:h-auto bg-slate-100 dark:bg-slate-800">
                      <img
                        src={modPhoto.src}
                        alt={modPhoto.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="md:col-span-9 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="space-y-2 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-opensans text-slate-500 dark:text-slate-400">
                          <span className="font-poppins font-bold text-[#0369A1] dark:text-[#FACC15]">
                            Module {mod.moduleNumber}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                            {mod.estimatedMinutes} min
                          </span>
                          {isDone && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                              <Check className="w-3.5 h-3.5" />
                              Consulté
                            </span>
                          )}
                        </div>
                        <h2 className="mv-subtitle font-poppins text-lg sm:text-xl font-bold text-[#0C4A6E] dark:text-white">
                          {mod.title}
                        </h2>
                        <p className="mv-body font-opensans text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          {mod.introduction}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openModule(mod.id)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-poppins font-semibold bg-[#0C4A6E] text-white rounded-md hover:bg-[#093854] shrink-0"
                      >
                        <span>Ouvrir le module {mod.moduleNumber}</span>
                        <ArrowRight className="w-4 h-4 text-[#FACC15]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedDay === 3 && (
              <div className="bg-[#0C4A6E] text-white border border-[#0369A1] rounded-lg p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
                <div className="space-y-1.5 max-w-2xl min-w-0">
                  <p className="mv-eyebrow text-xs font-poppins font-semibold text-[#FACC15]">
                    Suite directe des modules sur les outils (M8, M9, M10) · 7 ateliers pratiques
                  </p>
                  <h2 className="mv-subtitle font-poppins text-xl font-bold text-white">
                    Laboratoire pratique avec les outils
                  </h2>
                  <p className="mv-body font-opensans text-xs sm:text-sm text-sky-100 leading-relaxed">
                    Analysez un fichier, texte ou lien, repérez chaque indice avec recherche directe en ligne, puis testez URL, indicatifs téléphoniques, IA anonymisée, salaires, QR codes et registres légaux.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openLab('file_text')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-md hover:bg-[#EAB308] shrink-0"
                >
                  <span>Ouvrir le laboratoire pratique</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* MODULE READER TAB */}
        {activeTab === 'module' && activeModule && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
            <TrainingModuleReader
              key={activeModule.id}
              module={activeModule}
              allModules={modules}
              resources={resources}
              completedModules={learnerProfile?.completedModules || []}
              onCompleteModule={(num, openCert) => void trackModuleProgress(num, Boolean(openCert))}
              onSelectModule={openModule}
              onBackToDays={(day) => openDay((day as 1 | 2 | 3 | 4 | 5) || selectedDay)}
              onOpenLibrary={() => goTab('library')}
              onOpenLab={(station) => openLab(station)}
              onOpenCertificate={() => setCompletionModalOpen(true)}
            />
          </div>
        )}

        {/* LAB TAB */}
        {activeTab === 'lab' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => goTab('days')}
                className="inline-flex items-center gap-1.5 text-xs font-poppins font-semibold text-[#0369A1] dark:text-[#FACC15] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour aux modules de formation</span>
              </button>
            </div>
            <ToolsPracticeLab
              key={labInitialStation}
              mode="full"
              initialStation={labInitialStation}
            />
          </div>
        )}

        {/* LIBRARY TAB */}
        {activeTab === 'library' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
            <TrainingLibraryView resources={resources} modules={modules} />
          </div>
        )}

        {/* EXERCISES TAB */}
        {activeTab === 'exercises' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
            <TrainingExercisesView exercises={exercises} />
          </div>
        )}
      </main>

      {/* Clean Ocean Blue Footer with Explicit Logout Option */}
      <footer className="bg-[#0C4A6E] text-white py-8 mt-auto border-t border-[#0369A1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="bg-white rounded-lg p-1 shrink-0 shadow-xs">
              <img
                src="/src/assets/images/observatory_emblem_1796499444977.jpg"
                alt="Logo Migration Vigilance"
                className="h-11 w-11 rounded object-cover"
              />
            </div>
            <div className="space-y-1 min-w-0">
              <p className="font-poppins font-semibold text-sm">
                Migration <span className="text-[#FACC15]">Vigilance</span>
              </p>
              <p className="font-opensans text-sky-100 max-w-md">
                S’équiper pour se protéger contre l’exploitation, l’esclavage moderne et les dangers de la migration irrégulière.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLogoutLearner}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FACC15] text-[#0C4A6E] hover:bg-[#EAB308] font-poppins font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
