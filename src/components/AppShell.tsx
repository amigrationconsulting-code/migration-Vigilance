import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  BarChart3,
  Archive,
  Newspaper,
  Bot,
  Users,
  History,
  Settings,
  Bell,
  Search,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  GraduationCap,
  Landmark,
  UserCheck,
  UserX,
  ClipboardList,
  ArrowLeft,
} from 'lucide-react';
import { InternalNotification, LearnerEnrollment, ModuleId, UserProfile } from '../types/domain';
import { canAccessModule, ROLE_DEFINITIONS } from '../services/rbac';
import { evaluateLearnerAccess } from '../utils/learnerAccess';

export interface NavItemConfig {
  id: ModuleId;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const TRAINING_ADMIN_ITEMS: NavItemConfig[] = [
  { id: 'learner_analytics', label: 'Data Analyse Apprenants', section: 'Formation & Suivi', icon: BarChart3 },
  { id: 'access_requests', label: 'Demandes & Validations', section: 'Formation & Suivi', icon: UserCheck },
  { id: 'surveys', label: 'Formulaires & Opinions', section: 'Formation & Suivi', icon: ClipboardList },
  { id: 'training_contents', label: 'Contenus de Formation', section: 'Formation & Suivi', icon: GraduationCap },
];

export const OBSERVATORY_ITEMS: NavItemConfig[] = [
  { id: 'presentation', label: 'Présentation du dispositif', section: 'Dispositif Observatoire', icon: Landmark },
  { id: 'dashboard', label: 'Tableau de bord', section: 'Dispositif Observatoire', icon: LayoutDashboard },
  { id: 'dossiers', label: 'Centre d’analyse', section: 'Dispositif Observatoire', icon: FolderKanban },
  { id: 'rapports', label: 'Rapports & statistiques', section: 'Dispositif Observatoire', icon: BarChart3 },
  { id: 'archives', label: 'Archives', section: 'Dispositif Observatoire', icon: Archive },
  { id: 'actualites', label: 'Journal d’actualités', section: 'Dispositif Observatoire', icon: Newspaper },
  { id: 'assistant_ia', label: 'Assistant IA', section: 'Dispositif Observatoire', icon: Bot },
];

const GOVERNANCE_ITEMS: NavItemConfig[] = [
  { id: 'agents_roles', label: 'Agents & Rôles', section: 'Gouvernance', icon: Users },
  { id: 'audit_logs', label: 'Journal d’audit', section: 'Gouvernance', icon: History },
  { id: 'settings', label: 'Paramètres', section: 'Gouvernance', icon: Settings },
];

interface AppShellProps {
  profile: UserProfile;
  activeModule: ModuleId;
  onSelectModule: (m: ModuleId) => void;
  globalSearch: string;
  onGlobalSearchChange: (v: string) => void;
  notifications: InternalNotification[];
  onMarkNotificationRead: (id: string) => void;
  pendingLearners?: LearnerEnrollment[];
  pendingAdminRequestsCount?: number;
  onValidateLearner?: (learner: LearnerEnrollment) => Promise<void>;
  onRejectLearner?: (learner: LearnerEnrollment) => Promise<void>;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBackToEntry?: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  profile,
  activeModule,
  onSelectModule,
  globalSearch,
  onGlobalSearchChange,
  notifications,
  onMarkNotificationRead,
  pendingLearners = [],
  pendingAdminRequestsCount = 0,
  onValidateLearner,
  onRejectLearner,
  darkMode,
  onToggleDarkMode,
  onBackToEntry,
  onSignOut,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [notifOpen]);

  const visibleTrainingAdmin = TRAINING_ADMIN_ITEMS.filter((item) =>
    canAccessModule(profile.role, item.id)
  );
  const visibleObservatory = OBSERVATORY_ITEMS.filter((item) =>
    canAccessModule(profile.role, item.id)
  );
  const visibleGovernance = GOVERNANCE_ITEMS.filter((item) =>
    canAccessModule(profile.role, item.id)
  );

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const totalPendingRequests = pendingLearners.length + pendingAdminRequestsCount;
  const totalBadgeCount = unreadNotifs + totalPendingRequests;
  const currentNav = [...TRAINING_ADMIN_ITEMS, ...OBSERVATORY_ITEMS, ...GOVERNANCE_ITEMS].find(
    (n) => n.id === activeModule
  );
  const roleLabel = ROLE_DEFINITIONS[profile.role]?.label || profile.role;

  const renderNavGroup = (heading: string, items: NavItemConfig[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
          {heading}
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectModule(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-left ${
                active
                  ? 'bg-[#FACC15] text-[#0C4A6E] font-bold'
                  : 'text-sky-100 hover:bg-[#0369A1] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'access_requests' && totalPendingRequests > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full font-bold text-[10px] leading-none shrink-0 ${
                    active ? 'bg-[#0C4A6E] text-[#FACC15]' : 'bg-[#FACC15] text-[#0C4A6E]'
                  }`}
                >
                  {totalPendingRequests}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar / 3-Line Menu Drawer (Bleu Océan / Blanc / Jaune) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 shrink-0 bg-[#0C4A6E] text-white flex flex-col border-r border-[#0369A1] transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#0369A1]/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/src/assets/images/observatory_emblem_1796499444977.jpg"
              alt="Logo Migration Vigilance"
              className="h-9 w-9 rounded bg-white p-0.5 object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-tight text-white truncate">
                MIGRATION <span className="text-[#FACC15]">VIGILANCE</span>
              </p>
              <p className="text-[11px] text-sky-200 truncate">Espace Admin & Pilotage</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-sky-200 hover:text-white"
            aria-label="Fermer le menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-4">
          {renderNavGroup('Formation, Suivi & Opinions', visibleTrainingAdmin)}
          {renderNavGroup('Dispositif Observatoire', visibleObservatory)}
          {renderNavGroup('Gouvernance & Sécurité', visibleGovernance)}
        </nav>

        <div className="p-3 border-t border-[#0369A1]/70 space-y-2 shrink-0">
          <div className="px-2 py-1">
            <p className="text-xs font-medium text-white truncate">{profile.displayName}</p>
            <p className="text-[11px] text-sky-200 truncate">{roleLabel}</p>
          </div>
          {onBackToEntry && (
            <button
              type="button"
              onClick={() => {
                onBackToEntry();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-sky-100 hover:text-white hover:bg-[#0369A1] rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Accueil plateforme</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onSignOut();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#0C4A6E] bg-[#FACC15] hover:bg-[#EAB308] rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-t-[3px] border-t-[#0C4A6E] border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shrink-0"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                <span className="hidden sm:inline truncate">{currentNav?.section || 'Espace Admin'}</span>
                <span className="hidden sm:inline" aria-hidden="true">/</span>
                <span className="text-[#0C4A6E] dark:text-[#FACC15] font-semibold truncate">
                  {currentNav?.label || 'Data Analyse Apprenants'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="relative hidden md:block w-56 lg:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                placeholder="Rechercher dossier, pays, entité..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
              />
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
              title={darkMode ? 'Mode clair' : 'Mode sombre'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notifications internes et demandes"
              >
                <Bell className="w-4 h-4" />
                {totalBadgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-[#0C4A6E] text-[#FACC15] text-[10px] font-mono font-bold flex items-center justify-center">
                    {totalBadgeCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed left-3 right-3 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5.5rem)] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">Notifications & demandes</span>
                    <span className="text-xs text-slate-500 tabular-nums shrink-0">{totalBadgeCount}</span>
                  </div>
                  <div className="overflow-y-auto overscroll-contain overflow-x-hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {pendingAdminRequestsCount > 0 && (
                      <div className="bg-sky-50 dark:bg-sky-950/40 p-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0C4A6E] dark:text-sky-200">
                          {pendingAdminRequestsCount} demande(s) d’accès Admin en attente
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectModule('access_requests');
                            setNotifOpen(false);
                          }}
                          className="text-xs font-bold text-[#0369A1] dark:text-[#FACC15] underline shrink-0"
                        >
                          Examiner →
                        </button>
                      </div>
                    )}

                    {pendingLearners.length > 0 && (
                      <div className="bg-slate-50 dark:bg-slate-950 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            Inscriptions apprenants ({pendingLearners.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectModule('access_requests');
                              setNotifOpen(false);
                            }}
                            className="text-[11px] font-semibold text-[#0369A1] dark:text-[#FACC15] underline shrink-0"
                          >
                            Tout gérer →
                          </button>
                        </div>
                        <div className="space-y-2">
                          {pendingLearners.slice(0, 6).map((l) => {
                            const access = evaluateLearnerAccess(l);
                            return (
                              <div
                                key={l.id}
                                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {l.fullName}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {[l.email, l.phone].filter(Boolean).join(' · ') || 'Nouvel inscrit'}
                                  </p>
                                  <p
                                    className={`text-[10px] font-semibold mt-0.5 ${
                                      access.canAdminValidate
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {access.canAdminValidate
                                      ? `Jour ${access.currentDayNumber}/5 · Validable`
                                      : `Jour ${access.currentDayNumber}/5 · ${access.untilValidatableLabel}`}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {onValidateLearner && (
                                    <button
                                      type="button"
                                      disabled={!access.canAdminValidate}
                                      onClick={() => void onValidateLearner(l)}
                                      title={
                                        access.canAdminValidate
                                          ? 'Valider l’inscription'
                                          : 'Validable uniquement au 5e jour'
                                      }
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold ${
                                        access.canAdminValidate
                                          ? 'bg-[#0C4A6E] text-white hover:bg-[#093854]'
                                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                                      }`}
                                    >
                                      <UserCheck className="w-3 h-3" />
                                      <span>{access.canAdminValidate ? 'Valider' : 'J+5'}</span>
                                    </button>
                                  )}
                                  {onRejectLearner && (
                                    <button
                                      type="button"
                                      onClick={() => void onRejectLearner(l)}
                                      title="Annuler la demande"
                                      className="p-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                      <UserX className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {notifications.length === 0 && totalPendingRequests === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        Aucune notification pour votre profil.
                      </div>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read) onMarkNotificationRead(n.id);
                            if (n.linkModule) {
                              onSelectModule(n.linkModule as ModuleId);
                            }
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                            !n.read ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-slate-500 shrink-0">{n.priority}</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Header Déconnexion Button (Ocean Blue + Yellow Icon) */}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#0C4A6E] text-white hover:bg-[#093854] text-xs font-poppins font-semibold transition-colors shrink-0"
              title="Déconnexion"
            >
              <LogOut className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-[#0C4A6E] dark:text-[#FACC15]">
            Migration Vigilance
          </span>
          <span>S’équiper pour se protéger contre l’exploitation, l’esclavage moderne et les dangers de la migration irrégulière.</span>
        </footer>
      </div>
    </div>
  );
};
