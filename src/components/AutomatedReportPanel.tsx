import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Globe,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  AUTHENTICITY_VERDICT_LABELS,
  AutomatedAuthenticityVerdict,
  AutomatedVerificationReport,
} from '../types/domain';
import { exportVerificationAnalysisPdf } from '../services/pdfService';
import { ExtractedEntitiesPanel } from './ExtractedEntitiesPanel';

interface AutomatedReportPanelProps {
  report: AutomatedVerificationReport;
  reference: string;
  subjectTitle: string;
  organizationName?: string;
  destinationCountry?: string;
}

function getVerdictStyles(verdict: AutomatedAuthenticityVerdict) {
  switch (verdict) {
    case 'authentique_probable':
      return {
        box: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200',
        bar: 'bg-emerald-600',
        Icon: ShieldCheck,
      };
    case 'douteux_a_verifier':
      return {
        box: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200',
        bar: 'bg-amber-500',
        Icon: AlertTriangle,
      };
    case 'haut_risque_suspect':
      return {
        box: 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-900 text-orange-900 dark:text-orange-200',
        bar: 'bg-orange-600',
        Icon: ShieldAlert,
      };
    case 'indicateurs_fraude_majeurs':
      return {
        box: 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200',
        bar: 'bg-red-600',
        Icon: ShieldAlert,
      };
  }
}

export const AutomatedReportPanel: React.FC<AutomatedReportPanelProps> = ({
  report,
  reference,
  subjectTitle,
  organizationName,
  destinationCountry,
}) => {
  const styles = getVerdictStyles(report.authenticityVerdict);
  const VerdictIcon = styles.Icon;
  const score = Math.max(0, Math.min(100, Number(report.authenticityScore ?? 0)));

  return (
    <div className="space-y-4 text-xs">
      {/* Verdict & Score Banner */}
      <div className={`p-4 rounded-xl border ${styles.box} space-y-3`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <VerdictIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] uppercase tracking-wide font-semibold opacity-80">
                Rapport automatisé d’authenticité & vérification Internet
              </p>
              <h4 className="text-sm font-semibold mt-0.5">
                {AUTHENTICITY_VERDICT_LABELS[report.authenticityVerdict] || report.verdictLabel}
              </h4>
              {report.verdictLabel && (
                <p className="text-[11px] mt-0.5 opacity-90">{report.verdictLabel}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-[11px] opacity-80">Indice de confiance</p>
              <p className="text-base font-mono font-bold">{score} / 100</p>
            </div>
            <button
              type="button"
              onClick={() =>
                exportVerificationAnalysisPdf({
                  reference,
                  subjectTitle,
                  organizationName,
                  destinationCountry,
                  report,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 font-medium"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Exporter PDF</span>
            </button>
          </div>
        </div>

        <div className="w-full h-2 bg-white/70 dark:bg-slate-950/60 rounded-full overflow-hidden">
          <div className={`h-full ${styles.bar}`} style={{ width: `${score}%` }} />
        </div>
      </div>

      {/* Executive Summary */}
      <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5">
        <p className="font-semibold text-slate-800 dark:text-slate-100">Synthèse analytique</p>
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
          {report.executiveSummary}
        </p>
      </div>

      {/* Web Search Findings + Entity + Official Procedure */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2">
          <p className="font-semibold text-sky-800 dark:text-sky-400 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>Constats issus d’Internet et des moteurs de recherche</span>
          </p>
          {report.webVerificationFindings.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {report.webVerificationFindings.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">Aucun constat Web spécifique remonté.</p>
          )}
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2">
          <p className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Anomalies formelles et signaux techniques</span>
          </p>
          {report.documentAndTechnicalAnomalies.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {report.documentAndTechnicalAnomalies.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Aucune anomalie formelle critique détectée.</span>
            </p>
          )}
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5">
          <p className="font-semibold text-slate-800 dark:text-slate-100">Vérification de l’organisation / entité</p>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{report.organizationCheck}</p>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5">
          <p className="font-semibold text-slate-800 dark:text-slate-100">
            Comparaison avec les procédures officielles
          </p>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{report.officialProcedureComparison}</p>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5">
          <p className="font-semibold text-slate-800 dark:text-slate-100">Éléments manquants ou non vérifiés</p>
          {report.missingOrUnverifiedElements.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {report.missingOrUnverifiedElements.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">Aucun élément critique manquant.</p>
          )}
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-1.5">
          <p className="font-semibold text-emerald-700 dark:text-emerald-400">Actions recommandées pour l’agent</p>
          {report.recommendedActionsForAgent.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {report.recommendedActionsForAgent.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">Poursuivre la validation humaine standard.</p>
          )}
        </div>
      </div>

      {/* Extracted Verifiable Entities */}
      {report.extractedEntities && <ExtractedEntitiesPanel entities={report.extractedEntities} />}

      {/* Live Web Sources & Search Queries Executed */}
      {((report.webSources && report.webSources.length > 0) ||
        (report.searchQueriesUsed && report.searchQueriesUsed.length > 0)) && (
        <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2.5">
          {report.searchQueriesUsed && report.searchQueriesUsed.length > 0 && (
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1">
                <Search className="w-3.5 h-3.5" />
                <span>Requêtes exécutées sur les moteurs de recherche</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {report.searchQueriesUsed.map((q, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                  >
                    {q}
                  </span>
                ))}
              </div>
            </div>
          )}

          {report.webSources && report.webSources.length > 0 && (
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Sources Internet consultées ({report.webSources.length})
              </p>
              <ul className="space-y-1">
                {report.webSources.map((src, idx) => (
                  <li key={idx}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 hover:underline break-all"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span>{src.title || src.uri}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="p-2.5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-lg text-[11px] text-amber-900 dark:text-amber-200">
        <strong>Note institutionnelle :</strong> {report.disclaimer} Généré le{' '}
        {new Date(report.generatedAt).toLocaleString('fr-FR')}.
      </div>
    </div>
  );
};
