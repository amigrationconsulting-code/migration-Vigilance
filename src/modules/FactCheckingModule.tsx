import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Send,
  BellRing,
  X,
  Link2,
  Globe,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  AutomatedVerificationReport,
  CLASSIFICATION_LABELS,
  ExtractedVerificationEntities,
  MigrationProcedure,
  OrganizationRecord,
  PROPOSAL_CATEGORIES,
  UserProfile,
  VerificationCase,
  VerificationClassification,
  VerificationSource,
  WORKFLOW_STATUS_LABELS,
} from '../types/domain';
import {
  createGenericRecord,
  createVerificationCase,
  extractEntitiesApi,
  runDeepVerificationApi,
  updateVerificationCase,
} from '../services/firestoreService';
import { canApproveValidation } from '../services/rbac';
import { AutomatedReportPanel } from '../components/AutomatedReportPanel';
import { ExtractedEntitiesPanel } from '../components/ExtractedEntitiesPanel';
import { extractDeterministicEntities, mergeExtractedEntities } from '../utils/entityExtractor';
import { validateAnalysisRelevance } from '../utils/relevanceValidator';

interface FactCheckingModuleProps {
  mode: 'fact_checking' | 'verification_cases';
  cases: VerificationCase[];
  sources: VerificationSource[];
  procedures?: MigrationProcedure[];
  organizations?: OrganizationRecord[];
  agents: UserProfile[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onCreateAlertFromCase: (vc: VerificationCase) => Promise<void>;
}

export const FactCheckingModule: React.FC<FactCheckingModuleProps> = ({
  mode,
  cases,
  sources,
  procedures = [],
  organizations = [],
  agents,
  currentUser,
  globalSearch,
  onRefresh,
  onCreateAlertFromCase,
}) => {
  const [selectedCase, setSelectedCase] = useState<VerificationCase | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [workflowFilter, setWorkflowFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create form state
  const [proposalType, setProposalType] = useState<string>(PROPOSAL_CATEGORIES[0]);
  const [organizationName, setOrganizationName] = useState('');
  const [originCountry, setOriginCountry] = useState('Côte d’Ivoire');
  const [destinationCountry, setDestinationCountry] = useState('Canada');
  const [sector, setSector] = useState('');
  const [promiseSummary, setPromiseSummary] = useState('');
  const [amountRequested, setAmountRequested] = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [contactInfo, setContactInfo] = useState('');
  const [website, setWebsite] = useState('');
  const [socialLinks, setSocialLinks] = useState('');
  const [assignedAnalystId, setAssignedAnalystId] = useState(currentUser.uid);
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'basse' | 'moyenne' | 'haute' | 'urgente'>('moyenne');

  // Analysis sheet edit state
  const [editConfirmed, setEditConfirmed] = useState('');
  const [editUnconfirmed, setEditUnconfirmed] = useState('');
  const [editHypotheses, setEditHypotheses] = useState('');
  const [editAnomalies, setEditAnomalies] = useState('');
  const [editRisks, setEditRisks] = useState('');
  const [editRecommendations, setEditRecommendations] = useState('');
  const [editConclusion, setEditConclusion] = useState('');
  const [editClassification, setEditClassification] = useState<VerificationClassification>('non_evalue');
  const [editJustification, setEditJustification] = useState('');
  const [validatorComment, setValidatorComment] = useState('');

  // Linked source quick-add state
  const [srcName, setSrcName] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcReliability, setSrcReliability] = useState<'elevee' | 'moyenne' | 'a_verifier'>('elevee');

  // Automated Web-grounded AI analysis state
  const [webVerifyLoading, setWebVerifyLoading] = useState(false);
  const [analyzingCaseId, setAnalyzingCaseId] = useState<string | null>(null);
  const [webReportsByCase, setWebReportsByCase] = useState<Record<string, AutomatedVerificationReport>>({});
  const [extractingCaseForm, setExtractingCaseForm] = useState(false);
  const [caseFormEntities, setCaseFormEntities] = useState<ExtractedVerificationEntities | null>(null);

  const isSupervisor = canApproveValidation(currentUser.role);
  const webReport = selectedCase ? webReportsByCase[selectedCase.id] || null : null;

  const openCaseDetail = (vc: VerificationCase) => {
    setSelectedCase(vc);
    setEditConfirmed(vc.confirmedFacts || '');
    setEditUnconfirmed(vc.unconfirmedElements || '');
    setEditHypotheses(vc.hypotheses || '');
    setEditAnomalies(vc.anomaliesIdentified || '');
    setEditRisks(vc.risksIdentified || '');
    setEditRecommendations(vc.recommendations || '');
    setEditConclusion(vc.analystConclusion || '');
    setEditClassification(vc.classification);
    setEditJustification(vc.classificationJustification || '');
    setValidatorComment(vc.validatorComment || '');
  };

  const handleRunWebVerification = async (targetCase?: VerificationCase) => {
    const vc = targetCase || selectedCase;
    if (!vc) return;
    if (selectedCase?.id !== vc.id) {
      openCaseDetail(vc);
    }

    const relevance = validateAnalysisRelevance({
      title: `${vc.proposalType} ${vc.organizationName}`,
      categoryLabel: vc.proposalType,
      indicatorLabels: [vc.proposalType],
      rawText: vc.promiseSummary,
      url: vc.website || vc.socialLinks,
      organizationName: vc.organizationName,
      destinationCountry: vc.destinationCountry,
      originCountry: vc.originCountry,
    });
    if (!relevance.valid) {
      setFeedback({
        type: 'err',
        text: relevance.reason || 'Contenu rejeté automatiquement : sans lien avec le titre ou les indicateurs de vérification.',
      });
      return;
    }

    setWebVerifyLoading(true);
    setAnalyzingCaseId(vc.id);
    setFeedback(null);
    try {
      const report = await runDeepVerificationApi({
        subjectType: 'offer',
        title: `${vc.caseNumber} — ${vc.organizationName}`,
        proposalType: vc.proposalType,
        organizationName: vc.organizationName,
        originCountry: vc.originCountry,
        destinationCountry: vc.destinationCountry,
        websiteUrl: vc.website,
        contactPhone: vc.contactInfo,
        amountRequested: vc.amountRequested,
        currency: vc.currency,
        rawText: `${vc.promiseSummary}\nLiens sociaux: ${vc.socialLinks || 'N/C'}\nContact: ${vc.contactInfo || 'N/C'}`,
        procedures,
        organizations,
      });
      setWebReportsByCase((prev) => ({ ...prev, [vc.id]: report }));
      setFeedback({
        type: 'ok',
        text: `Analyse Internet & moteurs de recherche de ${vc.caseNumber} terminée (indice d’authenticité : ${report.authenticityScore}/100).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la vérification Internet.',
      });
    } finally {
      setWebVerifyLoading(false);
      setAnalyzingCaseId(null);
    }
  };

  const handleApplyWebReportToSheet = () => {
    if (!webReport) return;
    if (webReport.webVerificationFindings.length > 0) {
      setEditConfirmed(webReport.webVerificationFindings.join('\n• '));
    }
    if (webReport.missingOrUnverifiedElements.length > 0) {
      setEditUnconfirmed(webReport.missingOrUnverifiedElements.join('\n• '));
    }
    if (webReport.documentAndTechnicalAnomalies.length > 0) {
      setEditAnomalies(webReport.documentAndTechnicalAnomalies.join('\n• '));
    }
    setEditRisks(webReport.officialProcedureComparison);
    if (webReport.recommendedActionsForAgent.length > 0) {
      setEditRecommendations(webReport.recommendedActionsForAgent.join('\n• '));
    }
    setEditConclusion(webReport.executiveSummary);
    setFeedback({
      type: 'ok',
      text: 'Constats pré-remplis dans la fiche. Vérifiez, ajustez et enregistrez pour validation.',
    });
  };

  const handleExtractCaseFromFileOrText = async (pickedFile?: File) => {
    setFeedback(null);
    let textPayload = promiseSummary.trim();
    let inlineFile: { mimeType: string; base64Data: string } | undefined;
    let fileName: string | undefined;

    if (pickedFile) {
      fileName = pickedFile.name;
      const ext = pickedFile.name.split('.').pop()?.toUpperCase() || '';
      if (ext === 'XLSX') {
        try {
          const wb = XLSX.read(await pickedFile.arrayBuffer(), { type: 'array' });
          const sheet = wb.SheetNames[0];
          if (sheet) {
            const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheet]).slice(0, 12000);
            textPayload = textPayload ? `${textPayload}\n\n${csv}` : csv;
          }
        } catch {
          // ignore
        }
      } else if (['image/jpeg', 'image/png', 'application/pdf'].includes(pickedFile.type) && pickedFile.size <= 4_500_000) {
        const base64Data = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => {
            const s = String(r.result || '');
            const idx = s.indexOf(',');
            resolve(idx >= 0 ? s.slice(idx + 1) : s);
          };
          r.onerror = reject;
          r.readAsDataURL(pickedFile);
        });
        inlineFile = { mimeType: pickedFile.type, base64Data };
      } else {
        try {
          const raw = (await pickedFile.text()).replace(/[^\x20-\x7EÀ-ÿ\n]/g, ' ').replace(/\s{2,}/g, ' ').trim();
          if (raw.length > 15) textPayload = textPayload ? `${textPayload}\n\n${raw.slice(0, 12000)}` : raw.slice(0, 12000);
        } catch {
          // ignore
        }
      }
    }

    if (!textPayload && !inlineFile) {
      setFeedback({ type: 'err', text: 'Collez le texte de la proposition ou importez un fichier pour extraire les données.' });
      return;
    }

    const relevance = validateAnalysisRelevance({
      title: `${proposalType} ${organizationName}`.trim(),
      categoryLabel: proposalType,
      indicatorLabels: [proposalType],
      rawText: textPayload,
      url: website || socialLinks,
      organizationName,
      destinationCountry,
      originCountry,
      hasBinaryAttachment: Boolean(inlineFile),
    });
    if (!relevance.valid) {
      setCaseFormEntities(null);
      setFeedback({
        type: 'err',
        text: relevance.reason || 'Contenu rejeté automatiquement : hors sujet par rapport aux indicateurs et au titre.',
      });
      return;
    }

    setExtractingCaseForm(true);
    try {
      const res = await extractEntitiesApi({ rawText: textPayload, fileName, inlineFile });
      const ent = res.extractedEntities;
      setCaseFormEntities(ent);
      if (!promiseSummary.trim() && res.extractedText) {
        setPromiseSummary(res.extractedText.slice(0, 1900));
      }
      if (!organizationName && ent.organizations[0]) setOrganizationName(ent.organizations[0]);
      if (ent.countries.length > 0) {
        const dest = ent.countries.find((c) => !c.toLowerCase().includes('ivoire'));
        if (dest) setDestinationCountry(dest);
      }
      if (!website && ent.websites[0]) {
        setWebsite(ent.websites[0].startsWith('http') ? ent.websites[0] : `https://${ent.websites[0]}`);
      }
      const contactCombined = [...ent.emails, ...ent.phones].slice(0, 4).join(' | ');
      if (!contactInfo && contactCombined) setContactInfo(contactCombined.slice(0, 290));
      if (!socialLinks && ent.socialNetworks.length > 0) setSocialLinks(ent.socialNetworks.slice(0, 3).join(', '));
      setFeedback({ type: 'ok', text: 'Coordonnées, sites, réseaux et entités extraits automatiquement dans le formulaire.' });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Extraction impossible.';
      if (/rejet[ée]|hors[- ]?sujet/i.test(errMsg)) {
        setCaseFormEntities(null);
      } else if (textPayload) {
        setCaseFormEntities(extractDeterministicEntities(textPayload));
      }
      setFeedback({ type: 'err', text: errMsg });
    } finally {
      setExtractingCaseForm(false);
    }
  };

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return cases.filter((c) => {
      if (workflowFilter && c.workflowStatus !== workflowFilter) return false;
      if (classFilter && c.classification !== classFilter) return false;
      if (q) {
        const hay = `${c.caseNumber} ${c.organizationName} ${c.proposalType} ${c.destinationCountry} ${c.promiseSummary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, workflowFilter, classFilter, globalSearch]);

  const caseSources = useMemo(() => {
    if (!selectedCase) return [];
    return sources.filter((s) => s.linkedCaseId === selectedCase.id);
  }, [sources, selectedCase]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!organizationName.trim() || promiseSummary.trim().length < 5) {
      setFeedback({ type: 'err', text: 'Veuillez renseigner l’organisme et le résumé de la promesse (min. 5 caractères).' });
      return;
    }
    setSubmitting(true);
    try {
      const analyst = agents.find((a) => a.uid === assignedAnalystId);
      const res = await createVerificationCase(
        {
          proposalType,
          organizationName: organizationName.trim(),
          originCountry: originCountry.trim(),
          destinationCountry: destinationCountry.trim(),
          sector: sector.trim() || undefined,
          promiseSummary: promiseSummary.trim(),
          amountRequested: amountRequested ? Number(amountRequested) : undefined,
          currency: amountRequested ? currency : undefined,
          contactInfo: contactInfo.trim() || undefined,
          website: website.trim() || undefined,
          socialLinks: socialLinks.trim() || undefined,
          assignedAnalystId: analyst?.uid || currentUser.uid,
          assignedAnalystName: analyst?.displayName || currentUser.displayName,
          openedAt: new Date().toISOString().slice(0, 10),
          dueDate: dueDate || undefined,
          priority,
          classification: 'non_evalue',
          workflowStatus: 'en_analyse',
        },
        currentUser
      );
      setFeedback({ type: 'ok', text: `Dossier ${res.caseNumber} créé dans la Migration Fact-Checking Unit.` });
      setShowCreateForm(false);
      setOrganizationName('');
      setPromiseSummary('');
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur lors de la création.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAnalysis = async (submitForValidation = false) => {
    if (!selectedCase) return;
    setFeedback(null);

    if (editClassification !== 'non_evalue' && editJustification.trim().length < 10) {
      setFeedback({
        type: 'err',
        text: 'Une justification détaillée (min. 10 caractères) est obligatoire pour toute classification.',
      });
      return;
    }

    if (editClassification === 'frauduleux_confirme' && !isSupervisor) {
      setFeedback({
        type: 'err',
        text: 'Règle déontologique : la classification « FRAUDULEUX CONFIRMÉ » requiert des éléments probants et la validation d’un superviseur/coordinateur habilité.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const nextWorkflow = submitForValidation ? 'soumis_validation' : 'en_analyse';
      await updateVerificationCase(
        selectedCase.id,
        {
          confirmedFacts: editConfirmed,
          unconfirmedElements: editUnconfirmed,
          hypotheses: editHypotheses,
          anomaliesIdentified: editAnomalies,
          risksIdentified: editRisks,
          recommendations: editRecommendations,
          analystConclusion: editConclusion,
          classification: editClassification,
          classificationJustification: editJustification,
          workflowStatus: nextWorkflow,
        },
        currentUser,
        submitForValidation ? 'SOUMISSION_VALIDATION_FC' : 'ENREGISTREMENT_ANALYSE_FC'
      );
      await onRefresh();
      setSelectedCase({
        ...selectedCase,
        confirmedFacts: editConfirmed,
        unconfirmedElements: editUnconfirmed,
        hypotheses: editHypotheses,
        anomaliesIdentified: editAnomalies,
        risksIdentified: editRisks,
        recommendations: editRecommendations,
        analystConclusion: editConclusion,
        classification: editClassification,
        classificationJustification: editJustification,
        workflowStatus: nextWorkflow,
      });
      setFeedback({
        type: 'ok',
        text: submitForValidation
          ? `Dossier ${selectedCase.caseNumber} soumis à la validation du superviseur.`
          : `Analyse du dossier ${selectedCase.caseNumber} enregistrée.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Enregistrement refusé.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupervisorDecision = async (
    decision: 'approuve' | 'refuse' | 'complements_demandes' | 'a_corriger'
  ) => {
    if (!selectedCase || !isSupervisor) return;
    if (editClassification === 'frauduleux_confirme' && editJustification.trim().length < 15) {
      setFeedback({
        type: 'err',
        text: 'Pour confirmer une fraude, détaillez les éléments probants dans la justification.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const nowDate = new Date().toISOString().slice(0, 10);
      await updateVerificationCase(
        selectedCase.id,
        {
          workflowStatus: decision,
          classification: editClassification,
          classificationJustification: editJustification,
          validatorId: currentUser.uid,
          validatorName: currentUser.displayName,
          validatedAt: nowDate,
          validatorComment: validatorComment.trim() || undefined,
        },
        currentUser,
        `DECISION_SUPERVISEUR_${decision.toUpperCase()}`
      );
      await onRefresh();
      setSelectedCase({
        ...selectedCase,
        workflowStatus: decision,
        classification: editClassification,
        classificationJustification: editJustification,
        validatorName: currentUser.displayName,
        validatedAt: nowDate,
        validatorComment,
      });
      setFeedback({ type: 'ok', text: `Décision enregistrée : ${WORKFLOW_STATUS_LABELS[decision]}.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Décision impossible.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddLinkedSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !srcName.trim() || !srcUrl.trim()) return;
    setSubmitting(true);
    try {
      await createGenericRecord(
        'verificationSources',
        'src',
        {
          name: srcName.trim(),
          country: selectedCase.destinationCountry,
          category: 'autre',
          officialUrl: srcUrl.trim(),
          reliabilityLevel: srcReliability,
          lastVerifiedAt: new Date().toISOString().slice(0, 10),
          linkedCaseId: selectedCase.id,
        },
        currentUser,
        'AJOUT_SOURCE_DOSSIER',
        `${selectedCase.caseNumber} — ${srcName.trim()}`
      );
      setSrcName('');
      setSrcUrl('');
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Ajout source impossible.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {mode === 'fact_checking' ? 'MIGRATION FACT-CHECKING UNIT' : 'Gestion des dossiers de vérification'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Vérification rigoureuse des propositions migratoires. Un élément non vérifié n’est jamais automatiquement qualifié de frauduleux.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau dossier de vérification</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-base font-semibold">Ouvrir un dossier de fact-checking</h2>
            <button type="button" onClick={() => setShowCreateForm(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Catégorie de proposition</label>
              <select
                value={proposalType}
                onChange={(e) => setProposalType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {PROPOSAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Entreprise ou agence *</label>
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Secteur d’activité</label>
              <input
                type="text"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="BTP, Santé, Enseignement..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pays d’origine</label>
              <input
                type="text"
                value={originCountry}
                onChange={(e) => setOriginCountry(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pays de destination</label>
              <input
                type="text"
                value={destinationCountry}
                onChange={(e) => setDestinationCountry(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Analyste responsable</label>
              <select
                value={assignedAnalystId}
                onChange={(e) => setAssignedAnalystId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {agents.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Site Internet</label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date limite de traitement</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priorité</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'basse' | 'moyenne' | 'haute' | 'urgente')}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="basse">Basse</option>
                <option value="moyenne">Moyenne</option>
                <option value="haute">Haute</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Coordonnées disponibles</label>
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Réseaux sociaux</label>
              <input
                type="text"
                value={socialLinks}
                onChange={(e) => setSocialLinks(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Montant demandé</label>
                <input
                  type="number"
                  min="0"
                  value={amountRequested}
                  onChange={(e) => setAmountRequested(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Devise</label>
                <input
                  type="text"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium">Nature de la promesse à vérifier *</label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <span>Importer fichier (PDF/Image/DOCX/XLSX)</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleExtractCaseFromFileOrText(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={extractingCaseForm}
                  onClick={() => void handleExtractCaseFromFileOrText()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-700 text-white rounded-lg hover:bg-sky-600 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{extractingCaseForm ? 'Extraction...' : 'Extraire mails, tél, site, réseaux & pays'}</span>
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={promiseSummary}
              onChange={(e) => {
                setPromiseSummary(e.target.value);
                if (e.target.value.trim().length > 15) {
                  setCaseFormEntities((prev) =>
                    mergeExtractedEntities(prev, extractDeterministicEntities(e.target.value))
                  );
                }
              }}
              required
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            {caseFormEntities && (
              <ExtractedEntitiesPanel
                entities={caseFormEntities}
                title="Données extraites pour pré-remplissage et vérification"
              />
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreateForm(false)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg">
              Annuler
            </button>
            <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg">
              Créer le dossier
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={workflowFilter}
          onChange={(e) => setWorkflowFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Tous états de workflow</option>
          {Object.entries(WORKFLOW_STATUS_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes classifications</option>
          {Object.entries(CLASSIFICATION_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Cases List + Analysis Sheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`${selectedCase ? 'xl:col-span-5' : 'xl:col-span-12'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                  <th className="py-3 px-4">Dossier</th>
                  <th className="py-3 px-4">Organisme & Destination</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Workflow</th>
                  <th className="py-3 px-4 text-right">Analyse</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Aucun dossier de vérification trouvé.
                    </td>
                  </tr>
                ) : (
                  filtered.map((vc) => {
                    const isRowAnalyzing = analyzingCaseId === vc.id;
                    const hasReport = Boolean(webReportsByCase[vc.id]);
                    return (
                      <tr
                        key={vc.id}
                        onClick={() => openCaseDetail(vc)}
                        className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                          selectedCase?.id === vc.id ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-medium whitespace-nowrap">
                          {vc.caseNumber}
                          <p className="text-[11px] text-slate-500 font-sans">{vc.openedAt}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 dark:text-white">{vc.organizationName}</p>
                          <p className="text-slate-500">
                            {vc.proposalType} · {vc.originCountry} → {vc.destinationCountry}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-semibold whitespace-nowrap">
                          <span
                            className={
                              vc.classification === 'frauduleux_confirme'
                                ? 'text-red-600'
                                : vc.classification === 'suspect'
                                ? 'text-amber-600'
                                : vc.classification === 'verifie'
                                ? 'text-emerald-600'
                                : 'text-slate-600 dark:text-slate-400'
                            }
                          >
                            {CLASSIFICATION_LABELS[vc.classification]}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">{WORKFLOW_STATUS_LABELS[vc.workflowStatus]}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => void handleRunWebVerification(vc)}
                            disabled={webVerifyLoading}
                            title={hasReport ? 'Relancer l’analyse de ce dossier' : 'Analyser ce dossier'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-sky-700 hover:bg-sky-600 text-white rounded-md disabled:opacity-50"
                          >
                            {isRowAnalyzing ? (
                              <Globe className="w-3 h-3 animate-spin" />
                            ) : hasReport ? (
                              <RefreshCw className="w-3 h-3" />
                            ) : (
                              <Globe className="w-3 h-3" />
                            )}
                            <span>{isRowAnalyzing ? 'Analyse...' : hasReport ? 'Relancer' : 'Analyser'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Fact-Checking Analysis Sheet */}
        {selectedCase && (
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-sky-700" />
                  <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">{selectedCase.caseNumber}</span>
                  <span>·</span>
                  <span>{WORKFLOW_STATUS_LABELS[selectedCase.workflowStatus]}</span>
                  {selectedCase.sourceReportRef && (
                    <>
                      <span>·</span>
                      <span>Origine : {selectedCase.sourceReportRef}</span>
                    </>
                  )}
                </div>
                <h2 className="text-lg font-semibold mt-1">{selectedCase.organizationName}</h2>
                <p className="text-xs text-slate-500">
                  {selectedCase.proposalType} · {selectedCase.originCountry} → {selectedCase.destinationCountry} · Analyste :{' '}
                  {selectedCase.assignedAnalystName || 'Non attribué'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRunWebVerification(selectedCase)}
                  disabled={webVerifyLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-medium disabled:opacity-50"
                >
                  <Globe className={`w-3.5 h-3.5 ${analyzingCaseId === selectedCase.id ? 'animate-spin' : ''}`} />
                  <span>
                    {analyzingCaseId === selectedCase.id
                      ? 'Analyse...'
                      : webReport
                      ? 'Relancer l’analyse'
                      : 'Analyser'}
                  </span>
                </button>
                <button type="button" onClick={() => setSelectedCase(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-700 dark:text-slate-300">Résumé de la proposition</p>
                <button
                  type="button"
                  onClick={() => void handleRunWebVerification(selectedCase)}
                  disabled={webVerifyLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-medium disabled:opacity-50"
                >
                  <Globe className={`w-3.5 h-3.5 ${analyzingCaseId === selectedCase.id ? 'animate-spin' : ''}`} />
                  <span>
                    {analyzingCaseId === selectedCase.id
                      ? 'Recherches Internet en cours...'
                      : webReport
                      ? 'Relancer l’analyse (Web & Moteurs de recherche)'
                      : 'Vérifier via Internet & Moteurs de recherche'}
                  </span>
                </button>
              </div>
              <p>{selectedCase.promiseSummary}</p>
            </div>

            {webReport ? (
              <div className="space-y-3 border border-sky-200 dark:border-sky-900 rounded-xl p-4 bg-sky-50/30 dark:bg-sky-950/10">
                <AutomatedReportPanel
                  report={webReport}
                  reference={selectedCase.caseNumber}
                  subjectTitle={`${selectedCase.proposalType} — ${selectedCase.organizationName}`}
                  organizationName={selectedCase.organizationName}
                  destinationCountry={selectedCase.destinationCountry}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleApplyWebReportToSheet}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg"
                  >
                    Pré-remplir les rubriques du dossier pour revue humaine
                  </button>
                </div>
              </div>
            ) : (
              <ExtractedEntitiesPanel
                entities={extractDeterministicEntities(selectedCase.promiseSummary, {
                  websiteUrl: selectedCase.website,
                  contactPhone: selectedCase.contactInfo,
                  organizationName: selectedCase.organizationName,
                  originCountry: selectedCase.originCountry,
                  destinationCountry: selectedCase.destinationCountry,
                  socialLinks: selectedCase.socialLinks,
                })}
                title="Coordonnées et données extraites du dossier à vérifier"
              />
            )}

            {/* Structured Fact vs Hypothesis Separation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-emerald-700 dark:text-emerald-400">
                  Éléments confirmés (faits établis)
                </label>
                <textarea
                  rows={3}
                  value={editConfirmed}
                  onChange={(e) => setEditConfirmed(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  Éléments non confirmés / en attente
                </label>
                <textarea
                  rows={3}
                  value={editUnconfirmed}
                  onChange={(e) => setEditUnconfirmed(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Hypothèses de travail</label>
                <textarea
                  rows={3}
                  value={editHypotheses}
                  onChange={(e) => setEditHypotheses(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-amber-700 dark:text-amber-400">
                  Anomalies et indicateurs de risque identifiés
                </label>
                <textarea
                  rows={3}
                  value={editAnomalies}
                  onChange={(e) => setEditAnomalies(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Risques identifiés pour les candidats</label>
                <textarea
                  rows={2}
                  value={editRisks}
                  onChange={(e) => setEditRisks(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Recommandations</label>
                <textarea
                  rows={2}
                  value={editRecommendations}
                  onChange={(e) => setEditRecommendations(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Conclusion de l’analyste</label>
              <textarea
                rows={2}
                value={editConclusion}
                onChange={(e) => setEditConclusion(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            {/* Classification + Mandatory Justification */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <label className="block font-semibold mb-1">Classification du résultat</label>
                <select
                  value={editClassification}
                  onChange={(e) => setEditClassification(e.target.value as VerificationClassification)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  {Object.entries(CLASSIFICATION_LABELS).map(([k, label]) => (
                    <option
                      key={k}
                      value={k}
                      disabled={k === 'frauduleux_confirme' && !isSupervisor}
                    >
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">Justification obligatoire de la classification *</label>
                <input
                  type="text"
                  value={editJustification}
                  onChange={(e) => setEditJustification(e.target.value)}
                  placeholder="Éléments factuels et sources appuyant cette classification..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            {/* Sources linked to this verification case */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-semibold flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>Sources consultées pour ce dossier ({caseSources.length})</span>
              </p>
              {caseSources.length > 0 && (
                <div className="space-y-1.5">
                  {caseSources.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-800">
                      <div>
                        <span className="font-medium">{s.name}</span> · <span className="text-slate-500">{s.officialUrl}</span>
                      </div>
                      <span className="text-slate-500">Fiabilité : {s.reliabilityLevel} · {s.lastVerifiedAt}</span>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={handleAddLinkedSource} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={srcName}
                  onChange={(e) => setSrcName(e.target.value)}
                  placeholder="Nom de la source"
                  className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                />
                <input
                  type="url"
                  value={srcUrl}
                  onChange={(e) => setSrcUrl(e.target.value)}
                  placeholder="https://url-officielle..."
                  className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                />
                <select
                  value={srcReliability}
                  onChange={(e) => setSrcReliability(e.target.value as 'elevee' | 'moyenne' | 'a_verifier')}
                  className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                >
                  <option value="elevee">Fiabilité élevée</option>
                  <option value="moyenne">Fiabilité moyenne</option>
                  <option value="a_verifier">À vérifier</option>
                </select>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3 py-1.5 bg-slate-800 text-white rounded hover:bg-slate-700"
                >
                  Ajouter source
                </button>
              </form>
            </div>

            {/* Analyst Actions */}
            {selectedCase.workflowStatus !== 'approuve' && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleSaveAnalysis(false)}
                  disabled={submitting}
                  className="px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  Enregistrer l’analyse
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAnalysis(true)}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-700 text-white rounded-lg hover:bg-sky-800"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Soumettre à validation</span>
                </button>
              </div>
            )}

            {/* Supervisor Validation Block */}
            {isSupervisor && (
              <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg space-y-3 text-xs">
                <p className="font-semibold">Validation hiérarchique (Superviseur / Coordinateur)</p>
                <input
                  type="text"
                  value={validatorComment}
                  onChange={(e) => setValidatorComment(e.target.value)}
                  placeholder="Observation ou motif de décision du validateur..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSupervisorDecision('approuve')}
                    disabled={submitting}
                    className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-medium"
                  >
                    Approuver le dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSupervisorDecision('complements_demandes')}
                    disabled={submitting}
                    className="px-3 py-1.5 bg-amber-600 text-white rounded-lg font-medium"
                  >
                    Demander des compléments
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSupervisorDecision('a_corriger')}
                    disabled={submitting}
                    className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
                  >
                    Renvoyer pour correction
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSupervisorDecision('refuse')}
                    disabled={submitting}
                    className="px-3 py-1.5 bg-red-700 text-white rounded-lg font-medium"
                  >
                    Refuser
                  </button>
                </div>
              </div>
            )}

            {selectedCase.workflowStatus === 'approuve' && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                    Dossier validé par {selectedCase.validatorName || 'Superviseur'} le {selectedCase.validatedAt}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onCreateAlertFromCase(selectedCase)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>Préparer une alerte institutionnelle</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
