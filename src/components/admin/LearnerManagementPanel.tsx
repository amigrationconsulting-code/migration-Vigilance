import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Filter,
  Globe,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_TRAINING_MODULE_NUMBERS } from '../../services/firestoreService';
import {
  addPortalAdminLearner,
  deletePortalAdminLearner,
  updatePortalAdminLearnerDetails,
  updatePortalAdminLearnerStatus,
} from '../../services/portalApi';
import {
  LearnerEnrollment,
  LearnerStatus,
  MigrationProfileType,
} from '../../types/domain';
import {
  deriveMigrationProfile,
  evaluateLearnerAccess,
  getMigrationProfileLabel,
} from '../../utils/learnerAccess';

interface LearnerManagementPanelProps {
  learners: LearnerEnrollment[];
  onRefresh: () => Promise<void>;
}

const STATUS_META: Record<LearnerStatus, { label: string; badgeClass: string }> = {
  pending: {
    label: 'En attente de validation',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
  },
  approved: {
    label: 'Validé · Accès actif',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
  removed: {
    label: 'Retiré du cours',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200',
  },
  suspended: {
    label: 'Suspendu',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200',
  },
  rejected: {
    label: 'Refusé / Annulé',
    badgeClass: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

const PROFILE_COLORS: Record<MigrationProfileType, string> = {
  migrant_retour: '#0C4A6E',
  migrant_hors_pays: '#0284C7',
  non_migrant: '#10B981',
};

export const LearnerManagementPanel: React.FC<LearnerManagementPanelProps> = ({
  learners,
  onRefresh,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LearnerStatus>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [profileFilter, setProfileFilter] = useState<'all' | MigrationProfileType>('all');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add Learner Drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFirst, setNewFirst] = useState('');
  const [newLast, setNewLast] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newIsReturn, setNewIsReturn] = useState(false);
  const [newLivingAbroad, setNewLivingAbroad] = useState(false);
  const [newHostCountry, setNewHostCountry] = useState('');
  const [newStatus, setNewStatus] = useState<LearnerStatus>('approved');
  const [newNotes, setNewNotes] = useState('');

  // Removal / Rejection Reason Modal
  const [actionTarget, setActionTarget] = useState<{
    learner: LearnerEnrollment;
    nextStatus: 'removed' | 'suspended' | 'rejected';
  } | null>(null);
  const [reasonText, setReasonText] = useState('');

  // Edit Learner Modal
  const [editingLearner, setEditingLearner] = useState<LearnerEnrollment | null>(null);
  const [editFirst, setEditFirst] = useState('');
  const [editLast, setEditLast] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [editIsReturn, setEditIsReturn] = useState(false);
  const [editLivingAbroad, setEditLivingAbroad] = useState(false);
  const [editHostCountry, setEditHostCountry] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editModules, setEditModules] = useState<number[]>(ALL_TRAINING_MODULE_NUMBERS);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    learners.forEach((l) => {
      if (l.country?.trim()) set.add(l.country.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [learners]);

  const enrichedLearners = useMemo(
    () =>
      learners.map((l) => ({
        learner: l,
        profile: l.migrationProfile || deriveMigrationProfile(l.isReturnMigrant, l.livingAbroad),
        access: evaluateLearnerAccess(l),
        completedCount: l.completedModules?.length || 0,
      })),
    [learners]
  );

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedLearners.filter(({ learner: l, profile }) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (countryFilter !== 'all' && (l.country || '').trim() !== countryFilter) return false;
      if (profileFilter !== 'all' && profile !== profileFilter) return false;
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.country.toLowerCase().includes(q) ||
        (l.hostCountry || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedLearners, searchTerm, statusFilter, countryFilter, profileFilter]);

  const kpis = useMemo(() => {
    const total = filteredItems.length;
    const returnMigrants = filteredItems.filter((x) => x.profile === 'migrant_retour').length;
    const diasporaMigrants = filteredItems.filter((x) => x.profile === 'migrant_hors_pays').length;
    const nonMigrants = filteredItems.filter((x) => x.profile === 'non_migrant').length;
    const avgProgress =
      total === 0
        ? 0
        : Math.round(
            filteredItems.reduce((acc, x) => acc + (x.completedCount / 18) * 100, 0) / total
          );
    const completedAll = filteredItems.filter((x) => x.completedCount >= 18).length;
    return {
      total,
      returnMigrants,
      diasporaMigrants,
      nonMigrants,
      avgProgress,
      completedAll,
    };
  }, [filteredItems]);

  const migrationPieData = useMemo(
    () =>
      (
        [
          {
            key: 'migrant_retour' as const,
            name: 'Migrant de retour',
            value: kpis.returnMigrants,
          },
          {
            key: 'migrant_hors_pays' as const,
            name: 'Migrant hors pays',
            value: kpis.diasporaMigrants,
          },
          {
            key: 'non_migrant' as const,
            name: 'Non migration',
            value: kpis.nonMigrants,
          },
        ] as const
      ).filter((d) => d.value > 0),
    [kpis]
  );

  const countryBarData = useMemo(() => {
    const counts = new Map<string, number>();
    filteredItems.forEach(({ learner }) => {
      const c = learner.country?.trim() || 'Non précisé';
      counts.set(c, (counts.get(c) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([country, total]) => ({ country, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [filteredItems]);

  const progressBucketsData = useMemo(() => {
    const buckets = [
      { label: '0 % (Début)', count: 0 },
      { label: '1–49 %', count: 0 },
      { label: '50–99 %', count: 0 },
      { label: '100 % (Certifié)', count: 0 },
    ];
    filteredItems.forEach(({ completedCount }) => {
      const pct = Math.round((completedCount / 18) * 100);
      if (pct <= 0) buckets[0].count += 1;
      else if (pct < 50) buckets[1].count += 1;
      else if (pct < 100) buckets[2].count += 1;
      else buckets[3].count += 1;
    });
    return buckets;
  }, [filteredItems]);

  const handleQuickStatus = async (
    learner: LearnerEnrollment,
    nextStatus: LearnerStatus,
    removalReason?: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      await updatePortalAdminLearnerStatus(learner.id, nextStatus, { removalReason });
      await onRefresh();
      const label =
        nextStatus === 'approved'
          ? `Accès validé pour ${learner.fullName}.`
          : nextStatus === 'removed'
            ? `${learner.fullName} a été retiré(e) du cours.`
            : nextStatus === 'suspended'
              ? `Compte suspendu pour ${learner.fullName}.`
              : `Demande annulée/refusée pour ${learner.fullName}.`;
      setFeedback({ type: 'ok', text: label });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la mise à jour du statut.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await addPortalAdminLearner({
        firstName: newFirst,
        lastName: newLast,
        email: newEmail,
        phone: newPhone,
        country: newCountry,
        isReturnMigrant: newIsReturn,
        livingAbroad: newLivingAbroad,
        hostCountry: newLivingAbroad ? newHostCountry : '',
        status: newStatus,
        adminNotes: newNotes,
      });
      setNewFirst('');
      setNewLast('');
      setNewEmail('');
      setNewPhone('');
      setNewCountry('');
      setNewIsReturn(false);
      setNewLivingAbroad(false);
      setNewHostCountry('');
      setNewNotes('');
      setShowAddForm(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Apprenant enregistré dans la base de données.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’ajouter cet apprenant.',
      });
    } finally {
      setBusy(false);
    }
  };

  const openEditor = (l: LearnerEnrollment) => {
    setEditingLearner(l);
    setEditFirst(l.firstName);
    setEditLast(l.lastName);
    setEditEmail(l.email);
    setEditPhone(l.phone);
    setEditCountry(l.country);
    setEditIsReturn(Boolean(l.isReturnMigrant));
    setEditLivingAbroad(Boolean(l.livingAbroad));
    setEditHostCountry(l.hostCountry || '');
    setEditNotes(l.adminNotes || '');
    setEditModules(l.allowedModules?.length ? l.allowedModules : ALL_TRAINING_MODULE_NUMBERS);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLearner) return;
    setBusy(true);
    setFeedback(null);
    try {
      await updatePortalAdminLearnerDetails(editingLearner.id, {
        firstName: editFirst,
        lastName: editLast,
        email: editEmail,
        phone: editPhone,
        country: editCountry,
        isReturnMigrant: editIsReturn,
        livingAbroad: editLivingAbroad,
        hostCountry: editLivingAbroad ? editHostCountry : '',
        allowedModules: editModules,
        adminNotes: editNotes,
      });
      setEditingLearner(null);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Fiche apprenant et profil migratoire mis à jour.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur de modification.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (learner: LearnerEnrollment) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deletePortalAdminLearner(learner.id);
      setConfirmDeleteId(null);
      await onRefresh();
      setFeedback({ type: 'ok', text: `Dossier de ${learner.fullName} supprimé.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur de suppression.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Nom',
      'Prénom',
      'E-mail',
      'Téléphone',
      'Pays',
      'Statut migratoire',
      'Migrant de retour',
      'Vit hors du pays',
      'Pays de résidence',
      'Statut compte',
      'Modules validés (/18)',
      'Dernière connexion',
    ];
    const rows = filteredItems.map(({ learner: l }) => [
      l.lastName,
      l.firstName,
      l.email,
      l.phone,
      l.country,
      getMigrationProfileLabel(l),
      l.isReturnMigrant ? 'Oui' : 'Non',
      l.livingAbroad ? 'Oui' : 'Non',
      l.hostCountry || '',
      STATUS_META[l.status]?.label || l.status,
      String(l.completedModules?.length || 0),
      l.lastLoginAt || '',
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((r) => r.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apprenants_data_migration_vigilance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0C4A6E] dark:text-[#FACC15]" />
            <span>Data Analyse & Base des Apprenants</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Suivi et évaluation des inscrits : profils migratoires (migrants de retour, diaspora, non migration), filtres par pays, progressions et validations au 5e jour.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#075985]"
          >
            <UserPlus className="w-4 h-4 text-[#FACC15]" />
            <span>Ajouter un apprenant</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500 uppercase">Apprenants (filtrés)</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{kpis.total}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500 uppercase">Migrants de retour</p>
          <p className="text-2xl font-bold text-[#0C4A6E] dark:text-sky-300 mt-1 tabular-nums">{kpis.returnMigrants}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500 uppercase">Hors de leur pays</p>
          <p className="text-2xl font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">{kpis.diasporaMigrants}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-medium text-slate-500 uppercase">Non migration</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{kpis.nonMigrants}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-medium text-slate-500 uppercase">Progression moy. / Certifiés</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-[#FACC15] mt-1 tabular-nums">
            {kpis.avgProgress}% <span className="text-xs font-semibold text-slate-500">({kpis.completedAll} cert.)</span>
          </p>
        </div>
      </div>

      {/* Data Visualizations (Recharts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart 1: Statut Migratoire */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#0369A1]" />
            <span>Statut migratoire</span>
          </h2>
          {migrationPieData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">Aucune donnée</div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={migrationPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={3}
                  >
                    {migrationPieData.map((entry) => (
                      <Cell key={entry.key} fill={PROFILE_COLORS[entry.key]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex flex-wrap gap-2 text-[11px]">
            {migrationPieData.map((d) => (
              <span key={d.key} className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PROFILE_COLORS[d.key] }} />
                {d.name}: <strong>{d.value}</strong>
              </span>
            ))}
          </div>
        </div>

        {/* Chart 2: Répartition par Pays */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#0369A1]" />
            <span>Répartition par pays</span>
          </h2>
          {countryBarData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">Aucune donnée</div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={countryBarData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="country" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Apprenants" fill="#0C4A6E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 3: Parcours & Progressions */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#0369A1]" />
            <span>Avancement du parcours (/18 modules)</span>
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={progressBucketsData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Apprenants" fill="#0284C7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Add Learner Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-sky-50/70 dark:bg-slate-900 border border-sky-200 dark:border-sky-900 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0C4A6E] dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Ajouter manuellement un apprenant
            </h2>
            <button type="button" onClick={() => setShowAddForm(false)} className="p-1 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Nom *</label>
              <input
                type="text"
                required
                value={newLast}
                onChange={(e) => setNewLast(e.target.value)}
                placeholder="Ex. Traoré"
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Prénom *</label>
              <input
                type="text"
                required
                value={newFirst}
                onChange={(e) => setNewFirst(e.target.value)}
                placeholder="Ex. Moussa"
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Adresse e-mail</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="moussa@exemple.com"
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Numéro de téléphone</label>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+225 07 00 00 00 00"
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Pays</label>
              <input
                type="text"
                value={newCountry}
                onChange={(e) => setNewCountry(e.target.value)}
                placeholder="Ex. Côte d’Ivoire"
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Statut initial</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as LearnerStatus)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="approved">Validé immédiatement (accès actif)</option>
                <option value="pending">En attente (règle des 5 jours)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <input type="checkbox" checked={newIsReturn} onChange={(e) => setNewIsReturn(e.target.checked)} />
              <span>Migrant de retour</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <input
                type="checkbox"
                checked={newLivingAbroad}
                onChange={(e) => setNewLivingAbroad(e.target.checked)}
              />
              <span>Migrant vivant hors de son pays</span>
            </label>
            {newLivingAbroad && (
              <input
                type="text"
                value={newHostCountry}
                onChange={(e) => setNewHostCountry(e.target.value)}
                placeholder="Pays de résidence actuel"
                className="px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            )}
          </div>

          <div className="text-xs">
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Notes administrateur (optionnel)"
              className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#075985]"
            >
              Enregistrer l’apprenant
            </button>
          </div>
        </form>
      )}

      {/* Multi-Criteria Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <Filter className="w-3.5 h-3.5 text-[#0369A1]" />
          <span>Filtres & recherche multi-critères</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Nom, prénom, e-mail, téléphone, pays..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="all">Tous les pays ({availableCountries.length})</option>
              {availableCountries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={profileFilter}
              onChange={(e) => setProfileFilter(e.target.value as 'all' | MigrationProfileType)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="all">Tous profils migratoires</option>
              <option value="migrant_retour">Migrant de retour</option>
              <option value="migrant_hors_pays">Migrant hors de son pays</option>
              <option value="non_migrant">Non migration</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | LearnerStatus)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="all">Tous statuts</option>
              <option value="pending">En attente (J1–J5)</option>
              <option value="approved">Validés</option>
              <option value="rejected">Refusés / Annulés</option>
              <option value="removed">Retirés du cours</option>
              <option value="suspended">Suspendus</option>
            </select>
          </div>
        </div>
      </div>

      {/* Full Learners Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4 font-semibold">Nom & Prénom</th>
                <th className="py-3 px-4 font-semibold">E-mail & Numéro</th>
                <th className="py-3 px-4 font-semibold">Pays</th>
                <th className="py-3 px-4 font-semibold">Statut migratoire</th>
                <th className="py-3 px-4 font-semibold">Progression</th>
                <th className="py-3 px-4 font-semibold">Validation (5e jour)</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Aucun apprenant correspondant à vos filtres.
                  </td>
                </tr>
              ) : (
                filteredItems.map(({ learner: l, profile, access, completedCount }) => {
                  const meta = STATUS_META[l.status] || STATUS_META.pending;
                  const pct = Math.round((completedCount / 18) * 100);
                  const validateDisabled = busy || (l.status === 'pending' && !access.canAdminValidate);
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{l.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {l.lastName} · {l.firstName}
                        </p>
                      </td>
                      <td className="py-3 px-4 space-y-0.5">
                        {l.email && <p className="text-slate-700 dark:text-slate-300">{l.email}</p>}
                        {l.phone && <p className="font-mono text-[11px] text-slate-500">{l.phone}</p>}
                      </td>
                      <td className="py-3 px-4 space-y-0.5">
                        <p className="font-medium text-slate-800 dark:text-slate-200">{l.country || '—'}</p>
                        {l.livingAbroad && l.hostCountry && (
                          <p className="text-[11px] text-sky-700 dark:text-sky-300">
                            Résidence : {l.hostCountry}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-semibold text-[11px] ${
                            profile === 'migrant_retour'
                              ? 'bg-[#0C4A6E]/10 text-[#0C4A6E] dark:bg-sky-900/40 dark:text-sky-200'
                              : profile === 'migrant_hors_pays'
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {getMigrationProfileLabel(l)}
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums mb-1">
                          <span>{completedCount}/18</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-[#0C4A6E] dark:bg-[#FACC15]"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        {l.status === 'pending' ? (
                          <div>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-[11px] ${
                                access.accessMode === 'trial_expired'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200'
                                  : access.canAdminValidate
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                                    : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              {access.canAdminValidate
                                ? access.accessMode === 'trial_expired'
                                  ? '5 jours expirés · Validable'
                                  : `5e jour atteint (${access.remainingLabel})`
                                : `Jour ${access.currentDayNumber}/5 · ${access.untilValidatableLabel}`}
                            </span>
                          </div>
                        ) : (
                          <span className={`inline-block px-2 py-0.5 rounded font-semibold text-[11px] ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        )}
                        {l.removalReason && (
                          <p className="text-[11px] text-red-600 dark:text-red-400 max-w-xs line-clamp-2">
                            {l.removalReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {l.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={validateDisabled}
                              onClick={() => void handleQuickStatus(l, 'approved')}
                              title={
                                l.status === 'pending' && !access.canAdminValidate
                                  ? `Validation verrouillée avant le 5e jour (${access.untilValidatableLabel})`
                                  : 'Valider l’apprenant'
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold ${
                                validateDisabled
                                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>
                                {l.status === 'pending'
                                  ? access.canAdminValidate
                                    ? 'Valider'
                                    : `J+${access.currentDayNumber}/5`
                                  : 'Réintégrer'}
                              </span>
                            </button>
                          )}
                          {l.status === 'pending' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setReasonText('');
                                setActionTarget({ learner: l, nextStatus: 'rejected' });
                              }}
                              title="Annuler / refuser la demande dès maintenant"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>Annuler</span>
                            </button>
                          )}
                          {l.status === 'approved' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setReasonText('');
                                  setActionTarget({ learner: l, nextStatus: 'removed' });
                                }}
                                title="Retirer l'apprenant du cours"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                <span>Retirer</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setReasonText('');
                                  setActionTarget({ learner: l, nextStatus: 'suspended' });
                                }}
                                title="Suspendre temporairement"
                                className="p-1.5 rounded border border-orange-300 text-orange-700 dark:text-orange-300 hover:bg-orange-50"
                              >
                                <ShieldOff className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditor(l)}
                            title="Modifier fiche et modules autorisés"
                            className="p-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === l.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDelete(l)}
                                className="px-2 py-1 rounded bg-red-600 text-white font-semibold"
                              >
                                Oui
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded border border-slate-300"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(l.id)}
                              title="Supprimer définitivement"
                              className="p-1.5 rounded border border-slate-300 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Removal / Suspension / Rejection Reason Modal */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/60 p-4 overflow-y-auto overscroll-contain">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 my-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {actionTarget.nextStatus === 'removed'
                ? `Retirer ${actionTarget.learner.fullName} du cours`
                : actionTarget.nextStatus === 'suspended'
                  ? `Suspendre ${actionTarget.learner.fullName}`
                  : `Annuler la demande de ${actionTarget.learner.fullName}`}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Motif (communiqué à l’apprenant lors de sa connexion)
              </label>
              <textarea
                rows={3}
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Ex. Fin de session, demande annulée par l’administration..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="px-3.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const target = actionTarget;
                  setActionTarget(null);
                  await handleQuickStatus(target.learner, target.nextStatus, reasonText.trim());
                }}
                className="px-4 py-2 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Confirmer l’action
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Learner Modal */}
      {editingLearner && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/60 p-4 overflow-y-auto overscroll-contain">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Modifier la fiche — {editingLearner.fullName}
              </h3>
              <button type="button" onClick={() => setEditingLearner(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nom</label>
                <input
                  type="text"
                  required
                  value={editLast}
                  onChange={(e) => setEditLast(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Prénom</label>
                <input
                  type="text"
                  required
                  value={editFirst}
                  onChange={(e) => setEditFirst(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">E-mail</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pays</label>
                <input
                  type="text"
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pays de résidence (si hors pays)</label>
                <input
                  type="text"
                  disabled={!editLivingAbroad}
                  value={editHostCountry}
                  onChange={(e) => setEditHostCountry(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <input type="checkbox" checked={editIsReturn} onChange={(e) => setEditIsReturn(e.target.checked)} />
                <span>Migrant de retour</span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={editLivingAbroad}
                  onChange={(e) => setEditLivingAbroad(e.target.checked)}
                />
                <span>Migrant vivant hors de son pays</span>
              </label>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Modules autorisés (1 à 18)</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditModules(editModules.length === 18 ? [1] : ALL_TRAINING_MODULE_NUMBERS)
                  }
                  className="text-[#0369A1] hover:underline font-medium"
                >
                  {editModules.length === 18 ? 'Restreindre au Module 1' : 'Tout autoriser (1 à 18)'}
                </button>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
                {ALL_TRAINING_MODULE_NUMBERS.map((num) => {
                  const checked = editModules.includes(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() =>
                        setEditModules((prev) =>
                          prev.includes(num)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== num)
                              : prev
                            : [...prev, num].sort((a, b) => a - b)
                        )
                      }
                      className={`py-1.5 rounded text-xs font-semibold border ${
                        checked
                          ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-500 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      M{num}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Notes internes</label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLearner(null)}
                className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#075985]"
              >
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
