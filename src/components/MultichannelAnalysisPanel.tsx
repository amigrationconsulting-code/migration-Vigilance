import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  Globe,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  CredibilityDeductionSummary,
  MultichannelAnalysisOutput,
  ResourceExistenceStatus,
} from '../types/domain';
import { ExtractedEntitiesPanel } from './ExtractedEntitiesPanel';

interface MultichannelAnalysisPanelProps {
  analysis: MultichannelAnalysisOutput;
  verifications?: Record<string, ResourceExistenceStatus | null>;
  onToggleVerification?: (key: string, status: ResourceExistenceStatus | null) => void;
  deduction?: CredibilityDeductionSummary | null;
}

export const MultichannelAnalysisPanel: React.FC<MultichannelAnalysisPanelProps> = ({
  analysis,
  verifications,
  onToggleVerification,
  deduction,
}) => {
  const { dualAiComparison, toolResults, scoreBreakdown } = analysis;

  return (
    <div className="space-y-5 text-xs">
      {/* Dual Scores + Official Conclusion */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <p className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">
            Conclusion analytique proposée
          </p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
            {analysis.officialConclusion}
          </p>
          <p className="text-[11px] text-slate-500 mt-2">{analysis.disclaimer}</p>
        </div>

        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wide text-emerald-800 dark:text-emerald-300 font-semibold">
              Indice de conformité des informations
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-3xl font-mono font-semibold tabular-nums text-emerald-800 dark:text-emerald-300 mt-2">
            {analysis.conformityIndex} / 100
          </p>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            {(scoreBreakdown?.conformityFactors || []).slice(0, 3).map((f, i) => (
              <li key={i}>+ {f}</li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wide text-red-800 dark:text-red-300 font-semibold">
              Indice de risque
            </span>
            <ShieldAlert className="w-4 h-4 text-red-700" />
          </div>
          <p className="text-3xl font-mono font-semibold tabular-nums text-red-800 dark:text-red-300 mt-2">
            {analysis.riskIndex} / 100
          </p>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            {(scoreBreakdown?.riskFactors || []).slice(0, 3).map((f, i) => (
              <li key={i}>! {f}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Executive Summary */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <p className="font-semibold text-slate-900 dark:text-white mb-1">Synthèse analytique</p>
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{analysis.executiveSummary}</p>
      </div>

      {/* Dual AI Comparison: Gemini vs ChatGPT */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <GitCompare className="w-4 h-4 text-sky-700" />
            <span>Comparaison indépendante : Gemini API vs ChatGPT (OpenAI)</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            OpenAI : {dualAiComparison.chatgptConfigured ? 'Connecté' : 'Non connecté (OPENAI_API_KEY absente)'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
            <div className="flex items-center justify-between font-semibold">
              <span>Gemini (Analyse + Grounding)</span>
              <span className="font-mono tabular-nums text-sky-700">
                Conf. {dualAiComparison.geminiConformityScore} · Risque {dualAiComparison.geminiRiskScore}
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300">{dualAiComparison.geminiSummary}</p>
          </div>

          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
            <div className="flex items-center justify-between font-semibold">
              <span>ChatGPT / OpenAI</span>
              <span className="font-mono tabular-nums text-slate-600">
                {dualAiComparison.chatgptConfigured
                  ? `Conf. ${dualAiComparison.chatgptConformityScore ?? 'N/C'} · Risque ${dualAiComparison.chatgptRiskScore ?? 'N/C'}`
                  : 'Non connecté'}
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300">{dualAiComparison.chatgptSummary}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div>
            <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Concordances relevées</p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
              {dualAiComparison.concordances.length ? (
                dualAiComparison.concordances.map((c, i) => <li key={i}>{c}</li>)
              ) : (
                <li>Aucune comparaison croisée disponible tant qu’OpenAI n’est pas connecté.</li>
              )}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-amber-700 dark:text-amber-400 mb-1">Divergences / Contradictions IA</p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
              {dualAiComparison.contradictions.length ? (
                dualAiComparison.contradictions.map((c, i) => <li key={i}>{c}</li>)
              ) : (
                <li>Aucune divergence majeure relevée.</li>
              )}
            </ul>
          </div>
        </div>
        {dualAiComparison.synthesisNote && (
          <p className="text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">
            {dualAiComparison.synthesisNote}
          </p>
        )}
      </div>

      {/* Facts vs Unverified Claims vs Contradictions + Cross-Source Verification */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Faits vérifiés</span>
          </p>
          <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
            {analysis.verifiedFacts.length ? analysis.verifiedFacts.map((x, i) => <li key={i}>{x}</li>) : <li>Aucun fait vérifié formellement.</li>}
          </ul>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="font-semibold text-amber-700 dark:text-amber-400 mb-1.5 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Affirmations non vérifiées</span>
          </p>
          <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
            {analysis.unverifiedClaims.length ? analysis.unverifiedClaims.map((x, i) => <li key={i}>{x}</li>) : <li>Aucune affirmation non vérifiée relevée.</li>}
          </ul>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="font-semibold text-red-700 dark:text-red-400 mb-1.5 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Contradictions & Cross-Source</span>
          </p>
          <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
            {[...analysis.contradictoryElements, ...analysis.crossSourceContradictions].length ? (
              [...analysis.contradictoryElements, ...analysis.crossSourceContradictions].map((x, i) => <li key={i}>{x}</li>)
            ) : (
              <li>Aucune contradiction inter-sources détectée.</li>
            )}
          </ul>
        </div>
      </div>

      {/* Real External Verification Tools Matrix */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <Terminal className="w-4 h-4 text-sky-700" />
          <span>Journal réel des outils techniques & API de vérification</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-2 px-3">Outil / Connecteur</th>
                <th className="py-2 px-3">État réel</th>
                <th className="py-2 px-3">Résultat et constats techniques</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {toolResults.map((tool) => (
                <tr key={tool.toolId}>
                  <td className="py-2 px-3 font-medium align-top whitespace-nowrap">{tool.toolName}</td>
                  <td className="py-2 px-3 align-top whitespace-nowrap font-mono text-[11px]">
                    <span
                      className={
                        tool.status === 'connecte'
                          ? 'text-emerald-700 font-semibold'
                          : tool.status === 'erreur'
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-500'
                      }
                    >
                      {tool.status === 'connecte'
                        ? 'Connecté'
                        : tool.status === 'non_configure'
                        ? 'Non connecté'
                        : tool.status === 'erreur'
                        ? 'Erreur / Quota'
                        : 'Non applicable'}
                    </span>
                  </td>
                  <td className="py-2 px-3 align-top">
                    <p className="text-slate-800 dark:text-slate-200">{tool.summary}</p>
                    {tool.findings.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
                        {tool.findings.slice(0, 5).map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Extracted Entities + Existe / Inexistante Verification */}
      <ExtractedEntitiesPanel
        entities={analysis.extractedEntities}
        verifications={verifications}
        onToggleVerification={onToggleVerification}
        deduction={deduction}
      />

      {/* Web Sources */}
      {analysis.webSources.length > 0 && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <p className="font-semibold flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-sky-700" />
            <span>Sources Web consultées ({analysis.webSources.length})</span>
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {analysis.webSources.map((s, idx) => (
              <a
                key={idx}
                href={s.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-sky-700 dark:text-sky-400"
              >
                <span className="truncate">{s.title}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
