import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  ExternalLink,
  FileBadge2,
  Flag,
  Globe,
  HelpCircle,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import {
  CredibilityDeductionSummary,
  ExtractedVerificationEntities,
  ResourceExistenceStatus,
} from '../types/domain';
import { countExtractedEntities } from '../utils/entityExtractor';
import { makeVerificationKey } from '../utils/credibilityCalculator';

interface ExtractedEntitiesPanelProps {
  entities: ExtractedVerificationEntities;
  title?: string;
  subtitle?: string;
  verifications?: Record<string, ResourceExistenceStatus | null>;
  onToggleVerification?: (key: string, status: ResourceExistenceStatus | null) => void;
  deduction?: CredibilityDeductionSummary | null;
}

function normalizeUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isFreeWebmail(email: string): boolean {
  return /@(gmail\.com|yahoo\.[a-z.]+|hotmail\.[a-z.]+|outlook\.[a-z.]+|live\.[a-z.]+|yandex\.[a-z.]+|proton\.me|protonmail\.com|mail\.ru)$/i.test(
    email.trim()
  );
}

export const ExtractedEntitiesPanel: React.FC<ExtractedEntitiesPanelProps> = ({
  entities,
  title = 'Données et ressources extraites pour vérification par l’équipe',
  subtitle = 'Cochez « Existe » ou « Inexistante » devant chaque ressource identifiée pour calculer automatiquement le taux de crédibilité et déduire la nature du dossier.',
  verifications,
  onToggleVerification,
  deduction,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const totalCount = countExtractedEntities(entities);

  if (totalCount === 0) {
    return null;
  }

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const groups: Array<{
    key: keyof ExtractedVerificationEntities;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    mode?: 'email' | 'website' | 'location' | 'default';
  }> = [
    { key: 'emails', label: 'Adresses e-mail', Icon: Mail, mode: 'email' },
    { key: 'phones', label: 'Téléphones / WhatsApp', Icon: Phone, mode: 'default' },
    { key: 'websites', label: 'Sites web & URLs', Icon: Globe, mode: 'website' },
    { key: 'socialNetworks', label: 'Réseaux sociaux & messageries', Icon: Share2, mode: 'default' },
    { key: 'addresses', label: 'Adresses physiques / postales', Icon: MapPin, mode: 'location' },
    { key: 'locations', label: 'Localités / Villes / Régions', Icon: Navigation, mode: 'location' },
    { key: 'countries', label: 'Pays concernés', Icon: Flag, mode: 'default' },
    { key: 'organizations', label: 'Organisations / Entités', Icon: Building2, mode: 'default' },
    { key: 'personNames', label: 'Personnes / Interlocuteurs', Icon: User, mode: 'default' },
    { key: 'identifiers', label: 'Identifiants légaux & références', Icon: FileBadge2, mode: 'default' },
    { key: 'financialMentions', label: 'Mentions financières & paiements', Icon: Coins, mode: 'default' },
    { key: 'datesAndDeadlines', label: 'Dates & échéances relevées', Icon: Calendar, mode: 'default' },
  ];

  const nonEmptyGroups = groups.filter((g) => (entities[g.key] || []).length > 0);
  const interactive = Boolean(onToggleVerification);

  const verdictTone =
    deduction?.deducedVerdictCode === 'offre_fiable'
      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
      : deduction?.deducedVerdictCode === 'indetermine'
      ? 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
      : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-900 text-amber-950 dark:text-amber-200';

  return (
    <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
        <div>
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            {title} ({totalCount})
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
      </div>

      {deduction && (
        <div className={`p-3.5 rounded-lg border space-y-2 ${verdictTone}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              {deduction.deducedVerdictCode === 'offre_fiable' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : deduction.deducedVerdictCode === 'indetermine' ? (
                <HelpCircle className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              )}
              <span>Déduction combinée (Ressources + Indicateurs) : {deduction.deducedVerdictLabel}</span>
            </div>
            <span className="font-mono text-[11px] font-semibold tabular-nums">
              Crédibilité : {deduction.combinedCredibilityScore}/100
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
            <div className="p-2 rounded bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800">
              <span className="text-slate-500 block">Ressources cochées</span>
              <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                {deduction.checkedResources} / {deduction.totalResources}
              </strong>
            </div>
            <div className="p-2 rounded bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800">
              <span className="text-emerald-700 dark:text-emerald-400 block">Taux « Existe »</span>
              <strong className="font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                {deduction.existenceRate}% ({deduction.existeCount})
              </strong>
            </div>
            <div className="p-2 rounded bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800">
              <span className="text-red-700 dark:text-red-400 block">Taux « Inexistante »</span>
              <strong className="font-mono tabular-nums text-red-800 dark:text-red-300">
                {deduction.inexistenceRate}% ({deduction.inexistanteCount})
              </strong>
            </div>
            <div className="p-2 rounded bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800">
              <span className="text-slate-500 block">Indicateurs retenus</span>
              <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                {deduction.indicatorCount}
              </strong>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed">{deduction.explanation}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {nonEmptyGroups.map(({ key, label, Icon, mode }) => {
          const items = entities[key] || [];
          return (
            <div
              key={key}
              className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
            >
              <p className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0" />
                <span>{label}</span>
                <span className="ml-auto font-mono text-[11px] text-slate-400">{items.length}</span>
              </p>

              <ul className="space-y-1.5">
                {items.map((item, idx) => {
                  const itemKey = `${key}:${idx}`;
                  const vKey = makeVerificationKey(key, item);
                  const currentStatus = verifications?.[vKey] ?? null;
                  const href = mode === 'website' ? normalizeUrl(item) : null;
                  const googleQuery = `https://www.google.com/search?q=${encodeURIComponent(item)}`;
                  const mapsQuery =
                    mode === 'location'
                      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item)}`
                      : null;

                  return (
                    <li
                      key={itemKey}
                      className={`p-2 rounded border space-y-1.5 ${
                        currentStatus === 'existe'
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                          : currentStatus === 'inexistante'
                          ? 'bg-red-50/50 dark:bg-red-950/20 border-red-200 dark:border-red-900'
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 break-all">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sky-700 dark:text-sky-400 hover:underline font-medium inline-flex items-center gap-1"
                            >
                              <span>{item}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-slate-800 dark:text-slate-200 font-medium">{item}</span>
                          )}
                          {mode === 'email' && isFreeWebmail(item) && (
                            <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px]">
                              Messagerie grand public
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyValue(itemKey, item)}
                            title="Copier"
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          >
                            {copiedKey === itemKey ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <a
                            href={googleQuery}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Rechercher sur Google pour vérifier"
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-700 dark:text-sky-400"
                          >
                            <Search className="w-3.5 h-3.5" />
                          </a>
                          {mapsQuery && (
                            <a
                              href={mapsQuery}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Localiser sur Google Maps"
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-400"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      {interactive && (
                        <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-emerald-800 dark:text-emerald-300 font-medium">
                            <input
                              type="checkbox"
                              checked={currentStatus === 'existe'}
                              onChange={() =>
                                onToggleVerification?.(vKey, currentStatus === 'existe' ? null : 'existe')
                              }
                              className="rounded border-emerald-400 text-emerald-700 focus:ring-emerald-600"
                            />
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>Existe</span>
                          </label>

                          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-red-800 dark:text-red-300 font-medium">
                            <input
                              type="checkbox"
                              checked={currentStatus === 'inexistante'}
                              onChange={() =>
                                onToggleVerification?.(vKey, currentStatus === 'inexistante' ? null : 'inexistante')
                              }
                              className="rounded border-red-400 text-red-700 focus:ring-red-600"
                            />
                            <XCircle className="w-3 h-3 shrink-0" />
                            <span>Inexistante</span>
                          </label>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
};
