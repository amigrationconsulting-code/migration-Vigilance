import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Filter, RotateCcw, FileDown, CheckCircle2 } from 'lucide-react';
import {
  AGE_GROUPS,
  DOSSIER_CATEGORIES,
} from '../data/indicatorsCatalog';
import {
  DossierCategoryId,
  DossierRecord,
  ModuleId,
} from '../types/domain';
import { exportConsolidatedOrBookPdf } from '../services/pdfService';
import { exportConsolidatedReportWord } from '../services/wordExportService';

interface DashboardModuleProps {
  dossiers: DossierRecord[];
  onNavigate: (m: ModuleId) => void;
}

const MONTH_LABELS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

export const DashboardModule: React.FC<DashboardModuleProps> = ({ dossiers, onNavigate }) => {
  const [categoryFilter, setCategoryFilter] = useState<'' | DossierCategoryId>('');
  const [countryFilter, setCountryFilter] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [ageGroupFilter, setAgeGroupFilter] = useState('');
  const [statusScope, setStatusScope] = useState<'analyse_valide' | 'all'>('analyse_valide');

  // Strict rule: Dashboard analytics feed exclusively from validated dossiers unless analyst explicitly inspects in-progress queue
  const baseDossiers = useMemo(() => {
    return dossiers.filter((d) => {
      if (statusScope === 'analyse_valide' && d.statut !== 'analyse_valide') return false;
      if (categoryFilter && d.category !== categoryFilter) return false;
      if (countryFilter && d.originCountry !== countryFilter && d.destinationCountry !== countryFilter) return false;
      if (yearFilter && String(d.year) !== yearFilter) return false;
      if (monthFilter && String(d.month) !== monthFilter) return false;
      if (ageGroupFilter && d.ageGroup !== ageGroupFilter) return false;
      return true;
    });
  }, [dossiers, statusScope, categoryFilter, countryFilter, yearFilter, monthFilter, ageGroupFilter]);

  const validatedTotal = useMemo(() => dossiers.filter((d) => d.statut === 'analyse_valide').length, [dossiers]);
  const inProgressTotal = useMemo(() => dossiers.filter((d) => d.statut === 'analyse_en_cours').length, [dossiers]);

  const years = useMemo(
    () => Array.from(new Set(dossiers.map((d) => d.year).filter(Boolean))).sort((a, b) => b - a),
    [dossiers]
  );
  const countries = useMemo(
    () =>
      Array.from(
        new Set([...dossiers.map((d) => d.originCountry), ...dossiers.map((d) => d.destinationCountry)].filter(Boolean))
      ).sort(),
    [dossiers]
  );

  // Separate KPIs per the 4 Categories (never mixed, never double counting dossiers vs indicators)
  const categoryStats = useMemo(() => {
    return DOSSIER_CATEGORIES.map((cat) => {
      const subset = baseDossiers.filter((d) => d.category === cat.id);
      const uniqueDossiersCount = subset.length;
      const indicatorsAssociationsCount = subset.reduce((acc, d) => acc + (d.indicatorIds?.length || 0), 0);
      const avgRisk =
        uniqueDossiersCount > 0
          ? Math.round(subset.reduce((acc, d) => acc + (d.riskIndex || 0), 0) / uniqueDossiersCount)
          : 0;
      const avgConformity =
        uniqueDossiersCount > 0
          ? Math.round(subset.reduce((acc, d) => acc + (d.conformityIndex || 0), 0) / uniqueDossiersCount)
          : 0;
      return {
        ...cat,
        uniqueDossiersCount,
        indicatorsAssociationsCount,
        avgRisk,
        avgConformity,
      };
    });
  }, [baseDossiers]);

  // Monthly Temporal Evolution with 4 distinct series (A, B, C, D never mixed)
  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { period: string; catA: number; catB: number; catC: number; catD: number }
    >();
    baseDossiers.forEach((d) => {
      const key = `${d.year}-${String(d.month).padStart(2, '0')}`;
      const cur = map.get(key) || { period: key, catA: 0, catB: 0, catC: 0, catD: 0 };
      if (d.category === 'exploitation_moderne_tentative') cur.catA += 1;
      if (d.category === 'migration_irreguliere_tentative') cur.catB += 1;
      if (d.category === 'exploitation_moderne_victime') cur.catC += 1;
      if (d.category === 'migration_irreguliere_victime') cur.catD += 1;
      map.set(key, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.period.localeCompare(b.period));
  }, [baseDossiers]);

  // By Country (Origin & Destination separated counts per category)
  const countryChartData = useMemo(() => {
    const map = new Map<string, { country: string; dossiers: number; indicateurs: number }>();
    baseDossiers.forEach((d) => {
      const c = d.destinationCountry || d.originCountry || 'Non précisé';
      const cur = map.get(c) || { country: c, dossiers: 0, indicateurs: 0 };
      cur.dossiers += 1;
      cur.indicateurs += d.indicatorIds?.length || 0;
      map.set(c, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.dossiers - a.dossiers)
      .slice(0, 8);
  }, [baseDossiers]);

  // By Age Group
  const ageChartData = useMemo(() => {
    const map = new Map<string, number>();
    AGE_GROUPS.forEach((g) => map.set(g, 0));
    baseDossiers.forEach((d) => {
      const g = d.ageGroup || 'Non précisé';
      map.set(g, (map.get(g) || 0) + 1);
    });
    return Array.from(map.entries())
      .filter(([, count]) => count > 0)
      .map(([ageGroup, dossiersCount]) => ({ ageGroup, dossiersCount }));
  }, [baseDossiers]);

  // Top Indicators (strictly counting occurrences of indicators separately from dossier count)
  const topIndicatorsData = useMemo(() => {
    const map = new Map<string, { label: string; count: number; categoryCode: string }>();
    baseDossiers.forEach((d) => {
      const code = DOSSIER_CATEGORIES.find((c) => c.id === d.category)?.code || '?';
      (d.indicatorLabels || []).forEach((lbl) => {
        const key = `${code}|${lbl}`;
        const cur = map.get(key) || { label: `[${code}] ${lbl.slice(0, 38)}`, count: 0, categoryCode: code };
        cur.count += 1;
        map.set(key, cur);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [baseDossiers]);

  const resetFilters = () => {
    setCategoryFilter('');
    setCountryFilter('');
    setYearFilter('');
    setMonthFilter('');
    setAgeGroupFilter('');
    setStatusScope('analyse_valide');
  };

  const handleQuickExport = async (fmt: 'pdf' | 'docx') => {
    const validatedOnly = dossiers.filter((d) => d.statut === 'analyse_valide');
    const payload = {
      reportTitle: 'Synthèse exécutive Tableau de Bord',
      periodLabel: yearFilter || String(new Date().getFullYear()),
      yearLabel: yearFilter || String(new Date().getFullYear()),
      validatedDossiers: validatedOnly,
      executiveIntro:
        'Synthèse statistique générée depuis le Tableau de bord institutionnel de MIGRATION VIGILANCE à partir des seuls dossiers validés.',
      methodology:
        'Séparation rigoureuse des quatre catégories analytiques (A, B, C, D) et distinction stricte entre le nombre unique de dossiers validés et le volume d’indicateurs associés.',
      trendsNote: 'Évolution temporelle et géographique consolidée par catégorie.',
      recommendations: 'Maintenir la séparation analytique et poursuivre la validation humaine systématique.',
      conclusion: 'Données vérifiées et prêtes pour diffusion institutionnelle.',
    };
    if (fmt === 'pdf') exportConsolidatedOrBookPdf(payload);
    else await exportConsolidatedReportWord(payload);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Tableau de bord analytique
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Alimenté exclusivement par les dossiers validés ({validatedTotal} validé(s) · {inProgressTotal} en cours d’analyse) — Comptage séparé des 4 catégories sans double comptage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleQuickExport('docx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Exporter Word</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Exporter PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dossiers')}
            className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Nouveau dossier
          </button>
        </div>
      </div>

      {/* Multi-Criteria Power BI Filter Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Filter className="w-3.5 h-3.5" />
            <span>Filtres dynamiques (Catégorie, Pays, Année, Mois, Âge, Statut)</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réinitialiser</span>
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as '' | DossierCategoryId)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            aria-label="Catégorie"
          >
            <option value="">Toutes catégories (séparées)</option>
            {DOSSIER_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            aria-label="Pays"
          >
            <option value="">Tous pays</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            aria-label="Année"
          >
            <option value="">Toutes années</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            aria-label="Mois"
          >
            <option value="">Tous mois</option>
            {MONTH_LABELS.map((lbl, idx) => (
              <option key={lbl} value={String(idx + 1)}>
                {lbl}
              </option>
            ))}
          </select>

          <select
            value={ageGroupFilter}
            onChange={(e) => setAgeGroupFilter(e.target.value)}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            aria-label="Tranche d’âge"
          >
            <option value="">Toutes tranches d’âge</option>
            {AGE_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={statusScope}
            onChange={(e) => setStatusScope(e.target.value as 'analyse_valide' | 'all')}
            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
            aria-label="Statut dossiers"
          >
            <option value="analyse_valide">Dossiers validés uniquement (VERT)</option>
            <option value="all">Tous dossiers (validés + en cours)</option>
          </select>
        </div>
      </div>

      {/* Empty State when no validated dossiers match */}
      {baseDossiers.length === 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Aucun dossier validé correspondant aux filtres</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Les statistiques officielles n’affichent que les dossiers validés (statut VERT : ANALYSE ET VALIDÉ) sans simulation fictive. Ouvrez le Centre d’analyse pour analyser et valider un dossier.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('dossiers')}
            className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg shrink-0"
          >
            Aller au Centre d’analyse
          </button>
        </div>
      )}

      {/* 4 Strictly Separated Category KPIs (Dossiers count vs Indicators count) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {categoryStats.map((cat) => (
          <div
            key={cat.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                {cat.label}
              </p>
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                style={{ backgroundColor: cat.accentColor }}
                aria-hidden="true"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-[11px] text-slate-500">Dossiers uniques</p>
                <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {cat.uniqueDossiersCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Indicateurs associés</p>
                <p className="text-2xl font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                  {cat.indicatorsAssociationsCount}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums pt-1 border-t border-slate-100 dark:border-slate-800">
              <span>Conformité moy. : {cat.avgConformity}/100</span>
              <span>Risque moy. : {cat.avgRisk}/100</span>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Power BI Style Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Comparaison séparée des 4 catégories (Dossiers vs Indicateurs) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            1. Dossiers vs Indicateurs par catégorie (sans mélange)
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="uniqueDossiersCount" name="Dossiers uniques" fill="#0F172A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="indicatorsAssociationsCount" name="Indicateurs cochés" fill="#0284C7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Évolution temporelle séparée (4 courbes) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            2. Évolution mensuelle séparée des 4 catégories
          </h3>
          {monthlySeries.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              Aucune donnée mensuelle disponible pour ces filtres.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="catA" name="A. Exploit. (tent.)" stroke="#DC2626" strokeWidth={2} />
                  <Line type="monotone" dataKey="catB" name="B. Migr. irrég. (tent.)" stroke="#D97706" strokeWidth={2} />
                  <Line type="monotone" dataKey="catC" name="C. Exploit. (vict.)" stroke="#7C3AED" strokeWidth={2} />
                  <Line type="monotone" dataKey="catD" name="D. Migr. irrég. (vict.)" stroke="#0284C7" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 3. Répartition par pays */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            3. Volume par pays (Dossiers vs Indicateurs)
          </h3>
          {countryChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              Aucun pays enregistré pour ces filtres.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={countryChartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="country" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="dossiers" name="Dossiers" fill="#0F172A" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="indicateurs" name="Indicateurs" fill="#0EA5E9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 4. Tranches d'âge & Indicateurs fréquents */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            4. Répartition par tranche d’âge
          </h3>
          {ageChartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              Aucune répartition par tranche d’âge disponible.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ageChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="ageGroup" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="dossiersCount" name="Dossiers" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Indicators Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          Indicateurs les plus fréquents (comptage distinct par catégorie)
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
              <th className="py-2.5 px-4">Catégorie & Indicateur</th>
              <th className="py-2.5 px-4 text-right">Occurrences</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {topIndicatorsData.length === 0 ? (
              <tr>
                <td colSpan={2} className="py-6 text-center text-slate-500">
                  Aucun indicateur comptabilisé pour les filtres actifs.
                </td>
              </tr>
            ) : (
              topIndicatorsData.map((row) => (
                <tr key={row.label}>
                  <td className="py-2.5 px-4 font-medium">{row.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{row.count}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
