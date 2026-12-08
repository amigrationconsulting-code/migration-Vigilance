import React, { useMemo, useState } from 'react';
import { BellRing, Plus, FileDown, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import {
  AlertCategory,
  InstitutionalAlert,
  UserProfile,
  VerificationCase,
} from '../types/domain';
import { createAlert, updateGenericRecord } from '../services/firestoreService';
import { canApproveValidation, canManageAlerts } from '../services/rbac';
import { exportAlertPdf } from '../services/pdfService';

interface AlertsModuleProps {
  alerts: InstitutionalAlert[];
  cases: VerificationCase[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
}

const ALERT_CATEGORIES: AlertCategory[] = [
  'Alerte préventive',
  'Fausse offre d\'emploi',
  'Fausse procédure de visa',
  'Usurpation d\'identité',
  'Nouvelle méthode d\'escroquerie',
  'Proposition migratoire dangereuse',
];

const DISSEMINATION_LABELS: Record<InstitutionalAlert['disseminationLevel'], string> = {
  interne_confidentiel: 'Interne et confidentiel',
  partage_institutionnel_restreint: 'Partage institutionnel restreint',
  public_valide: 'Public après validation',
};

const WORKFLOW_LABELS: Record<InstitutionalAlert['workflowStatus'], string> = {
  brouillon: '1. Préparée (brouillon)',
  en_verification: '2. En vérification responsable',
  en_attente_validation: '2b. En attente validation coordinateur',
  validee: '3. Validée & numérotée',
  rejetee: 'Rejetée',
};

export const AlertsModule: React.FC<AlertsModuleProps> = ({
  alerts,
  cases,
  currentUser,
  globalSearch,
  onRefresh,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<InstitutionalAlert | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AlertCategory>('Alerte préventive');
  const [summary, setSummary] = useState('');
  const [verifiedInfo, setVerifiedInfo] = useState('');
  const [identifiedRisks, setIdentifiedRisks] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [sources, setSources] = useState('');
  const [disseminationLevel, setDisseminationLevel] =
    useState<InstitutionalAlert['disseminationLevel']>('interne_confidentiel');
  const [linkedCaseId, setLinkedCaseId] = useState('');

  const canCreate = canManageAlerts(currentUser.role);
  const isCoordinator = canApproveValidation(currentUser.role);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return alerts.filter(
      (a) =>
        !q ||
        `${a.alertNumber} ${a.title} ${a.category} ${a.summary}`.toLowerCase().includes(q)
    );
  }, [alerts, globalSearch]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (title.trim().length < 3 || summary.trim().length < 5) {
      setFeedback({ type: 'err', text: 'Titre et résumé obligatoires.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await createAlert(
        {
          title: title.trim(),
          category,
          summary: summary.trim(),
          verifiedInfo: verifiedInfo.trim() || undefined,
          identifiedRisks: identifiedRisks.trim() || undefined,
          recommendations: recommendations.trim() || undefined,
          sources: sources.trim() || undefined,
          disseminationLevel,
          workflowStatus: 'en_attente_validation',
          linkedCaseId: linkedCaseId || undefined,
        },
        currentUser
      );
      setTitle('');
      setSummary('');
      setVerifiedInfo('');
      setIdentifiedRisks('');
      setRecommendations('');
      setSources('');
      setShowForm(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: `Alerte ${res.alertNumber} préparée et soumise à vérification.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur création alerte.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWorkflowTransition = async (
    alert: InstitutionalAlert,
    nextStatus: InstitutionalAlert['workflowStatus']
  ) => {
    setSubmitting(true);
    try {
      const updates: Partial<InstitutionalAlert> = { workflowStatus: nextStatus };
      if (nextStatus === 'validee') {
        updates.validatedBy = currentUser.uid;
        updates.validatorName = currentUser.displayName;
        updates.publishedDate = new Date().toISOString().slice(0, 10);
      } else if (nextStatus === 'en_verification' || nextStatus === 'en_attente_validation') {
        updates.reviewedBy = currentUser.uid;
      }
      await updateGenericRecord('alerts', alert.id, updates as Record<string, unknown>, currentUser, `ALERTE_${nextStatus.toUpperCase()}`);
      await onRefresh();
      setSelected({ ...alert, ...updates });
      setFeedback({ type: 'ok', text: `Statut de l’alerte mis à jour : ${WORKFLOW_LABELS[nextStatus]}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action refusée.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">MIGRATION ALERT SYSTEM</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Workflow de publication : Préparation → Vérification responsable → Validation coordinateur → Export PDF institutionnel. Les alertes publiques ne doivent exposer aucune identité personnelle.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Préparer une alerte</span>
          </button>
        )}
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

      {showForm && canCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs"
        >
          <h2 className="text-base font-semibold flex items-center gap-2">
            <BellRing className="w-4 h-4 text-red-600" />
            <span>Préparer une alerte institutionnelle</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Titre de l’alerte *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Type d’alerte</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AlertCategory)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {ALERT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Niveau de diffusion</label>
              <select
                value={disseminationLevel}
                onChange={(e) => setDisseminationLevel(e.target.value as InstitutionalAlert['disseminationLevel'])}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="interne_confidentiel">Interne et confidentiel</option>
                <option value="partage_institutionnel_restreint">Partage institutionnel restreint</option>
                <option value="public_valide">Public après validation</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Dossier Fact-Checking approuvé associé</label>
              <select
                value={linkedCaseId}
                onChange={(e) => setLinkedCaseId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="">Sélection facultative...</option>
                {cases.filter((c) => c.workflowStatus === 'approuve').map((c) => (
                  <option key={c.id} value={c.id}>{c.caseNumber} — {c.organizationName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Résumé (sans données personnelles) *</label>
              <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Informations vérifiées</label>
              <textarea rows={3} value={verifiedInfo} onChange={(e) => setVerifiedInfo(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Risques identifiés</label>
              <textarea rows={2} value={identifiedRisks} onChange={(e) => setIdentifiedRisks(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium mb-1">Recommandations préventives</label>
              <textarea rows={2} value={recommendations} onChange={(e) => setRecommendations(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Sources institutionnelles citées</label>
            <input type="text" value={sources} onChange={(e) => setSources(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg">Annuler</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium">Soumettre pour vérification</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`${selected ? 'xl:col-span-6' : 'xl:col-span-12'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden`}>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Numéro</th>
                <th className="py-3 px-4">Titre & Catégorie</th>
                <th className="py-3 px-4">Diffusion</th>
                <th className="py-3 px-4">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-500">Aucune alerte enregistrée.</td></tr>
              ) : (
                filtered.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setSelected(a)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      selected?.id === a.id ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-semibold">{a.alertNumber}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-white">{a.title}</p>
                      <p className="text-slate-500">{a.category}</p>
                    </td>
                    <td className="py-3 px-4">{DISSEMINATION_LABELS[a.disseminationLevel]}</td>
                    <td className="py-3 px-4">{WORKFLOW_LABELS[a.workflowStatus]}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <p className="font-mono text-sm font-semibold text-red-600">{selected.alertNumber}</p>
                <h3 className="text-base font-semibold mt-0.5">{selected.title}</h3>
                <p className="text-slate-500 mt-0.5">
                  {selected.category} · {DISSEMINATION_LABELS[selected.disseminationLevel]} · {WORKFLOW_LABELS[selected.workflowStatus]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportAlertPdf(selected)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Exporter PDF</span>
              </button>
            </div>

            <div className="space-y-2">
              <p><span className="font-semibold">Résumé :</span> {selected.summary}</p>
              {selected.verifiedInfo && <p><span className="font-semibold">Informations vérifiées :</span> {selected.verifiedInfo}</p>}
              {selected.identifiedRisks && <p><span className="font-semibold">Risques :</span> {selected.identifiedRisks}</p>}
              {selected.recommendations && <p><span className="font-semibold">Recommandations :</span> {selected.recommendations}</p>}
              {selected.sources && <p><span className="font-semibold">Sources :</span> {selected.sources}</p>}
              {selected.validatorName && (
                <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  Validée par {selected.validatorName} le {selected.publishedDate}
                </p>
              )}
            </div>

            {isCoordinator && selected.workflowStatus !== 'validee' && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleWorkflowTransition(selected, 'validee')}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white rounded-lg font-medium"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Valider et publier l’alerte</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleWorkflowTransition(selected, 'rejetee')}
                  disabled={submitting}
                  className="px-3.5 py-2 bg-red-700 text-white rounded-lg font-medium"
                >
                  Rejeter
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
