import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  reviewPortalAdminRequest,
  updatePortalAdminLearnerStatus,
} from '../../services/portalApi';
import { AdminAccessRequest, LearnerEnrollment } from '../../types/domain';
import {
  deriveMigrationProfile,
  evaluateLearnerAccess,
  getMigrationProfileLabel,
} from '../../utils/learnerAccess';

interface AdminRequestsPanelProps {
  learners: LearnerEnrollment[];
  adminRequests: AdminAccessRequest[];
  onRefreshAll: () => Promise<void>;
}

export const AdminRequestsPanel: React.FC<AdminRequestsPanelProps> = ({
  learners,
  adminRequests,
  onRefreshAll,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [roleChoices, setRoleChoices] = useState<Record<string, 'director' | 'super_admin'>>({});

  const pendingLearners = useMemo(
    () => learners.filter((l) => l.status === 'pending'),
    [learners]
  );

  const pendingAdmins = useMemo(
    () => adminRequests.filter((r) => r.status === 'pending'),
    [adminRequests]
  );
  const reviewedAdmins = useMemo(
    () => adminRequests.filter((r) => r.status !== 'pending'),
    [adminRequests]
  );

  const handleValidateLearner = async (learner: LearnerEnrollment) => {
    setBusy(true);
    setFeedback(null);
    try {
      await updatePortalAdminLearnerStatus(learner.id, 'approved');
      await onRefreshAll();
      setFeedback({ type: 'ok', text: `Apprenant ${learner.fullName} validé définitivement.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Validation impossible pour cet apprenant.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRejectLearner = async (learner: LearnerEnrollment) => {
    setBusy(true);
    setFeedback(null);
    try {
      await updatePortalAdminLearnerStatus(learner.id, 'rejected', {
        removalReason: 'Demande annulée par l’administration.',
      });
      await onRefreshAll();
      setFeedback({ type: 'ok', text: `Demande annulée pour ${learner.fullName}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action impossible.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAdminDecision = async (
    req: AdminAccessRequest,
    decision: 'approved' | 'rejected' | 'regenerate_code'
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const selectedRole = roleChoices[req.id] || req.role || 'director';
      const updated = await reviewPortalAdminRequest(req.id, decision, selectedRole);
      await onRefreshAll();
      if (decision === 'rejected') {
        setFeedback({ type: 'ok', text: `Accès admin refusé / révoqué pour ${req.fullName}.` });
      } else {
        setFeedback({
          type: 'ok',
          text: `${req.fullName} approuvé(e). Code à 6 chiffres généré : ${updated.accessCode6 || '—'}`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors du traitement de la demande admin.',
      });
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async (id: string, code?: string) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0C4A6E] dark:text-[#FACC15]" />
            <span>Demandes & Validations (Apprenants 5e jour & Admins)</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Les demandes d’apprenants sont visibles et annulables dès le 1er jour, mais validables uniquement à partir du 5e jour. Les demandes d’accès admin doivent être approuvées pour générer leur code à 6 chiffres.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onRefreshAll()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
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

      {/* SECTION 1: VALIDATION APPRENANTS (REGLE DU 5E JOUR) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>Demandes apprenants en attente ({pendingLearners.length})</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            Règle active : validation débloquée au 5e jour (J+5)
          </span>
        </div>

        {pendingLearners.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            Aucune demande d’apprenant en attente de validation.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingLearners.map((l) => {
              const access = evaluateLearnerAccess(l);
              const lockValidation = !access.canAdminValidate;
              return (
                <div
                  key={l.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-950/50 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5 text-xs">
                      <p className="font-bold text-slate-900 dark:text-white truncate">{l.fullName}</p>
                      <p className="text-slate-600 dark:text-slate-400 truncate">
                        {[l.email, l.phone].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Pays : <strong>{l.country || '—'}</strong> · {getMigrationProfileLabel(l)}
                        {l.livingAbroad && l.hostCountry ? ` (${l.hostCountry})` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                        lockValidation
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                      }`}
                    >
                      Jour {access.currentDayNumber}/5
                    </span>
                  </div>

                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {lockValidation
                      ? `En période libre — Validation possible au 5e jour (${access.untilValidatableLabel}). Vous pouvez toutefois annuler la demande.`
                      : '5e jour atteint — Validation administrative désormais possible.'}
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy || lockValidation}
                      onClick={() => void handleValidateLearner(l)}
                      title={
                        lockValidation
                          ? 'Validation autorisée uniquement à partir du 5e jour'
                          : 'Valider définitivement'
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        lockValidation
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{lockValidation ? 'Validable au 5e jour' : 'Valider l’apprenant'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRejectLearner(l)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Annuler</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: DEMANDES D'ACCES ESPACE ADMIN & CODES A 6 CHIFFRES */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0C4A6E] dark:text-[#FACC15]" />
            <span>Demandes d’accès Espace Admin ({pendingAdmins.length} en attente)</span>
          </h2>
        </div>

        {pendingAdmins.length === 0 ? (
          <p className="text-xs text-slate-500">Aucune nouvelle demande d’accès administrateur en attente.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingAdmins.map((req) => (
              <div
                key={req.id}
                className="border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl p-4 space-y-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white">{req.fullName}</p>
                  <p className="text-slate-600 dark:text-slate-300">{req.email}</p>
                  <p className="text-slate-500">
                    {req.phone} · {req.country}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={roleChoices[req.id] || 'director'}
                    onChange={(e) =>
                      setRoleChoices((prev) => ({
                        ...prev,
                        [req.id]: e.target.value as 'director' | 'super_admin',
                      }))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    <option value="director">Administrateur / Coordinateur</option>
                    <option value="super_admin">Super Administrateur</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAdminDecision(req, 'approved')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0C4A6E] text-white font-semibold hover:bg-[#075985]"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Approuver & générer code 6 chiffres</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAdminDecision(req, 'rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-700 dark:text-red-300 hover:bg-red-50"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Refuser</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {reviewedAdmins.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Comptes administrateurs traités ({reviewedAdmins.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Nom & Prénom</th>
                    <th className="py-2 pr-3 font-semibold">E-mail & Tél.</th>
                    <th className="py-2 pr-3 font-semibold">Pays</th>
                    <th className="py-2 pr-3 font-semibold">Code 6 chiffres</th>
                    <th className="py-2 pr-3 font-semibold">Statut</th>
                    <th className="py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reviewedAdmins.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{r.fullName}</td>
                      <td className="py-2.5 pr-3">
                        <p>{r.email}</p>
                        <p className="text-[11px] text-slate-500">{r.phone}</p>
                      </td>
                      <td className="py-2.5 pr-3">{r.country}</td>
                      <td className="py-2.5 pr-3">
                        {r.status === 'approved' && r.accessCode6 ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono font-bold tracking-widest px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-[#0C4A6E] dark:text-[#FACC15]">
                              {r.accessCode6}
                            </span>
                            <button
                              type="button"
                              onClick={() => void copyCode(r.id, r.accessCode6)}
                              className="p-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100"
                              title="Copier le code"
                            >
                              {copiedId === r.id ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                            r.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {r.status === 'approved' ? `Approuvé (${r.role})` : 'Refusé / Révoqué'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAdminDecision(r, 'regenerate_code')}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 font-semibold"
                        >
                          Nouveau code
                        </button>
                        {r.status === 'approved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAdminDecision(r, 'rejected')}
                            className="px-2.5 py-1 rounded border border-red-300 text-red-700 dark:text-red-300 hover:bg-red-50 font-semibold"
                          >
                            Révoquer
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
