import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  History,
  Settings,
  BookDown,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  AccountStatus,
  AgentInvitation,
  AuditLogEntry,
  RoleCode,
  SystemSettings,
  UserProfile,
} from '../types/domain';
import {
  createAgentInvitation,
  revokeInvitation,
  saveSystemSettings,
  updateAgentAccount,
} from '../services/firestoreService';
import { ROLE_DEFINITIONS } from '../services/rbac';
import { exportFieldOperationsManualPdf } from '../services/pdfService';

interface GovernanceModuleProps {
  mode: 'agents_roles' | 'audit_logs' | 'settings';
  agents: UserProfile[];
  invitations: AgentInvitation[];
  auditLogs: AuditLogEntry[];
  settings: SystemSettings | null;
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
}

export const GovernanceModule: React.FC<GovernanceModuleProps> = ({
  mode,
  agents,
  invitations,
  auditLogs,
  settings,
  currentUser,
  globalSearch,
  onRefresh,
}) => {
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invRole, setInvRole] = useState<RoleCode>('fact_checker');
  const [invUnit, setInvUnit] = useState('Migration Fact-Checking Unit');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // System settings state
  const [orgName, setOrgName] = useState(settings?.organizationName || 'MIGRATION VIGILANCE');
  const [retentionDays, setRetentionDays] = useState(settings?.retentionDays || 365);
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(settings?.sessionTimeoutMinutes || 60);
  const [maxLoginAttempts, setMaxLoginAttempts] = useState(settings?.maxLoginAttempts || 5);
  const [emailNotifs, setEmailNotifs] = useState(settings?.emailNotificationsEnabled ?? true);
  const [incidentContact, setIncidentContact] = useState(
    settings?.securityIncidentContact || 'securite@migration-vigilance.org'
  );

  useEffect(() => {
    if (!settings) return;
    setOrgName(settings.organizationName || 'MIGRATION VIGILANCE');
    setRetentionDays(settings.retentionDays || 365);
    setSessionTimeoutMinutes(settings.sessionTimeoutMinutes || 60);
    setMaxLoginAttempts(settings.maxLoginAttempts || 5);
    setEmailNotifs(settings.emailNotificationsEnabled ?? true);
    setIncidentContact(settings.securityIncidentContact || 'securite@migration-vigilance.org');
  }, [settings]);

  const isSuperAdmin = currentUser.role === 'super_admin';

  const handleInviteAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!invEmail.trim() || !invName.trim()) return;
    setSubmitting(true);
    try {
      await createAgentInvitation(
        {
          email: invEmail.trim(),
          displayName: invName.trim(),
          role: invRole,
          unit: invUnit.trim() || ROLE_DEFINITIONS[invRole].defaultUnit,
        },
        currentUser
      );
      setInvEmail('');
      setInvName('');
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: 'Invitation enregistrée. L’agent pourra activer son compte en se connectant avec cette adresse e-mail vérifiée.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’invitation.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateAgent = async (uid: string, updates: Partial<Pick<UserProfile, 'role' | 'status'>>) => {
    setSubmitting(true);
    try {
      await updateAgentAccount(uid, updates, currentUser);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Compte agent mis à jour et journalisé.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Mise à jour refusée.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await saveSystemSettings(
        {
          organizationName: orgName.trim(),
          retentionDays: Number(retentionDays),
          sessionTimeoutMinutes: Number(sessionTimeoutMinutes),
          maxLoginAttempts: Number(maxLoginAttempts),
          emailNotificationsEnabled: emailNotifs,
          defaultLanguage: 'fr',
          supportedLanguages: ['fr'],
          securityIncidentContact: incidentContact.trim(),
        },
        currentUser
      );
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Paramètres de sécurité et de gouvernance enregistrés.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Enregistrement refusé.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'audit_logs') {
    const q = globalSearch.trim().toLowerCase();
    const filteredLogs = auditLogs.filter(
      (l) =>
        !q ||
        `${l.userName} ${l.actionType} ${l.targetCollection} ${l.targetLabel || ''}`.toLowerCase().includes(q)
    );
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <History className="w-6 h-6 text-sky-700" />
            <span>Journal d’activité et traçabilité (AUDIT LOG)</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enregistrement automatique et immuable des connexions, créations, modifications, validations, publications d’alertes et exports.
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Élément concerné</th>
                  <th className="py-3 px-4">Détail / Valeur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.length === 0 ? (
                  <tr><td colSpan={4} className="py-10 text-center text-slate-500">Aucune trace d’audit enregistrée.</td></tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4">
                        <p className="font-medium">{log.userName}</p>
                        <p className="text-slate-500 font-mono text-[11px]">{log.userRole}</p>
                      </td>
                      <td className="py-2.5 px-4 font-mono font-medium">{log.actionType}</td>
                      <td className="py-2.5 px-4">
                        {log.targetCollection} · {log.targetLabel || log.targetId}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 max-w-sm truncate">
                        {log.justification || log.newValue || '—'}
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
  }

  if (mode === 'settings') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-sky-700" />
            <span>Paramètres, sécurité et documentation institutionnelle</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Administration générale, durée de conservation des données, gestion des incidents et téléchargement du manuel opérationnel PDF.
          </p>
        </div>

        {feedback && (
          <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${feedback.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Part 18: Field Operations Community Manual PDF Download */}
        <div className="bg-slate-900 text-white rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold text-sky-400 uppercase tracking-wider">Livrable institutionnel (Partie 18)</p>
            <h2 className="text-lg font-semibold">
              MANUEL OPÉRATIONNEL DES INTERVENTIONS COMMUNAUTAIRES ET DE PRÉVENTION MIGRATOIRE – MIGRATION VIGILANCE
            </h2>
            <p className="text-xs text-slate-300">
              Document PDF complet de 24 chapitres avec couverture institutionnelle, sommaire, pagination, tableaux d’indicateurs, fiches pratiques et distinction stricte entre prévention et compétences policières/judiciaires.
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportFieldOperationsManualPdf()}
            className="inline-flex items-center gap-2 px-5 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold shrink-0 transition-colors"
          >
            <BookDown className="w-4 h-4" />
            <span>Télécharger le Manuel PDF (24 chapitres)</span>
          </button>
        </div>

        <form onSubmit={handleSaveSettings} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-700" />
            <span>Politique de sécurité, conservation des données et langue</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1">Nom de l’observatoire</label>
              <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} disabled={!isSuperAdmin} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Durée de conservation des données (jours)</label>
              <input type="number" min={30} max={3650} value={retentionDays} onChange={(e) => setRetentionDays(Number(e.target.value))} disabled={!isSuperAdmin} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Expiration de session d’inactivité (min)</label>
              <input type="number" min={5} max={1440} value={sessionTimeoutMinutes} onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value))} disabled={!isSuperAdmin} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Seuil de tentatives de connexion</label>
              <input type="number" min={3} max={20} value={maxLoginAttempts} onChange={(e) => setMaxLoginAttempts(Number(e.target.value))} disabled={!isSuperAdmin} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Contact incidents de sécurité (DPO)</label>
              <input type="email" value={incidentContact} onChange={(e) => setIncidentContact(e.target.value)} disabled={!isSuperAdmin} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={emailNotifs} onChange={(e) => setEmailNotifs(e.target.checked)} disabled={!isSuperAdmin} />
                <span>Activer le relais e-mail pour événements critiques</span>
              </label>
            </div>
          </div>

          {isSuperAdmin && (
            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium">
                Enregistrer les paramètres
              </button>
            </div>
          )}
        </form>
      </div>
    );
  }

  // agents_roles mode
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Users className="w-6 h-6 text-sky-700" />
          <span>Gestion des agents, rôles et invitations</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          L’inscription libre est désactivée. Seul un Super administrateur peut inviter un agent, attribuer un des 7 profils RBAC ou suspendre un compte.
        </p>
      </div>

      {feedback && (
        <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${feedback.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {isSuperAdmin && (
        <form onSubmit={handleInviteAgent} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-sky-700" />
            <span>Inviter / Autoriser un nouvel agent</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} placeholder="E-mail professionnel *" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            <input type="text" value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="Nom complet de l’agent *" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            <select
              value={invRole}
              onChange={(e) => {
                const r = e.target.value as RoleCode;
                setInvRole(r);
                setInvUnit(ROLE_DEFINITIONS[r].defaultUnit);
              }}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              {Object.values(ROLE_DEFINITIONS).map((r) => (
                <option key={r.code} value={r.code}>{r.label}</option>
              ))}
            </select>
            <input type="text" value={invUnit} onChange={(e) => setInvUnit(e.target.value)} placeholder="Unité d’affectation" className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium">
              Créer l’invitation autorisée
            </button>
          </div>
        </form>
      )}

      {/* Active Agents Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          Comptes agents enregistrés ({agents.length})
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
              <th className="py-3 px-4">Agent</th>
              <th className="py-3 px-4">Unité</th>
              <th className="py-3 px-4">Rôle RBAC</th>
              <th className="py-3 px-4">Statut du compte</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {agents.map((ag) => (
              <tr key={ag.uid}>
                <td className="py-3 px-4 font-medium">{ag.displayName}</td>
                <td className="py-3 px-4 text-slate-500">{ag.unit}</td>
                <td className="py-3 px-4">
                  {isSuperAdmin && ag.uid !== currentUser.uid ? (
                    <select
                      value={ag.role}
                      onChange={(e) => handleUpdateAgent(ag.uid, { role: e.target.value as RoleCode })}
                      className="px-2 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      {Object.values(ROLE_DEFINITIONS).map((r) => (
                        <option key={r.code} value={r.code}>{r.label}</option>
                      ))}
                    </select>
                  ) : (
                    ROLE_DEFINITIONS[ag.role]?.label || ag.role
                  )}
                </td>
                <td className="py-3 px-4">
                  {isSuperAdmin && ag.uid !== currentUser.uid ? (
                    <select
                      value={ag.status}
                      onChange={(e) => handleUpdateAgent(ag.uid, { status: e.target.value as AccountStatus })}
                      className="px-2 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      <option value="active">Actif</option>
                      <option value="suspended">Suspendu</option>
                      <option value="disabled">Désactivé</option>
                    </select>
                  ) : (
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">{ag.status}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invitations */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
            Invitations émises ({invitations.length})
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-2.5 px-4">E-mail</th>
                <th className="py-2.5 px-4">Nom</th>
                <th className="py-2.5 px-4">Rôle prévu</th>
                <th className="py-2.5 px-4">Statut</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invitations.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-slate-500">Aucune invitation en cours.</td></tr>
              ) : (
                invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 px-4 font-mono">{inv.email}</td>
                    <td className="py-2.5 px-4">{inv.displayName}</td>
                    <td className="py-2.5 px-4">{ROLE_DEFINITIONS[inv.role]?.label}</td>
                    <td className="py-2.5 px-4">{inv.status}</td>
                    <td className="py-2.5 px-4 text-right">
                      {inv.status === 'pending' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await revokeInvitation(inv.id, currentUser);
                            await onRefresh();
                          }}
                          className="text-red-600 hover:underline"
                        >
                          Révoquer
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
