import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, testConnection } from './firebase';
import {
  ActualiteRecord,
  AdminAccessRequest,
  AgentInvitation,
  AiAnalysisRecord,
  ArchiveRecord,
  AuditLogEntry,
  CustomIndicatorRecord,
  DocumentRecord,
  DossierRecord,
  InternalNotification,
  LearnerEnrollment,
  MigrationProcedure,
  MigrationReport,
  ModuleId,
  OrganizationRecord,
  SurveyResponseRecord,
  SuspiciousContent,
  SystemSettings,
  TrainingExerciseRecord,
  TrainingModuleRecord,
  TrainingResourceRecord,
  TrainingSurvey,
  UserProfile,
  VerificationCase,
} from './types/domain';
import {
  createDossierRecord,
  fetchActualitesList,
  fetchAgentsList,
  fetchArchivesList,
  fetchAuditLogs,
  fetchCollectionList,
  fetchCustomIndicators,
  fetchDocuments,
  fetchDossiersList,
  fetchInvitations,
  fetchNotifications,
  fetchReports,
  fetchSystemSettings,
  fetchTrainingExercises,
  fetchTrainingModules,
  fetchTrainingResources,
  fetchVerificationCases,
  markNotificationRead,
  resolveOrActivateAgentProfile,
  updateActualiteRecord,
  updateGenericRecord,
  writeAuditLog,
} from './services/firestoreService';
import {
  DEFAULT_TRAINING_EXERCISES,
  DEFAULT_TRAINING_MODULES,
  DEFAULT_TRAINING_RESOURCES,
} from './data/trainingCatalog';
import {
  fetchPortalAdminLearners,
  fetchPortalAdminRequests,
  fetchPortalAdminSurveys,
  PortalAdminCodeSession,
  restoreAdminCodeSession,
  restoreLearnerSession,
  setSavedAdminCodeToken,
  updatePortalAdminLearnerStatus,
} from './services/portalApi';
import { canAccessModule, ROLE_DEFINITIONS } from './services/rbac';
import { AppShell } from './components/AppShell';
import { PortalEntryView } from './components/PortalEntryView';
import { ToastRibbon } from './components/ToastRibbon';

const LoginView = lazy(() =>
  import('./components/LoginView').then((m) => ({ default: m.LoginView }))
);
const DashboardModule = lazy(() =>
  import('./modules/DashboardModule').then((m) => ({ default: m.DashboardModule }))
);
const DossierCenterModule = lazy(() =>
  import('./modules/DossierCenterModule').then((m) => ({ default: m.DossierCenterModule }))
);
const ReportingModule = lazy(() =>
  import('./modules/ReportingModule').then((m) => ({ default: m.ReportingModule }))
);
const ArchivesModule = lazy(() =>
  import('./modules/ArchivesModule').then((m) => ({ default: m.ArchivesModule }))
);
const ActualitesModule = lazy(() =>
  import('./modules/ActualitesModule').then((m) => ({ default: m.ActualitesModule }))
);
const AiAssistantModule = lazy(() =>
  import('./modules/AiAssistantModule').then((m) => ({ default: m.AiAssistantModule }))
);
const GovernanceModule = lazy(() =>
  import('./modules/GovernanceModule').then((m) => ({ default: m.GovernanceModule }))
);
const SystemPresentationModule = lazy(() =>
  import('./modules/SystemPresentationModule').then((m) => ({
    default: m.SystemPresentationModule,
  }))
);
const TrainingPortal = lazy(() =>
  import('./components/TrainingPortal').then((m) => ({ default: m.TrainingPortal }))
);
const LearnerManagementPanel = lazy(() =>
  import('./components/admin/LearnerManagementPanel').then((m) => ({
    default: m.LearnerManagementPanel,
  }))
);
const AdminRequestsPanel = lazy(() =>
  import('./components/admin/AdminRequestsPanel').then((m) => ({
    default: m.AdminRequestsPanel,
  }))
);
const SurveyManagementPanel = lazy(() =>
  import('./components/admin/SurveyManagementPanel').then((m) => ({
    default: m.SurveyManagementPanel,
  }))
);
const TrainingTrainerAdminView = lazy(() =>
  import('./components/training/TrainingTrainerAdminView').then((m) => ({
    default: m.TrainingTrainerAdminView,
  }))
);

function ModuleSuspenseFallback() {
  return (
    <div className="min-h-[45vh] w-full flex flex-col items-center justify-center gap-3 p-6 text-slate-600 dark:text-slate-300">
      <div className="w-7 h-7 border-2 border-[#0C4A6E] dark:border-[#FACC15] border-t-transparent rounded-full animate-spin" />
      <p className="text-xs sm:text-sm font-medium">Chargement de Migration Vigilance...</p>
    </div>
  );
}

type AppSurface = 'entry' | 'training' | 'admin';

function detectInitialSurface(): AppSurface {
  if (typeof window === 'undefined') return 'entry';
  const search = window.location.search.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (
    search.includes('mode=observatoire') ||
    search.includes('mode=admin') ||
    hash.includes('observatoire') ||
    hash.includes('admin')
  ) {
    return 'admin';
  }
  if (search.includes('mode=formation') || hash.includes('formation')) {
    return 'training';
  }
  return 'entry';
}

export default function App() {
  const [appSurface, setAppSurface] = useState<AppSurface>(detectInitialSurface);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminCodeSession, setAdminCodeSession] = useState<PortalAdminCodeSession | null>(null);
  const [deniedReason, setDeniedReason] = useState<string | undefined>(undefined);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const [activeModule, setActiveModule] = useState<ModuleId>('learner_analytics');
  const [selectedDossierId, setSelectedDossierId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [darkMode, setDarkMode] = useState(false);

  // Core Observatory Collections (Firestore)
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [archives, setArchives] = useState<ArchiveRecord[]>([]);
  const [actualites, setActualites] = useState<ActualiteRecord[]>([]);
  const [customIndicators, setCustomIndicators] = useState<CustomIndicatorRecord[]>([]);
  const [agents, setAgents] = useState<UserProfile[]>([]);
  const [invitations, setInvitations] = useState<AgentInvitation[]>([]);
  const [procedures, setProcedures] = useState<MigrationProcedure[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [aiAnalyses, setAiAnalyses] = useState<AiAnalysisRecord[]>([]);
  const [notifications, setNotifications] = useState<InternalNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [legacyReports, setLegacyReports] = useState<MigrationReport[]>([]);
  const [legacyCases, setLegacyCases] = useState<VerificationCase[]>([]);
  const [legacyDocuments, setLegacyDocuments] = useState<DocumentRecord[]>([]);
  const [legacyWatch, setLegacyWatch] = useState<SuspiciousContent[]>([]);

  // Training Catalog for Admin Content Editor
  const [adminTrainingModules, setAdminTrainingModules] = useState<TrainingModuleRecord[]>(
    DEFAULT_TRAINING_MODULES
  );
  const [adminTrainingResources, setAdminTrainingResources] = useState<TrainingResourceRecord[]>(
    DEFAULT_TRAINING_RESOURCES
  );
  const [adminTrainingExercises, setAdminTrainingExercises] = useState<TrainingExerciseRecord[]>(
    DEFAULT_TRAINING_EXERCISES
  );

  // Portal SQLite Collections (Learners, Admin Requests, Surveys)
  const [learnerProfile, setLearnerProfile] = useState<LearnerEnrollment | null>(null);
  const [learners, setLearners] = useState<LearnerEnrollment[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminAccessRequest[]>([]);
  const [surveys, setSurveys] = useState<TrainingSurvey[]>([]);
  const [surveyResponses, setSurveyResponses] = useState<SurveyResponseRecord[]>([]);

  const inactivityTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const switchSurface = useCallback((next: AppSurface) => {
    setAppSurface(next);
    if (typeof window !== 'undefined') {
      const targetHash = next === 'training' ? '#/formation' : next === 'admin' ? '#/admin' : '#/';
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    }
  }, []);

  const loadPortalAdminData = useCallback(async () => {
    try {
      const [learnersList, requestsList, surveyData] = await Promise.all([
        fetchPortalAdminLearners().catch(() => []),
        fetchPortalAdminRequests().catch(() => []),
        fetchPortalAdminSurveys().catch(() => ({ surveys: [], responses: [] })),
      ]);
      setLearners(learnersList);
      setAdminRequests(requestsList);
      setSurveys(surveyData.surveys);
      setSurveyResponses(surveyData.responses);
    } catch {
      // handled per-panel
    }
  }, []);

  const loadAdminTrainingCatalog = useCallback(async () => {
    try {
      const [mods, ress, exos] = await Promise.all([
        fetchTrainingModules().catch(() => []),
        fetchTrainingResources().catch(() => []),
        fetchTrainingExercises().catch(() => []),
      ]);
      if (mods.length > 0) setAdminTrainingModules(mods);
      if (ress.length > 0) setAdminTrainingResources(ress);
      if (exos.length > 0) setAdminTrainingExercises(exos);
    } catch {
      // keep default catalog fallback
    }
  }, []);

  const loadObservatoryData = useCallback(async (activeProfile: UserProfile) => {
    setDataLoading(true);
    try {
      const role = activeProfile.role;
      const uid = activeProfile.uid;

      const [
        dossiersData,
        archivesData,
        actualitesData,
        customIndData,
        agentsData,
        procsData,
        orgsData,
        aiData,
        notifsData,
        logsData,
        invData,
        settingsData,
        reportsData,
        casesData,
        docsData,
        watchData,
      ] = await Promise.all([
        fetchDossiersList(),
        fetchArchivesList(),
        fetchActualitesList(),
        fetchCustomIndicators(),
        fetchAgentsList(),
        fetchCollectionList<MigrationProcedure>('migrationProcedures'),
        fetchCollectionList<OrganizationRecord>('organizations'),
        canAccessModule(role, 'assistant_ia')
          ? fetchCollectionList<AiAnalysisRecord>('aiAnalyses')
          : Promise.resolve([]),
        fetchNotifications(role, uid),
        fetchAuditLogs(role, uid),
        role === 'super_admin' ? fetchInvitations() : Promise.resolve([]),
        fetchSystemSettings(),
        fetchReports(role, uid).catch(() => []),
        fetchVerificationCases(role, uid).catch(() => []),
        fetchDocuments(role, uid).catch(() => []),
        fetchCollectionList<SuspiciousContent>('suspiciousContents').catch(() => []),
      ]);

      setDossiers(dossiersData);
      setArchives(archivesData);
      setActualites(actualitesData);
      setCustomIndicators(customIndData);
      setAgents(agentsData);
      setProcedures(procsData);
      setOrganizations(orgsData);
      setAiAnalyses(aiData);
      setNotifications(notifsData);
      setAuditLogs(logsData);
      setInvitations(invData);
      setSettings(settingsData);
      setLegacyReports(reportsData);
      setLegacyCases(casesData);
      setLegacyDocuments(docsData);
      setLegacyWatch(watchData);
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshLearnerSession = useCallback(async () => {
    const found = await restoreLearnerSession().catch(() => null);
    setLearnerProfile(found);
    return found;
  }, []);

  const hydrateSession = useCallback(
    async (user: User | null) => {
      if (!user) {
        setProfile(null);
        setDeniedReason(undefined);
        setUnverifiedEmail(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      setDeniedReason(undefined);
      setUnverifiedEmail(user.emailVerified ? null : user.email || null);

      try {
        await testConnection();
        const resolved = await resolveOrActivateAgentProfile();
        if (!resolved.profile || resolved.deniedReason) {
          setProfile(null);
          setDeniedReason(resolved.deniedReason);
          return;
        }

        setProfile(resolved.profile);
        await writeAuditLog({
          actionType: 'CONNEXION_SESSION',
          targetCollection: 'users',
          targetId: resolved.profile.uid,
          targetLabel: user.email || resolved.profile.displayName,
          userRole: resolved.profile.role,
          userName: resolved.profile.displayName,
        });
        await Promise.all([
          loadObservatoryData(resolved.profile),
          loadPortalAdminData(),
          loadAdminTrainingCatalog(),
        ]);
      } catch (err) {
        setProfile(null);
        setDeniedReason(
          err instanceof Error
            ? err.message
            : 'Impossible d’initialiser votre session administrateur.'
        );
      } finally {
        setAuthLoading(false);
      }
    },
    [loadObservatoryData, loadPortalAdminData, loadAdminTrainingCatalog]
  );

  // Restore passwordless learner session and 6-digit admin session on startup
  useEffect(() => {
    void refreshLearnerSession();
    void restoreAdminCodeSession().then((codeAdmin) => {
      if (codeAdmin) {
        setAdminCodeSession(codeAdmin);
        void loadPortalAdminData();
        void loadAdminTrainingCatalog();
      }
    });
  }, [refreshLearnerSession, loadPortalAdminData, loadAdminTrainingCatalog]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      void hydrateSession(user);
    });
    return () => unsub();
  }, [hydrateSession]);

  const activeAdminProfile: UserProfile | null = useMemo(() => {
    if (profile) return profile;
    if (adminCodeSession) {
      return {
        id: adminCodeSession.id,
        uid: adminCodeSession.id,
        email: adminCodeSession.email,
        displayName: adminCodeSession.fullName,
        role: adminCodeSession.role,
        unit: 'Administration Migration Vigilance',
        status: 'active',
        permissions: ROLE_DEFINITIONS[adminCodeSession.role]?.permissions || [],
      };
    }
    return null;
  }, [profile, adminCodeSession]);

  const pendingLearners = useMemo(
    () => learners.filter((l) => l.status === 'pending'),
    [learners]
  );
  const pendingAdminRequestsCount = useMemo(
    () => adminRequests.filter((r) => r.status === 'pending').length,
    [adminRequests]
  );

  const handleSignOutAdmin = useCallback(async () => {
    if (profile) {
      await writeAuditLog({
        actionType: 'DECONNEXION_SECURISEE',
        targetCollection: 'users',
        targetId: profile.uid,
        targetLabel: profile.displayName,
        userRole: profile.role,
        userName: profile.displayName,
      }).catch(() => undefined);
    }
    setSavedAdminCodeToken(null);
    setAdminCodeSession(null);
    if (auth.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    switchSurface('entry');
  }, [profile, switchSurface]);

  // Automatic inactivity timeout for Admin workspace
  useEffect(() => {
    if (!activeAdminProfile || appSurface !== 'admin') return;
    const timeoutMs = Math.max(5, settings?.sessionTimeoutMinutes || 60) * 60 * 1000;

    const resetTimer = () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = window.setTimeout(() => {
        void handleSignOutAdmin();
      }, timeoutMs);
    };

    resetTimer();
    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (inactivityTimerRef.current) window.clearTimeout(inactivityTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [activeAdminProfile, appSurface, settings?.sessionTimeoutMinutes, handleSignOutAdmin]);

  const handleRefreshAllAdmin = useCallback(async () => {
    await loadPortalAdminData();
    await loadAdminTrainingCatalog();
    if (profile) {
      await loadObservatoryData(profile);
    }
  }, [loadPortalAdminData, loadAdminTrainingCatalog, profile, loadObservatoryData]);

  // Cross-module Action: Actualite -> Dossier
  const handleCreateDossierFromNews = async (item: ActualiteRecord) => {
    if (!profile) return;
    const dDate = item.publishedDate || new Date().toISOString().slice(0, 10);
    const parsed = new Date(dDate);
    const res = await createDossierRecord(
      {
        title: `[Actualité — ${item.topic}] ${item.title}`,
        category: item.suggestedCategory,
        indicatorIds: [],
        indicatorLabels: [],
        contentTypes: ['publication_annonce', 'site_internet'],
        originCountry: item.country || 'International',
        destinationCountry: 'À préciser',
        ageGroup: 'Non précisé',
        dossierDate: dDate,
        year: Number.isNaN(parsed.getFullYear()) ? new Date().getFullYear() : parsed.getFullYear(),
        month: Number.isNaN(parsed.getMonth()) ? new Date().getMonth() + 1 : parsed.getMonth() + 1,
        organizationName: item.sourceName,
        assignedAgentId: profile.uid,
        assignedAgentName: profile.displayName,
        primaryUrl: item.sourceUrl !== 'https://' ? item.sourceUrl : undefined,
        rawTextContent: `${item.title}\nSource : ${item.sourceName}\n\n${item.summary}`,
      },
      profile
    );
    await updateActualiteRecord(
      item.id,
      { linkedDossierId: res.id, linkedDossierNumber: res.dossierNumber },
      profile
    );
    await handleRefreshAllAdmin();
    setSelectedDossierId(res.id);
    setBannerMessage(`Dossier ${res.dossierNumber} créé depuis le Journal d’actualités.`);
    setActiveModule('dossiers');
  };

  const handleCreateDossierFromLegacyWatch = async (item: SuspiciousContent) => {
    if (!profile) return;
    const dDate = item.publishedDate || new Date().toISOString().slice(0, 10);
    const parsed = new Date(dDate);
    const res = await createDossierRecord(
      {
        title: `[Veille — ${item.platform}] ${item.title}`,
        category: 'migration_irreguliere_tentative',
        indicatorIds: [],
        indicatorLabels: [],
        contentTypes: ['publication_annonce', 'profil_reseau_social'],
        originCountry: 'Côte d’Ivoire',
        destinationCountry: 'À préciser',
        ageGroup: 'Non précisé',
        dossierDate: dDate,
        year: Number.isNaN(parsed.getFullYear()) ? new Date().getFullYear() : parsed.getFullYear(),
        month: Number.isNaN(parsed.getMonth()) ? new Date().getMonth() + 1 : parsed.getMonth() + 1,
        organizationName: item.mentionedAccounts || undefined,
        assignedAgentId: profile.uid,
        assignedAgentName: profile.displayName,
        primaryUrl: item.url,
        socialProfiles: item.mentionedAccounts,
        rawTextContent: `${item.title}\nPlateforme : ${item.platform}\n${item.analyticalNotes || ''}`,
      },
      profile
    );
    await updateGenericRecord(
      'suspiciousContents',
      item.id,
      { status: 'transmis_fact_checking', linkedCaseId: res.id },
      profile,
      'VEILLE_VERS_DOSSIER'
    );
    await handleRefreshAllAdmin();
    setSelectedDossierId(res.id);
    setBannerMessage(`Dossier ${res.dossierNumber} ouvert à partir de la veille antérieure.`);
    setActiveModule('dossiers');
  };

  const handleValidateLearnerFromBell = useCallback(
    async (learner: LearnerEnrollment) => {
      try {
        await updatePortalAdminLearnerStatus(learner.id, 'approved');
        await loadPortalAdminData();
        setBannerMessage(`Inscription validée pour ${learner.fullName}.`);
      } catch (err) {
        setBannerMessage(
          err instanceof Error ? err.message : 'Validation impossible avant le 5e jour.'
        );
      }
    },
    [loadPortalAdminData]
  );

  const handleRejectLearnerFromBell = useCallback(
    async (learner: LearnerEnrollment) => {
      try {
        await updatePortalAdminLearnerStatus(learner.id, 'rejected', {
          removalReason: 'Demande annulée par l’administration.',
        });
        await loadPortalAdminData();
        setBannerMessage(`Demande annulée pour ${learner.fullName}.`);
      } catch (err) {
        setBannerMessage(err instanceof Error ? err.message : 'Action impossible.');
      }
    },
    [loadPortalAdminData]
  );

  // 1. PORTAL ENTRY SCREEN (2 options: Espace formation / Espace admin)
  if (appSurface === 'entry') {
    return (
      <PortalEntryView
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onSelectTraining={() => switchSurface('training')}
        onSelectAdmin={() => switchSurface('admin')}
      />
    );
  }

  // 2. ESPACE FORMATION (Strict isolation: zero Admin UI inside)
  if (appSurface === 'training') {
    return (
      <div className="min-h-screen w-full max-w-full overflow-x-clip">
        <ToastRibbon message={bannerMessage} onDismiss={() => setBannerMessage(null)} />
        <Suspense fallback={<ModuleSuspenseFallback />}>
          <TrainingPortal
            learnerProfile={learnerProfile}
            onLearnerProfileChange={setLearnerProfile}
            onRefreshLearner={refreshLearnerSession}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onBackToEntry={() => switchSurface('entry')}
          />
        </Suspense>
      </div>
    );
  }

  // 3. ESPACE ADMIN
  if (authLoading && !adminCodeSession) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 gap-3 p-6">
        <div className="w-8 h-8 border-2 border-sky-700 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">Vérification de session administrateur...</p>
      </div>
    );
  }

  if (!activeAdminProfile) {
    return (
      <Suspense fallback={<ModuleSuspenseFallback />}>
        <LoginView
          deniedReason={deniedReason}
          unverifiedUserEmail={unverifiedEmail}
          onRefreshSession={async () => {
            if (auth.currentUser) {
              await auth.currentUser.reload();
              await hydrateSession(auth.currentUser);
            }
          }}
          onAdminCodeAuthenticated={async (adminReq) => {
            setAdminCodeSession({
              id: adminReq.id,
              email: adminReq.email,
              fullName: adminReq.fullName,
              role: adminReq.role,
            });
            setActiveModule('learner_analytics');
            await Promise.all([loadPortalAdminData(), loadAdminTrainingCatalog()]);
          }}
          onBackToEntry={() => switchSurface('entry')}
          onOpenTraining={() => switchSurface('training')}
        />
      </Suspense>
    );
  }

  const effectiveModule: ModuleId = canAccessModule(activeAdminProfile.role, activeModule)
    ? activeModule
    : 'learner_analytics';

  const requiresFirebaseNotice =
    !firebaseUser &&
    (effectiveModule === 'dossiers' ||
      effectiveModule === 'rapports' ||
      effectiveModule === 'archives' ||
      effectiveModule === 'actualites' ||
      effectiveModule === 'assistant_ia' ||
      effectiveModule === 'agents_roles' ||
      effectiveModule === 'audit_logs' ||
      effectiveModule === 'settings');

  return (
    <AppShell
      profile={activeAdminProfile}
      activeModule={effectiveModule}
      onSelectModule={(m) => {
        setBannerMessage(null);
        setActiveModule(m);
      }}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      notifications={notifications}
      onMarkNotificationRead={async (id) => {
        if (!firebaseUser) return;
        await markNotificationRead(id);
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      }}
      pendingLearners={pendingLearners}
      pendingAdminRequestsCount={pendingAdminRequestsCount}
      onValidateLearner={handleValidateLearnerFromBell}
      onRejectLearner={handleRejectLearnerFromBell}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      onBackToEntry={() => switchSurface('entry')}
      onSignOut={() => void handleSignOutAdmin()}
    >
      <ToastRibbon message={bannerMessage} onDismiss={() => setBannerMessage(null)} />

      {dataLoading && (
        <div className="text-xs text-slate-500">Synchronisation des données en cours...</div>
      )}

      {requiresFirebaseNotice && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          Vous êtes connecté avec votre code à 6 chiffres. Les modules de gestion des apprenants, validations, sondages et extraction de cours sont pleinement actifs ; l’écriture directe dans les dossiers Firestore de l’Observatoire nécessite une authentification Google super-administrateur.
        </div>
      )}

      <Suspense fallback={<ModuleSuspenseFallback />}>
        {effectiveModule === 'learner_analytics' && (
          <LearnerManagementPanel learners={learners} onRefresh={loadPortalAdminData} />
        )}

        {effectiveModule === 'access_requests' && (
          <AdminRequestsPanel
            learners={learners}
            adminRequests={adminRequests}
            onRefreshAll={loadPortalAdminData}
          />
        )}

        {effectiveModule === 'surveys' && (
          <SurveyManagementPanel
            surveys={surveys}
            responses={surveyResponses}
            onRefresh={loadPortalAdminData}
          />
        )}

        {effectiveModule === 'training_contents' && (
          <TrainingTrainerAdminView
            currentUser={activeAdminProfile}
            modules={adminTrainingModules}
            resources={adminTrainingResources}
            exercises={adminTrainingExercises}
            onRefresh={loadAdminTrainingCatalog}
            onRequestAgentLogin={() => {}}
          />
        )}

        {effectiveModule === 'presentation' && <SystemPresentationModule />}

        {effectiveModule === 'dashboard' && (
          <DashboardModule dossiers={dossiers} onNavigate={setActiveModule} />
        )}

        {effectiveModule === 'dossiers' && (
          <DossierCenterModule
            dossiers={dossiers}
            customIndicators={customIndicators}
            agents={agents}
            currentUser={activeAdminProfile}
            globalSearch={globalSearch}
            selectedDossierId={selectedDossierId}
            onSelectDossierId={setSelectedDossierId}
            legacyReports={legacyReports}
            legacyCases={legacyCases}
            legacyDocuments={legacyDocuments}
            onRefresh={handleRefreshAllAdmin}
          />
        )}

        {effectiveModule === 'rapports' && (
          <ReportingModule
            dossiers={dossiers}
            currentUser={activeAdminProfile}
            globalSearch={globalSearch}
          />
        )}

        {effectiveModule === 'archives' && (
          <ArchivesModule
            archives={archives}
            dossiers={dossiers}
            legacyDocuments={legacyDocuments}
            legacyReports={legacyReports}
            legacyCases={legacyCases}
            globalSearch={globalSearch}
            onOpenDossier={(id) => {
              setSelectedDossierId(id);
              setActiveModule('dossiers');
            }}
          />
        )}

        {effectiveModule === 'actualites' && (
          <ActualitesModule
            actualites={actualites}
            legacyWatchContents={legacyWatch}
            currentUser={activeAdminProfile}
            globalSearch={globalSearch}
            onRefresh={handleRefreshAllAdmin}
            onCreateDossierFromNews={handleCreateDossierFromNews}
            onCreateDossierFromLegacyWatch={handleCreateDossierFromLegacyWatch}
          />
        )}

        {effectiveModule === 'assistant_ia' && (
          <AiAssistantModule
            analyses={aiAnalyses}
            procedures={procedures}
            organizations={organizations}
            dossiers={dossiers}
            currentUser={activeAdminProfile}
            onRefresh={handleRefreshAllAdmin}
          />
        )}

        {(effectiveModule === 'agents_roles' ||
          effectiveModule === 'audit_logs' ||
          effectiveModule === 'settings') && (
          <GovernanceModule
            mode={effectiveModule}
            agents={agents}
            invitations={invitations}
            auditLogs={auditLogs}
            settings={settings}
            currentUser={activeAdminProfile}
            globalSearch={globalSearch}
            onRefresh={handleRefreshAllAdmin}
          />
        )}
      </Suspense>
    </AppShell>
  );
}
