import React, { useState } from 'react';
import { Bot, AlertTriangle, Check, Edit3, X, Sparkles, CheckCircle2, AlertCircle, Globe, MessageSquareText } from 'lucide-react';
import {
  AiAnalysisRecord,
  AutomatedVerificationReport,
  DossierRecord,
  MigrationProcedure,
  OrganizationRecord,
  UserProfile,
} from '../types/domain';
import { DOSSIER_CATEGORIES } from '../data/indicatorsCatalog';
import { auth } from '../firebase';
import { createGenericRecord, runDeepVerificationApi, updateGenericRecord } from '../services/firestoreService';
import { AutomatedReportPanel } from '../components/AutomatedReportPanel';
import { ExtractedEntitiesPanel } from '../components/ExtractedEntitiesPanel';
import { extractDeterministicEntities, serializeBoundedJson } from '../utils/entityExtractor';
import { validateAnalysisRelevance } from '../utils/relevanceValidator';

interface AiAssistantModuleProps {
  analyses: AiAnalysisRecord[];
  procedures: MigrationProcedure[];
  organizations?: OrganizationRecord[];
  dossiers: DossierRecord[];
  currentUser: UserProfile;
  onRefresh: () => Promise<void>;
}

interface StructuredAiResult {
  summary: string;
  promisesOrKeyFacts: string[];
  anomaliesAndRiskIndicators: string[];
  missingInformation: string[];
  verificationChecklist: string[];
  draftDocument: string;
}

const ANALYSIS_MODES: Array<{ id: AiAnalysisRecord['analysisType']; label: string; desc: string }> = [
  { id: 'question_experte', label: 'Question experte (9 domaines)', desc: 'Droit international, traite, exploitation, fact-checking' },
  { id: 'offre', label: 'Analyse des offres', desc: 'Promesses, conditions, paiements, incohérences' },
  { id: 'contrat', label: 'Analyse des contrats', desc: 'Extraction des clauses et points inhabituels' },
  { id: 'message', label: 'Analyse des messages', desc: 'Pressions financières, promesses irréalistes' },
  { id: 'comparatif', label: 'Analyse comparative', desc: 'Confrontation avec la bibliothèque officielle' },
  { id: 'redaction', label: 'Assistance à la rédaction', desc: 'Notes, résumés et projets de synthèses' },
  { id: 'tendances', label: 'Analyse des tendances', desc: 'Synthèse anonymisée des 4 catégories A/B/C/D' },
];

const EXPERT_DOMAINS: Array<{ label: string; promptPrefix: string }> = [
  {
    label: 'Migrations internationales',
    promptPrefix: '[Domaine : Migrations internationales] Quelles vérifications réglementaires appliquer pour : ',
  },
  {
    label: 'Exploitation moderne',
    promptPrefix: '[Domaine : Exploitation moderne] Quels indicateurs de travail forcé ou servitude pour dette analyser dans : ',
  },
  {
    label: 'Traite des personnes',
    promptPrefix: '[Domaine : Traite des personnes — Protocole de Palerme] Comment qualifier les indices suivants : ',
  },
  {
    label: 'Trafic de migrants',
    promptPrefix: '[Domaine : Trafic illicite de migrants] Comment distinguer le trafic du recrutement illégal dans : ',
  },
  {
    label: 'Migration irrégulière',
    promptPrefix: '[Domaine : Migration irrégulière] Quels risques juridiques et sécuritaires caractérisent : ',
  },
  {
    label: 'Droit international',
    promptPrefix: '[Domaine : Droit international & consulats] Quelles règles conventionnelles s’appliquent à : ',
  },
  {
    label: 'Fact-checking',
    promptPrefix: '[Domaine : Fact-checking] Quel protocole de corroboration multi-sources utiliser pour : ',
  },
  {
    label: 'Vérification documentaire',
    promptPrefix: '[Domaine : Vérification documentaire] Quels éléments techniques contrôler sur ce type de pièce : ',
  },
  {
    label: 'Analyse des risques',
    promptPrefix: '[Domaine : Analyse des risques] Comment pondérer conformité et risque sur la situation suivante : ',
  },
];

export const AiAssistantModule: React.FC<AiAssistantModuleProps> = ({
  analyses,
  procedures,
  organizations = [],
  dossiers,
  currentUser,
  onRefresh,
}) => {
  const [analysisType, setAnalysisType] = useState<AiAnalysisRecord['analysisType']>('question_experte');
  const [useWebGrounding, setUseWebGrounding] = useState(true);
  const [orgName, setOrgName] = useState('');
  const [destCountry, setDestCountry] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [inputContent, setInputContent] = useState('');
  const [selectedProcId, setSelectedProcId] = useState('');
  const [linkedDossierId, setLinkedDossierId] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [latestResult, setLatestResult] = useState<{
    recordId: string;
    result: StructuredAiResult;
    disclaimer: string;
    reviewStatus: AiAnalysisRecord['reviewStatus'];
  } | null>(null);
  const [webDeepReport, setWebDeepReport] = useState<{
    recordId: string;
    report: AutomatedVerificationReport;
    reviewStatus: AiAnalysisRecord['reviewStatus'];
  } | null>(null);
  const [reviewerNotes, setReviewerNotes] = useState('');

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    let payloadText = inputContent.trim();
    if (analysisType === 'tendances' && !payloadText) {
      payloadText = `Total dossiers analysés : ${dossiers.length} (${dossiers.filter((d) => d.statut === 'analyse_valide').length} validés).`;
    }
    if (payloadText.length < 10) {
      setFeedback({ type: 'err', text: 'Veuillez saisir une question ou un contenu d’au moins 10 caractères.' });
      return;
    }

    if (analysisType !== 'tendances') {
      const rel = validateAnalysisRelevance({
        title: orgName ? `${analysisType} ${orgName}` : analysisType,
        rawText: payloadText,
        url: websiteUrl,
        organizationName: orgName,
        destinationCountry: destCountry,
        isExpertQuestion: analysisType === 'question_experte',
      });
      if (!rel.valid) {
        setFeedback({ type: 'err', text: rel.reason || 'Contenu rejeté automatiquement : hors sujet.' });
        return;
      }
    }

    const proc = procedures.find((p) => p.id === selectedProcId);
    const officialContext = proc
      ? `Pays: ${proc.country} | Procédure: ${proc.procedureType} | Autorité: ${proc.competentAuthority} | Conditions: ${proc.officialConditions} | Frais: ${proc.officialFees || 'N/C'} | URL: ${proc.officialUrl}`
      : undefined;

    const trendSummary =
      analysisType === 'tendances'
        ? JSON.stringify({
            totalDossiers: dossiers.length,
            validatedDossiers: dossiers.filter((d) => d.statut === 'analyse_valide').length,
            separatedByCategory: DOSSIER_CATEGORIES.map((c) => {
              const sub = dossiers.filter((d) => d.category === c.id && d.statut === 'analyse_valide');
              return {
                category: c.label,
                dossiersCount: sub.length,
                indicatorsCount: sub.reduce((acc, d) => acc + (d.indicatorIds?.length || 0), 0),
              };
            }),
          })
        : undefined;

    setLoading(true);
    try {
      if (useWebGrounding && ['offre', 'contrat', 'message', 'comparatif'].includes(analysisType)) {
        const report = await runDeepVerificationApi({
          subjectType: 'offer',
          title: `Analyse ${analysisType}${orgName ? ` — ${orgName}` : ''}`,
          proposalType: analysisType,
          organizationName: orgName.trim() || undefined,
          destinationCountry: destCountry.trim() || undefined,
          websiteUrl: websiteUrl.trim() || undefined,
          rawText: officialContext ? `${payloadText}\n\n[Référentiel sélectionné]\n${officialContext}` : payloadText,
          procedures,
          organizations,
        });

        const recordId = await createGenericRecord(
          'aiAnalyses',
          'ai',
          {
            analysisType,
            inputSummary: payloadText.slice(0, 950),
            aiOutput: serializeBoundedJson(report as unknown as Record<string, unknown>, 14500),
            disclaimer: report.disclaimer,
            reviewStatus: 'en_attente_revue',
            linkedCaseId: linkedDossierId || undefined,
          },
          currentUser,
          'EXECUTION_ANALYSE_WEB_IA',
          `Mode ${analysisType} (Google Search)`
        );

        setLatestResult(null);
        setWebDeepReport({
          recordId,
          report,
          reviewStatus: 'en_attente_revue',
        });
        setReviewerNotes('');
        await onRefresh();
        return;
      }

      const token = await auth.currentUser?.getIdToken();
      const resp = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          analysisType,
          content: payloadText,
          officialContext,
          trendDataSummary: trendSummary,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Échec de l’analyse IA.');
      }

      const aiOutputStr = serializeBoundedJson((data.result || {}) as Record<string, unknown>, 14500);
      const recordId = await createGenericRecord(
        'aiAnalyses',
        'ai',
        {
          analysisType,
          inputSummary: payloadText.slice(0, 950),
          aiOutput: aiOutputStr,
          disclaimer: data.disclaimer,
          reviewStatus: 'en_attente_revue',
          linkedCaseId: linkedDossierId || undefined,
        },
        currentUser,
        'EXECUTION_ANALYSE_IA',
        `Mode ${analysisType}`
      );

      setWebDeepReport(null);
      setLatestResult({
        recordId,
        result: data.result as StructuredAiResult,
        disclaimer: data.disclaimer,
        reviewStatus: 'en_attente_revue',
      });
      setReviewerNotes('');
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur lors de l’appel à l’assistant IA.' });
    } finally {
      setLoading(false);
    }
  };

  const handleReviewDecision = async (status: 'acceptee' | 'corrigee' | 'rejetee') => {
    const activeId = latestResult?.recordId || webDeepReport?.recordId;
    if (!activeId) return;
    try {
      await updateGenericRecord(
        'aiAnalyses',
        activeId,
        {
          reviewStatus: status,
          reviewerNotes: reviewerNotes.trim() || undefined,
        },
        currentUser,
        `REVUE_HUMAINE_IA_${status.toUpperCase()}`
      );
      if (latestResult) setLatestResult({ ...latestResult, reviewStatus: status });
      if (webDeepReport) setWebDeepReport({ ...webDeepReport, reviewStatus: status });
      await onRefresh();
      setFeedback({ type: 'ok', text: `Décision humaine enregistrée : ${status}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de la mise à jour.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Bot className="w-6 h-6 text-sky-700" />
          <span>Assistant IA spécialisé (9 domaines)</span>
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          Spécialisé en migrations internationales, exploitation moderne, traite des personnes, trafic de migrants, migration irrégulière, droit international, fact-checking, vérification documentaire et analyse des risques.
        </p>
      </div>

      <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Avertissement obligatoire :</strong> Analyse assistée par intelligence artificielle. L’assistant ne prononce aucune culpabilité automatique et n’invente aucune source. Validation humaine requise.
        </span>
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

      {/* Mode Selector */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {ANALYSIS_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setAnalysisType(m.id)}
            className={`text-left p-3 rounded-xl border transition-colors ${
              analysisType === m.id
                ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-sky-600'
            }`}
          >
            <p className="text-xs font-semibold">{m.label}</p>
            <p className={`text-[11px] mt-1 ${analysisType === m.id ? 'text-slate-200' : 'text-slate-500'}`}>
              {m.desc}
            </p>
          </button>
        ))}
      </div>

      <form
        onSubmit={handleAnalyze}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs"
      >
        {analysisType === 'question_experte' && (
          <div className="space-y-2">
            <p className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <MessageSquareText className="w-3.5 h-3.5 text-sky-700" />
              <span>Domaines d’expertise (cliquer pour amorcer une question)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {EXPERT_DOMAINS.map((dom) => (
                <button
                  key={dom.label}
                  type="button"
                  onClick={() => setInputContent(dom.promptPrefix)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-sky-600 text-[11px] font-medium"
                >
                  {dom.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysisType === 'comparatif' && (
            <div>
              <label className="block font-medium mb-1">Procédure officielle de référence</label>
              <select
                value={selectedProcId}
                onChange={(e) => setSelectedProcId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="">Sélectionner une fiche officielle...</option>
                {procedures.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.country} — {p.procedureType}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block font-medium mb-1">Associer à un dossier du Centre d’analyse (facultatif)</label>
            <select
              value={linkedDossierId}
              onChange={(e) => setLinkedDossierId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="">Aucun dossier lié</option>
              {dossiers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.dossierNumber} — {d.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {['offre', 'contrat', 'message', 'comparatif'].includes(analysisType) && (
          <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
            <label className="flex items-center gap-2 font-medium text-sky-800 dark:text-sky-300">
              <input
                type="checkbox"
                checked={useWebGrounding}
                onChange={(e) => setUseWebGrounding(e.target.checked)}
              />
              <Globe className="w-3.5 h-3.5" />
              <span>Activer les recherches en ligne (Google Search, inspection d’URL & indice d’authenticité)</span>
            </label>
            {useWebGrounding && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Organisation / recruteur mentionné"
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <input
                  type="text"
                  value={destCountry}
                  onChange={(e) => setDestCountry(e.target.value)}
                  placeholder="Pays de destination visé"
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="URL / site web de l’offre (https://...)"
                  className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block font-medium mb-1">
            {analysisType === 'question_experte'
              ? 'Posez votre question experte (droit international, indicateurs d’exploitation, méthodologie de vérification...)'
              : analysisType === 'tendances'
              ? 'Précisions analytiques complémentaires (les statistiques anonymisées séparées A/B/C/D sont injectées automatiquement)'
              : 'Texte à soumettre à l’analyse'}
          </label>
          <textarea
            rows={5}
            value={inputContent}
            onChange={(e) => setInputContent(e.target.value)}
            placeholder="Saisissez votre question ou collez le contenu à analyser..."
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Analyse en cours...' : 'Lancer l’analyse assistée'}</span>
          </button>
        </div>
      </form>

      {webDeepReport && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <AutomatedReportPanel
            report={webDeepReport.report}
            reference={webDeepReport.recordId.toUpperCase()}
            subjectTitle={`Analyse Web — ${analysisType}${orgName ? ` (${orgName})` : ''}`}
            organizationName={orgName || undefined}
            destinationCountry={destCountry || undefined}
          />
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <p className="font-semibold">
              Validation humaine du rapport automatisé (Statut actuel : {webDeepReport.reviewStatus})
            </p>
            <textarea
              rows={2}
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Corrections ou observations de l’analyste..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleReviewDecision('acceptee')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-medium"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Accepter</span>
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision('corrigee')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 text-white rounded-lg font-medium"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Corriger et valider</span>
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision('rejetee')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-700 text-white rounded-lg font-medium"
              >
                <X className="w-3.5 h-3.5" />
                <span>Rejeter</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {latestResult && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg font-medium text-amber-900 dark:text-amber-200">
            {latestResult.disclaimer}
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="font-semibold text-sm">Synthèse et réponse analytique</h3>
              <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">{latestResult.result.summary}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="font-semibold mb-1">Éléments clés / Principes établis</p>
                <ul className="list-disc pl-4 space-y-1">
                  {latestResult.result.promisesOrKeyFacts?.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="font-semibold mb-1 text-amber-700">Points de vigilance & risques</p>
                <ul className="list-disc pl-4 space-y-1">
                  {latestResult.result.anomaliesAndRiskIndicators?.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="font-semibold mb-1">Informations manquantes</p>
                <ul className="list-disc pl-4 space-y-1">
                  {latestResult.result.missingInformation?.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="font-semibold mb-1 text-sky-700">Contrôles recommandés à l’agent</p>
                <ul className="list-disc pl-4 space-y-1">
                  {latestResult.result.verificationChecklist?.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
            </div>

            {latestResult.result.draftDocument && (
              <div>
                <p className="font-semibold mb-1">Développement détaillé / Note structurée</p>
                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 whitespace-pre-wrap leading-relaxed">
                  {latestResult.result.draftDocument}
                </div>
              </div>
            )}

            <ExtractedEntitiesPanel
              entities={extractDeterministicEntities(inputContent, {
                organizationName: orgName || undefined,
                destinationCountry: destCountry || undefined,
                websiteUrl: websiteUrl || undefined,
              })}
              title="Entités détectées dans la requête"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <p className="font-semibold">
              Validation humaine de la réponse IA (Statut : {latestResult.reviewStatus})
            </p>
            <textarea
              rows={2}
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Observations de l’analyste..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleReviewDecision('acceptee')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-medium"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Accepter</span>
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision('corrigee')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 text-white rounded-lg font-medium"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Corriger et valider</span>
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision('rejetee')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-700 text-white rounded-lg font-medium"
              >
                <X className="w-3.5 h-3.5" />
                <span>Rejeter</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          Historique des sollicitations IA ({analyses.length})
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
              <th className="py-2.5 px-4">Type</th>
              <th className="py-2.5 px-4">Extrait soumis</th>
              <th className="py-2.5 px-4">Statut revue humaine</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {analyses.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-6 text-center text-slate-500">
                  Aucune analyse enregistrée.
                </td>
              </tr>
            ) : (
              analyses.slice(0, 15).map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 font-medium capitalize">{a.analysisType.replace('_', ' ')}</td>
                  <td className="py-2.5 px-4 truncate max-w-md">{a.inputSummary}</td>
                  <td className="py-2.5 px-4 font-mono">{a.reviewStatus}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
