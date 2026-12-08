import React, { useMemo, useState } from 'react';
import { MapPin, Shield, Plus } from 'lucide-react';
import { LocationNode, MigrationReport, UserProfile, VerificationCase } from '../types/domain';
import { createGenericRecord } from '../services/firestoreService';

interface RiskMapModuleProps {
  reports: MigrationReport[];
  cases: VerificationCase[];
  locations: LocationNode[];
  currentUser: UserProfile;
  onRefresh: () => Promise<void>;
}

interface GeoNode {
  name: string;
  country: string;
  region: string;
  x: number;
  y: number;
}

// Aggregated regional centroids (Côte d'Ivoire + extensible West/North African corridors)
const COTE_DIVOIRE_REGIONS: GeoNode[] = [
  { name: 'District d’Abidjan', country: 'Côte d’Ivoire', region: 'District d’Abidjan', x: 265, y: 300 },
  { name: 'Lagunes', country: 'Côte d’Ivoire', region: 'Lagunes', x: 245, y: 285 },
  { name: 'Comoé', country: 'Côte d’Ivoire', region: 'Comoé', x: 315, y: 270 },
  { name: 'Gôh-Djiboua', country: 'Côte d’Ivoire', region: 'Gôh-Djiboua', x: 205, y: 275 },
  { name: 'Bas-Sassandra', country: 'Côte d’Ivoire', region: 'Bas-Sassandra', x: 145, y: 315 },
  { name: 'Sassandra-Marahoué', country: 'Côte d’Ivoire', region: 'Sassandra-Marahoué', x: 185, y: 220 },
  { name: 'District de Yamoussoukro', country: 'Côte d’Ivoire', region: 'District de Yamoussoukro', x: 225, y: 225 },
  { name: 'Lacs', country: 'Côte d’Ivoire', region: 'Lacs', x: 260, y: 220 },
  { name: 'Vallée du Bandama', country: 'Côte d’Ivoire', region: 'Vallée du Bandama', x: 230, y: 170 },
  { name: 'Montagnes', country: 'Côte d’Ivoire', region: 'Montagnes', x: 105, y: 200 },
  { name: 'Woroba', country: 'Côte d’Ivoire', region: 'Woroba', x: 150, y: 145 },
  { name: 'Savanes', country: 'Côte d’Ivoire', region: 'Savanes', x: 215, y: 85 },
  { name: 'Denguélé', country: 'Côte d’Ivoire', region: 'Denguélé', x: 110, y: 90 },
  { name: 'Zanzan', country: 'Côte d’Ivoire', region: 'Zanzan', x: 310, y: 145 },
];

const AFRICAN_CORRIDOR_COUNTRIES: GeoNode[] = [
  { name: 'Côte d’Ivoire', country: 'Côte d’Ivoire', region: 'National', x: 130, y: 230 },
  { name: 'Sénégal', country: 'Sénégal', region: 'National', x: 65, y: 185 },
  { name: 'Mali', country: 'Mali', region: 'National', x: 130, y: 170 },
  { name: 'Burkina Faso', country: 'Burkina Faso', region: 'National', x: 165, y: 195 },
  { name: 'Guinée', country: 'Guinée', region: 'National', x: 95, y: 215 },
  { name: 'Ghana', country: 'Ghana', region: 'National', x: 175, y: 235 },
  { name: 'Nigéria', country: 'Nigéria', region: 'National', x: 230, y: 220 },
  { name: 'Niger', country: 'Niger', region: 'National', x: 215, y: 170 },
  { name: 'Maroc', country: 'Maroc', region: 'National', x: 115, y: 75 },
  { name: 'Tunisie', country: 'Tunisie', region: 'National', x: 210, y: 70 },
];

export const RiskMapModule: React.FC<RiskMapModuleProps> = ({
  reports,
  cases,
  locations,
  currentUser,
  onRefresh,
}) => {
  const [scope, setScope] = useState<'ci' | 'africa'>('ci');
  const [periodFilter, setPeriodFilter] = useState<'all' | '30d' | '90d' | '365d'>('all');
  const [riskFilter, setRiskFilter] = useState('');
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [showAddLoc, setShowAddLoc] = useState(false);

  const [locCountry, setLocCountry] = useState('Côte d’Ivoire');
  const [locRegion, setLocRegion] = useState('');
  const [locLocality, setLocLocality] = useState('');

  const cutoff = useMemo(() => {
    if (periodFilter === 'all') return null;
    const d = new Date();
    d.setDate(d.getDate() - (periodFilter === '30d' ? 30 : periodFilter === '90d' ? 90 : 365));
    return d.toISOString().slice(0, 10);
  }, [periodFilter]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (cutoff && r.receivedAt < cutoff) return false;
      if (riskFilter && r.riskType !== riskFilter) return false;
      return true;
    });
  }, [reports, cutoff, riskFilter]);

  const riskTypes = useMemo(() => Array.from(new Set(reports.map((r) => r.riskType))).sort(), [reports]);

  const aggregatedRegions = useMemo(() => {
    const map = new Map<string, { count: number; localities: Set<string>; risks: Map<string, number> }>();
    filteredReports.forEach((r) => {
      const key = scope === 'ci' ? r.region : r.country;
      const cur = map.get(key) || { count: 0, localities: new Set(), risks: new Map() };
      cur.count += 1;
      if (r.locality) cur.localities.add(r.locality);
      cur.risks.set(r.riskType, (cur.risks.get(r.riskType) || 0) + 1);
      map.set(key, cur);
    });
    return map;
  }, [filteredReports, scope]);

  const destinationBreakdown = useMemo(() => {
    const m = new Map<string, number>();
    cases.forEach((c) => m.set(c.destinationCountry, (m.get(c.destinationCountry) || 0) + 1));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [cases]);

  const nodes = scope === 'ci' ? COTE_DIVOIRE_REGIONS : AFRICAN_CORRIDOR_COUNTRIES;

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locRegion.trim() || !locLocality.trim()) return;
    await createGenericRecord(
      'locations',
      'loc',
      {
        country: locCountry.trim(),
        region: locRegion.trim(),
        locality: locLocality.trim(),
        latitude: 5.34,
        longitude: -4.02,
      },
      currentUser,
      'AJOUT_LOCALITE_CARTE',
      `${locLocality} (${locRegion})`
    );
    setLocRegion('');
    setLocLocality('');
    setShowAddLoc(false);
    await onRefresh();
  };

  const selectedStats = selectedNode ? aggregatedRegions.get(selectedNode) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">MIGRATION RISK MAP</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Cartographie interactive agrégée des tendances en Côte d’Ivoire et sur les corridors africains. Aucune adresse personnelle n’est affichée.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setScope('ci');
              setSelectedNode(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
              scope === 'ci' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
            }`}
          >
            Côte d’Ivoire (Régions)
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('africa');
              setSelectedNode(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
              scope === 'africa' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
            }`}
          >
            Extension Pays Africains
          </button>
          <button
            type="button"
            onClick={() => setShowAddLoc((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Référencer localité</span>
          </button>
        </div>
      </div>

      <div className="p-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
        <Shield className="w-4 h-4 text-sky-700 shrink-0" />
        <span>
          Protection territoriale : seules des données géographiques agrégées par région et localité sont représentées, garantissant l’anonymat des déclarants et victimes.
        </span>
      </div>

      {showAddLoc && (
        <form onSubmit={handleAddLocation} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input type="text" value={locCountry} onChange={(e) => setLocCountry(e.target.value)} placeholder="Pays" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          <input type="text" value={locRegion} onChange={(e) => setLocRegion(e.target.value)} placeholder="Région" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          <input type="text" value={locLocality} onChange={(e) => setLocLocality(e.target.value)} placeholder="Localité" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium">Enregistrer localité</button>
        </form>
      )}

      {/* Temporal & Risk Filters */}
      <div className="flex flex-wrap gap-3 text-xs">
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as 'all' | '30d' | '90d' | '365d')}
          className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="all">Toute période</option>
          <option value="30d">30 derniers jours</option>
          <option value="90d">90 derniers jours</option>
          <option value="365d">12 derniers mois</option>
        </select>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Tous types de risques</option>
          {riskTypes.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Vector Geo Map */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">
              {scope === 'ci' ? 'Carte régionale agrégée — Côte d’Ivoire' : 'Corridors régionaux — Extension Afrique'}
            </span>
            <span className="text-slate-500 font-mono">{filteredReports.length} signalement(s) agrégés</span>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
            <svg viewBox="0 0 420 380" className="w-full h-[360px]" role="img" aria-label="Carte des risques migratoires">
              {/* Stylized territorial silhouette */}
              {scope === 'ci' ? (
                <path
                  d="M95,70 L215,50 L310,95 L345,215 L325,310 L240,315 L145,335 L95,285 L75,180 Z"
                  fill="currentColor"
                  className="text-slate-200 dark:text-slate-800 stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth="2"
                />
              ) : (
                <path
                  d="M40,175 L85,65 L235,55 L295,145 L265,260 L185,270 L110,255 L45,220 Z"
                  fill="currentColor"
                  className="text-slate-200 dark:text-slate-800 stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth="2"
                />
              )}

              {nodes.map((node) => {
                const stat = aggregatedRegions.get(node.name);
                const count = stat?.count || 0;
                const radius = count === 0 ? 6 : Math.min(22, 8 + count * 3);
                const isSelected = selectedNode === node.name;
                return (
                  <g
                    key={node.name}
                    onClick={() => setSelectedNode(node.name)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={radius}
                      fill={count > 0 ? (isSelected ? '#0284C7' : '#DC2626') : '#64748B'}
                      fillOpacity={count > 0 ? 0.8 : 0.45}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={node.x}
                      y={node.y + radius + 11}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-300 text-[9px] font-medium"
                    >
                      {node.name.replace('District de ', '').replace('District d’', '')} ({count})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Regional & Destination Analytics */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-sky-700" />
              <span>{selectedNode ? `Détail agrégé : ${selectedNode}` : 'Sélectionnez une zone sur la carte'}</span>
            </h3>
            {selectedNode ? (
              selectedStats ? (
                <div className="space-y-2">
                  <p>
                    Signalements agrégés : <strong className="font-mono">{selectedStats.count}</strong>
                  </p>
                  <p>
                    Localités mentionnées : {Array.from(selectedStats.localities).join(', ') || 'Non précisées'}
                  </p>
                  <div>
                    <p className="font-semibold mb-1">Répartition des risques :</p>
                    <ul className="space-y-1">
                      {Array.from(selectedStats.risks.entries()).map(([risk, n]) => (
                        <li key={risk} className="flex justify-between">
                          <span>{risk}</span>
                          <span className="font-mono">{n}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500">Aucun signalement enregistré pour cette zone sur la période sélectionnée.</p>
              )
            ) : (
              <p className="text-slate-500">
                Cliquez sur un marqueur régional ou national pour consulter les localités et typologies agrégées.
              </p>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Répartition par destination migratoire</h3>
            {destinationBreakdown.length === 0 ? (
              <p className="text-slate-500">Aucune destination enregistrée dans les dossiers de vérification.</p>
            ) : (
              <div className="space-y-2">
                {destinationBreakdown.map(([country, count]) => (
                  <div key={country} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                    <span>{country}</span>
                    <span className="font-mono font-semibold">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 text-xs">
            <h3 className="text-sm font-semibold">Localités référencées ({locations.length})</h3>
            {locations.length === 0 ? (
              <p className="text-slate-500">Aucune localité additionnelle référencée.</p>
            ) : (
              <div className="max-h-32 overflow-y-auto space-y-1">
                {locations.map((l) => (
                  <p key={l.id}>{l.locality} · {l.region} ({l.country})</p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
