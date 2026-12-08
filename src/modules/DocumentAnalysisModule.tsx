import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Upload,
  FileSearch,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Columns2,
  ScanText,
  Download,
  Lock,
  Globe,
  Sparkles,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import {
  AUTHENTICITY_VERDICT_LABELS,
  AutomatedVerificationReport,
  ConfidentialityLevel,
  DocumentFormat,
  DocumentRecord,
  ExtractedVerificationEntities,
  MigrationProcedure,
  OrganizationRecord,
  UserProfile,
  VerificationCase,
} from '../types/domain';
import {
  createGenericRecord,
  deleteDocumentRecord,
  makeId,
  runDeepVerificationApi,
  updateGenericRecord,
  uploadDocumentFile,
} from '../services/firestoreService';
import { auth } from '../firebase';
import { AutomatedReportPanel } from '../components/AutomatedReportPanel';
import { ExtractedEntitiesPanel } from '../components/ExtractedEntitiesPanel';
import { extractDeterministicEntities, mergeExtractedEntities, serializeBoundedJson } from '../utils/entityExtractor';
import { validateAnalysisRelevance } from '../utils/relevanceValidator';

interface DocumentAnalysisModuleProps {
  mode: 'document_analysis' | 'document_center';
  documents: DocumentRecord[];
  cases: VerificationCase[];
  procedures: MigrationProcedure[];
  organizations: OrganizationRecord[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
}

const DOC_CATEGORIES = [
  'Rapports',
  'Notes d’analyse',
  'Alertes',
  'Documents de vérification',
  'Procédures',
  'Guides',
  'Références juridiques',
  'Documents institutionnels',
  'Publications',
  'Modèles de formulaires',
  'Contrats de travail',
  'Lettres d’admission',
  'Lettres d’invitation',
  'Attestations',
  'Offres de recrutement',
  'Factures / Reçus de paiement',
  'Documents de voyage',
  'Correspondances',
];

function detectLocalAnomalies(text: string): string[] {
  const anomalies: string[] = [];
  const lower = text.toLowerCase();
  if (/visa\s*(100%|garanti|assur[ée]|sans\s*refus)/i.test(lower)) {
    anomalies.push('Indicateur : Mention de « visa garanti » ou promesse d’obtention certaine.');
  }
  if (/(western union|ria|moneygram|mobile money|wave|orange money|mtn|paiement urgent|frais d'avance)/i.test(lower)) {
    anomalies.push('Indicateur : Demande de paiement anticipé ou par transfert rapide.');
  }
  if (/(@gmail\.com|@yahoo\.|@hotmail\.com)/i.test(lower) && /(minist[èe]re|ambassade|consulat|immigration)/i.test(lower)) {
    anomalies.push('Indicateur : Référence à une autorité publique associée à une messagerie grand public.');
  }
  if (/(confidentiel absolu|ne pas contacter l'ambassade|paiement sous 24h)/i.test(lower)) {
    anomalies.push('Indicateur : Clause d’urgence ou de contournement des canaux officiels.');
  }
  const dates = text.match(/\b\d{2}[\/\-]\d{2}[\/\-]\d{4}\b/g);
  if (dates && dates.length >= 2) {
    const years = dates.map((d) => Number(d.slice(-4)));
    if (Math.max(...years) - Math.min(...years) > 5) {
      anomalies.push('Indicateur : Écart important entre les dates détectées dans le texte (à vérifier).');
    }
  }
  return anomalies;
}

function parseAiReport(json?: string): AutomatedVerificationReport | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as AutomatedVerificationReport;
  } catch {
    return null;
  }
}

async function readFileAsBase64(f: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(f);
  });
}

export const DocumentAnalysisModule: React.FC<DocumentAnalysisModuleProps> = ({
  mode,
  documents,
  cases,
  procedures,
  organizations,
  currentUser,
  globalSearch,
  onRefresh,
}) => {
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [pendingSelectDocId, setPendingSelectDocId] = useState<string | null>(null);
  const [compareDocId, setCompareDocId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const [uploading, setUploading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [deepAnalyzing, setDeepAnalyzing] = useState(false);
  const [analyzingDocId, setAnalyzingDocId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Upload form state
  const [file, setFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [localExtractedText, setLocalExtractedText] = useState('');
  const [localExtractedEntities, setLocalExtractedEntities] = useState<ExtractedVerificationEntities | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(mode === 'document_center' ? 'Rapports' : 'Contrats de travail');
  const [confidentiality, setConfidentiality] = useState<ConfidentialityLevel>('interne');
  const [version, setVersion] = useState('1.0');
  const [linkedCaseId, setLinkedCaseId] = useState('');
  const [docOrgName, setDocOrgName] = useState('');
  const [docDestCountry, setDocDestCountry] = useState('');
  const [docWebsiteUrl, setDocWebsiteUrl] = useState('');
  const [isPersonalData, setIsPersonalData] = useState(true);
  const [externalAnalysisAuthorized, setExternalAnalysisAuthorized] = useState(true);
  const [autoAnalyzeOnUpload, setAutoAnalyzeOnUpload] = useState(true);

  // Edit annotations/comments state
  const [editAnnotations, setEditAnnotations] = useState('');
  const [editComments, setEditComments] = useState('');
  const [editVersion, setEditVersion] = useState('');
  const [editLinkedCase, setEditLinkedCase] = useState('');

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter && d.category !== categoryFilter) return false;
      if (formatFilter && d.fileFormat !== formatFilter) return false;
      if (q) {
        const hay = `${d.title} ${d.fileName} ${d.category} ${d.authorName} ${d.extractedText || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, categoryFilter, formatFilter, globalSearch]);

  const selectDoc = (d: DocumentRecord) => {
    setSelectedDoc(d);
    setEditAnnotations(d.annotations || '');
    setEditComments(d.comments || '');
    setEditVersion(d.version || '1.0');
    setEditLinkedCase(d.linkedCaseId || '');
  };

  useEffect(() => {
    if (!pendingSelectDocId) return;
    const found = documents.find((d) => d.id === pendingSelectDocId);
    if (found) {
      selectDoc(found);
      setPendingSelectDocId(null);
    }
  }, [documents, pendingSelectDocId]);

  const handleLinkedCaseChange = (caseId: string) => {
    setLinkedCaseId(caseId);
    const matched = cases.find((c) => c.id === caseId);
    if (matched) {
      if (!docOrgName && matched.organizationName) setDocOrgName(matched.organizationName);
      if (!docDestCountry && matched.destinationCountry) setDocDestCountry(matched.destinationCountry);
      if (!docWebsiteUrl && matched.website) setDocWebsiteUrl(matched.website);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''));

    const ext = f.name.split('.').pop()?.toUpperCase() || '';
    setPreviewDataUrl(null);
    setLocalExtractedText('');
    setLocalExtractedEntities(null);

    const applyLocalEntities = (text: string) => {
      if (!text.trim()) return;
      const ent = extractDeterministicEntities(text);
      setLocalExtractedEntities(ent);
      if (!docOrgName && ent.organizations[0]) setDocOrgName(ent.organizations[0]);
      if (!docDestCountry && ent.countries[0]) setDocDestCountry(ent.countries[0]);
      if (!docWebsiteUrl && ent.websites[0]) setDocWebsiteUrl(ent.websites[0]);
    };

    if (ext === 'JPG' || ext === 'JPEG' || ext === 'PNG') {
      const reader = new FileReader();
      reader.onload = () => setPreviewDataUrl(String(reader.result || ''));
      reader.readAsDataURL(f);
    } else if (ext === 'XLSX') {
      try {
        const buf = await f.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        if (firstSheet) {
          const csv = XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet]);
          const sliced = csv.slice(0, 14000);
          setLocalExtractedText(sliced);
          applyLocalEntities(sliced);
        }
      } catch {
        setLocalExtractedText('Lecture du classeur XLSX en cours ou format non standard.');
      }
    } else if (ext === 'PDF' || ext === 'DOCX') {
      const reader = new FileReader();
      reader.onload = () => {
        if (ext === 'PDF') {
          setPreviewDataUrl(String(reader.result || ''));
        }
      };
      reader.readAsDataURL(f);
      try {
        const rawText = await f.text();
        const printable = rawText.replace(/[^\x20-\x7EÀ-ÿ\n]/g, ' ').replace(/\s{2,}/g, ' ').trim();
        if (printable.length > 20) {
          const sliced = printable.slice(0, 14000);
          setLocalExtractedText(sliced);
          applyLocalEntities(sliced);
        }
      } catch {
        // binary file
      }
    }
  };

  const handleAuthorizedOcrExtract = async () => {
    if (!file) {
      setFeedback({ type: 'err', text: 'Sélectionnez d’abord un fichier image (JPG/PNG) ou PDF local à extraire.' });
      return;
    }
    if (isPersonalData && !externalAnalysisAuthorized) {
      setFeedback({
        type: 'err',
        text: 'Protection des données : cochez l’autorisation explicite d’analyse externe avant de transmettre ce document.',
      });
      return;
    }

    setOcrLoading(true);
    setFeedback(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const base64 = await readFileAsBase64(file);

      const resp = await fetch('/api/ai/document-extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          base64Data: base64,
          mimeType: file.type,
          fileName: file.name,
          externalAnalysisAuthorized: !isPersonalData || externalAnalysisAuthorized,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Échec OCR.');
      const extractedText = (json.extractedText || '').slice(0, 14500);
      setLocalExtractedText(extractedText);
      if (json.extractedEntities) {
        const ent = json.extractedEntities as ExtractedVerificationEntities;
        setLocalExtractedEntities(ent);
        if (!docOrgName && ent.organizations[0]) setDocOrgName(ent.organizations[0]);
        if (!docDestCountry && ent.countries[0]) setDocDestCountry(ent.countries[0]);
        if (!docWebsiteUrl && ent.websites[0]) setDocWebsiteUrl(ent.websites[0]);
      } else {
        setLocalExtractedEntities(extractDeterministicEntities(extractedText));
      }
      setFeedback({
        type: 'ok',
        text: `Extraction OCR et des coordonnées effectuée (${json.anomalies?.length || 0} indicateur(s) relevé(s)). Vérification humaine requise.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Extraction OCR impossible.' });
    } finally {
      setOcrLoading(false);
    }
  };

  const runAutomatedDeepAnalysisForDoc = async (params: {
    docId: string;
    docTitle: string;
    docCategory: string;
    docExtractedText: string;
    docLinkedCaseId?: string;
    orgName?: string;
    destCountry?: string;
    websiteUrl?: string;
    contactEmail?: string;
    contactPhone?: string;
    inlineFile?: { mimeType: string; base64Data: string };
  }): Promise<AutomatedVerificationReport> => {
    const linked = cases.find((c) => c.id === params.docLinkedCaseId);
    const localEnt = extractDeterministicEntities(params.docExtractedText || '');
    const report = await runDeepVerificationApi({
      subjectType: 'document',
      title: params.docTitle,
      proposalType: params.docCategory,
      organizationName: params.orgName || linked?.organizationName || localEnt.organizations[0],
      originCountry: linked?.originCountry || 'Côte d’Ivoire',
      destinationCountry: params.destCountry || linked?.destinationCountry || localEnt.countries[0],
      websiteUrl: params.websiteUrl || linked?.website || localEnt.websites[0],
      contactEmail: params.contactEmail || localEnt.emails[0],
      contactPhone: params.contactPhone || linked?.contactInfo || localEnt.phones[0],
      rawText: params.docExtractedText || `Document soumis : ${params.docTitle} (${params.docCategory}).`,
      procedures,
      organizations,
      inlineFile: params.inlineFile,
    });

    const mergedAnomalies = Array.from(
      new Set([
        ...(params.docExtractedText ? detectLocalAnomalies(params.docExtractedText) : []),
        ...(report.documentAndTechnicalAnomalies || []),
      ])
    )
      .slice(0, 20)
      .map((a) => a.slice(0, 290));

    const aiReportJson = serializeBoundedJson(report as unknown as Record<string, unknown>, 19500);
    const aiAnalyzedAt = new Date().toISOString();

    await updateGenericRecord(
      'documents',
      params.docId,
      {
        aiReportJson,
        aiVerdict: report.authenticityVerdict,
        aiScore: report.authenticityScore,
        aiAnalyzedAt,
        anomaliesDetected: mergedAnomalies,
      },
      currentUser,
      'ANALYSE_WEB_DOCUMENT'
    );

    return report;
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!file || !title.trim()) {
      setFeedback({ type: 'err', text: 'Sélectionnez un fichier autorisé (PDF, JPG, JPEG, PNG, DOCX, XLSX) et saisissez un titre.' });
      return;
    }

    const ext = (file.name.split('.').pop()?.toUpperCase() || 'PDF') as DocumentFormat;
    if (!['PDF', 'JPG', 'JPEG', 'PNG', 'DOCX', 'XLSX'].includes(ext)) {
      setFeedback({ type: 'err', text: 'Format non autorisé. Formats acceptés : PDF, JPG, JPEG, PNG, DOCX, XLSX.' });
      return;
    }

    const isBinaryVisualOrPdf = ['image/jpeg', 'image/png', 'application/pdf'].includes(file.type);
    if (localExtractedText.trim() || docWebsiteUrl.trim() || !isBinaryVisualOrPdf) {
      const relevance = validateAnalysisRelevance({
        title: title.trim(),
        categoryLabel: category,
        indicatorLabels: [category],
        rawText: localExtractedText.trim(),
        url: docWebsiteUrl.trim(),
        organizationName: docOrgName.trim(),
        destinationCountry: docDestCountry.trim(),
        hasBinaryAttachment: isBinaryVisualOrPdf,
      });
      if (!relevance.valid) {
        setFeedback({
          type: 'err',
          text: relevance.reason || 'Document rejeté automatiquement : sans rapport avec le titre ou les indicateurs d’analyse.',
        });
        return;
      }
    }

    setUploading(true);
    try {
      const docId = makeId('doc');
      const uploaded = await uploadDocumentFile(file, docId, currentUser.uid);

      const workingText = localExtractedText;
      const workingEntities = localExtractedEntities;
      let inlineFile: { mimeType: string; base64Data: string } | undefined;

      const canSendExternal = !isPersonalData || externalAnalysisAuthorized;
      const isVisualOrPdf = ['image/jpeg', 'image/png', 'application/pdf'].includes(file.type);

      // Read base64 for visual/PDF inspection directly in deep-verify if authorized and file <= 4.5 MB
      if (canSendExternal && isVisualOrPdf && file.size <= 4_500_000) {
        try {
          const base64Data = await readFileAsBase64(file);
          inlineFile = { mimeType: file.type, base64Data };
        } catch {
          // Continue with available metadata/text
        }
      }

      const anomalies = workingText ? detectLocalAnomalies(workingText) : [];
      const docTitle = title.trim();

      const createdId = await createGenericRecord(
        'documents',
        'doc',
        {
          title: docTitle,
          fileName: file.name.slice(0, 200),
          fileFormat: ext,
          fileSize: file.size,
          category,
          confidentiality,
          version: version.trim() || '1.0',
          authorId: currentUser.uid,
          authorName: currentUser.displayName,
          linkedCaseId: linkedCaseId || undefined,
          storagePath: uploaded?.storagePath,
          downloadUrl: uploaded?.downloadUrl,
          extractedText: workingText ? workingText.slice(0, 14500) : undefined,
          anomaliesDetected: anomalies,
          isPersonalData,
          externalAnalysisAuthorized,
        },
        currentUser,
        'AJOUT_DOCUMENT',
        docTitle
      );

      let analysisNote = '';
      let analysisFailed = false;
      if (autoAnalyzeOnUpload && canSendExternal) {
        setDeepAnalyzing(true);
        try {
          const report = await runAutomatedDeepAnalysisForDoc({
            docId: createdId,
            docTitle,
            docCategory: category,
            docExtractedText: workingText,
            docLinkedCaseId: linkedCaseId || undefined,
            orgName: docOrgName.trim() || workingEntities?.organizations?.[0] || undefined,
            destCountry: docDestCountry.trim() || workingEntities?.countries?.[0] || undefined,
            websiteUrl: docWebsiteUrl.trim() || workingEntities?.websites?.[0] || undefined,
            contactEmail: workingEntities?.emails?.[0] || undefined,
            contactPhone: workingEntities?.phones?.[0] || undefined,
            inlineFile,
          });
          analysisNote = ` Analyse Web & authenticité terminée (indice : ${report.authenticityScore}/100).`;
        } catch (aiErr) {
          analysisFailed = true;
          analysisNote = ` Document enregistré, mais l’analyse Web automatique a échoué : ${aiErr instanceof Error ? aiErr.message : 'erreur'}`;
        } finally {
          setDeepAnalyzing(false);
        }
      }

      setFile(null);
      setTitle('');
      setPreviewDataUrl(null);
      setLocalExtractedText('');
      setLocalExtractedEntities(null);
      setDocOrgName('');
      setDocDestCountry('');
      setDocWebsiteUrl('');
      setPendingSelectDocId(createdId);
      await onRefresh();

      setFeedback({
        type: analysisFailed ? 'err' : 'ok',
        text: `${uploaded ? 'Document téléversé et indexé.' : 'Document enregistré dans Firestore.'}${analysisNote}`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur lors du téléversement.' });
    } finally {
      setUploading(false);
    }
  };

  const canDeleteDocument = (d: DocumentRecord): boolean => {
    if (currentUser.role === 'super_admin' || currentUser.role === 'director') return true;
    if (d.createdBy === currentUser.uid) return true;
    if (d.confidentiality !== 'strictement_confidentiel' && ['fact_checker', 'data_research'].includes(currentUser.role)) {
      return true;
    }
    if (d.confidentiality === 'strictement_confidentiel' && currentUser.role === 'protection_officer') {
      return true;
    }
    return false;
  };

  const handleAnalyzeDoc = async (targetDoc: DocumentRecord) => {
    if (targetDoc.isPersonalData && !targetDoc.externalAnalysisAuthorized) {
      selectDoc(targetDoc);
      setFeedback({
        type: 'err',
        text: 'Autorisation requise : ce document contient des données personnelles sans autorisation d’analyse externe.',
      });
      return;
    }

    const isSelected = selectedDoc?.id === targetDoc.id;
    const extraNotes = isSelected ? editAnnotations : targetDoc.annotations || '';
    const combinedDocText = `${targetDoc.extractedText || ''}\n${extraNotes}`.trim();
    if (combinedDocText) {
      const relevance = validateAnalysisRelevance({
        title: targetDoc.title,
        categoryLabel: targetDoc.category,
        indicatorLabels: [targetDoc.category],
        rawText: combinedDocText,
        hasBinaryAttachment: Boolean(targetDoc.storagePath || targetDoc.downloadUrl),
      });
      if (!relevance.valid) {
        selectDoc(targetDoc);
        setFeedback({
          type: 'err',
          text: relevance.reason || 'Document rejeté automatiquement : sans rapport avec le titre ou les indicateurs d’analyse.',
        });
        return;
      }
    }

    selectDoc(targetDoc);
    setDeepAnalyzing(true);
    setAnalyzingDocId(targetDoc.id);
    setFeedback(null);
    try {
      const linkedCase = isSelected ? editLinkedCase || targetDoc.linkedCaseId : targetDoc.linkedCaseId;
      const report = await runAutomatedDeepAnalysisForDoc({
        docId: targetDoc.id,
        docTitle: targetDoc.title,
        docCategory: targetDoc.category,
        docExtractedText: combinedDocText,
        docLinkedCaseId: linkedCase,
      });

      const updatedDoc: DocumentRecord = {
        ...targetDoc,
        aiReportJson: serializeBoundedJson(report as unknown as Record<string, unknown>, 19500),
        aiVerdict: report.authenticityVerdict,
        aiScore: report.authenticityScore,
        aiAnalyzedAt: report.generatedAt,
      };
      setSelectedDoc(updatedDoc);
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Analyse automatisée de « ${targetDoc.title} » terminée : indice ${report.authenticityScore}/100.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de l’analyse automatisée.' });
    } finally {
      setDeepAnalyzing(false);
      setAnalyzingDocId(null);
    }
  };

  const handleConfirmDeleteDoc = async () => {
    if (!deleteTarget) return;
    setDeletingDoc(true);
    setFeedback(null);
    try {
      const deletedTitle = deleteTarget.title;
      await deleteDocumentRecord(deleteTarget, currentUser);
      if (selectedDoc?.id === deleteTarget.id) {
        setSelectedDoc(null);
      }
      setDeleteTarget(null);
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Le document « ${deletedTitle} » a été effacé définitivement.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’effacer ce document.',
      });
    } finally {
      setDeletingDoc(false);
    }
  };

  const handleSaveDocAnnotations = async () => {
    if (!selectedDoc) return;
    setUploading(true);
    try {
      const mergedText = selectedDoc.extractedText || '';
      const anomalies = detectLocalAnomalies(`${mergedText}\n${editAnnotations}`);
      await updateGenericRecord(
        'documents',
        selectedDoc.id,
        {
          annotations: editAnnotations,
          comments: editComments,
          version: editVersion || selectedDoc.version,
          linkedCaseId: editLinkedCase || undefined,
          anomaliesDetected: anomalies,
        },
        currentUser,
        'ANNOTATION_DOCUMENT'
      );
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Annotations, commentaires et version mis à jour.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Mise à jour refusée.' });
    } finally {
      setUploading(false);
    }
  };

  const compareDoc = documents.find((d) => d.id === compareDocId);
  const selectedReport = parseAiReport(selectedDoc?.aiReportJson);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {mode === 'document_analysis' ? 'Analyse documentaire automatisée' : 'Centre documentaire institutionnel'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {mode === 'document_analysis'
            ? 'Examen des contrats, offres, lettres d’admission et justificatifs : OCR, vérifications en ligne via moteurs de recherche, détection d’anomalies et rapport d’authenticité pour les agents.'
            : 'Archivage sécurisé, gestion des versions, classification de confidentialité et analyse documentaire automatisée.'}
        </p>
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

      {/* Secure Upload & Automatic Deep Verification Panel */}
      <form
        onSubmit={handleUploadSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Upload className="w-4 h-4 text-sky-700" />
            <span>Soumission de document & analyse automatisée (PDF, JPG, JPEG, PNG, DOCX, XLSX)</span>
          </div>
          {deepAnalyzing && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400">
              <Globe className="w-3.5 h-3.5 animate-spin" />
              <span>Recherches Internet et génération du rapport en cours...</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Fichier source *</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
              onChange={handleFilePick}
              className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:text-xs"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Titre du document *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Catégorie</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              {DOC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Organisation / Émetteur mentionné</label>
            <input
              type="text"
              value={docOrgName}
              onChange={(e) => setDocOrgName(e.target.value)}
              placeholder="Ex. Cabinet, entreprise, université..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Pays de destination visé</label>
            <input
              type="text"
              value={docDestCountry}
              onChange={(e) => setDocDestCountry(e.target.value)}
              placeholder="Ex. Canada, France, Belgique..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Site web / URL figurant sur le document</label>
            <input
              type="text"
              value={docWebsiteUrl}
              onChange={(e) => setDocWebsiteUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Niveau de confidentialité</label>
            <select
              value={confidentiality}
              onChange={(e) => setConfidentiality(e.target.value as ConfidentialityLevel)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="public_interne">Public interne (tous agents)</option>
              <option value="interne">Interne standard</option>
              <option value="restreint">Restreint (analyse & recherche)</option>
              <option value="strictement_confidentiel">Strictement confidentiel (Direction & Protection)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Lier à un dossier Fact-Checking</label>
            <select
              value={linkedCaseId}
              onChange={(e) => handleLinkedCaseChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              <option value="">Aucun dossier lié</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseNumber} — {c.organizationName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Version</label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>

        {/* Data Protection & Automated Analysis Gate */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>Protection des données & déclenchement automatique du moteur d’analyse</span>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isPersonalData}
              onChange={(e) => setIsPersonalData(e.target.checked)}
            />
            <span>Ce document contient des données personnelles (identité, passeport, coordonnées, contrat nominatif).</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={externalAnalysisAuthorized}
              onChange={(e) => setExternalAnalysisAuthorized(e.target.checked)}
            />
            <span>Autorisation accordée pour le traitement OCR et la vérification automatisée sur les moteurs de recherche.</span>
          </label>
          <label className="flex items-center gap-2 font-medium text-sky-800 dark:text-sky-300">
            <input
              type="checkbox"
              checked={autoAnalyzeOnUpload}
              onChange={(e) => setAutoAnalyzeOnUpload(e.target.checked)}
            />
            <span>
              Analyser automatiquement le document dès l’enregistrement (recherches Internet, vérification de l’offre/organisation et génération du rapport pour les agents)
            </span>
          </label>
        </div>

        {(previewDataUrl || localExtractedText) && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {previewDataUrl && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-2 max-h-56 overflow-auto bg-slate-50 dark:bg-slate-950">
                  {file?.type === 'application/pdf' ? (
                    <iframe src={previewDataUrl} title="Prévisualisation PDF" className="w-full h-48" />
                  ) : (
                    <img src={previewDataUrl} alt="Prévisualisation" className="max-h-48 mx-auto object-contain" />
                  )}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Texte extrait / OCR</label>
                <textarea
                  rows={6}
                  value={localExtractedText}
                  onChange={(e) => {
                    setLocalExtractedText(e.target.value);
                    setLocalExtractedEntities(
                      mergeExtractedEntities(localExtractedEntities, extractDeterministicEntities(e.target.value))
                    );
                  }}
                  placeholder="Texte extrait automatiquement ou saisi pour détection d’anomalies..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
            </div>

            {localExtractedEntities && (
              <ExtractedEntitiesPanel
                entities={localExtractedEntities}
                title="Données pré-extraites du fichier (vérification immédiate)"
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={handleAuthorizedOcrExtract}
            disabled={ocrLoading || !file}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg disabled:opacity-40"
          >
            <ScanText className="w-3.5 h-3.5" />
            <span>{ocrLoading ? 'Extraction OCR...' : 'Pré-extraire le texte (OCR)'}</span>
          </button>
          <button
            type="submit"
            disabled={uploading || deepAnalyzing || !file}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {uploading || deepAnalyzing
                ? 'Enregistrement et analyse en cours...'
                : autoAnalyzeOnUpload
                ? 'Soumettre et générer le rapport automatisé'
                : 'Enregistrer le document'}
            </span>
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes catégories</option>
          {DOC_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Tous formats</option>
          {['PDF', 'JPG', 'JPEG', 'PNG', 'DOCX', 'XLSX'].map((fmt) => (
            <option key={fmt} value={fmt}>
              {fmt}
            </option>
          ))}
        </select>
      </div>

      {/* Documents List & Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`${selectedDoc ? 'xl:col-span-5' : 'xl:col-span-12'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4">Authenticité IA & Web</th>
                  <th className="py-3 px-4 text-right">Signaux</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Aucun document enregistré pour votre niveau d’autorisation.
                    </td>
                  </tr>
                ) : (
                  filtered.map((d) => {
                    const isRowAnalyzing = analyzingDocId === d.id;
                    const hasReport = Boolean(d.aiVerdict || d.aiReportJson);
                    return (
                      <tr
                        key={d.id}
                        onClick={() => selectDoc(d)}
                        className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                          selectedDoc?.id === d.id ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 dark:text-white">{d.title}</p>
                          <p className="text-slate-500">
                            {d.category} · {d.authorName}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          {d.fileFormat} · v{d.version}
                        </td>
                        <td className="py-3 px-4">
                          {d.aiVerdict ? (
                            <div>
                              <span
                                className={`font-semibold ${
                                  d.aiVerdict === 'authentique_probable'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : d.aiVerdict === 'douteux_a_verifier'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-red-700 dark:text-red-400'
                                }`}
                              >
                                {d.aiScore ?? '—'}/100
                              </span>
                              <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {AUTHENTICITY_VERDICT_LABELS[d.aiVerdict]}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">Non analysé</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {d.anomaliesDetected?.length || 0}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleAnalyzeDoc(d)}
                              disabled={deepAnalyzing}
                              title={hasReport ? 'Relancer l’analyse de ce document' : 'Analyser ce document'}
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
                            {canDeleteDocument(d) && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(d)}
                                disabled={deletingDoc}
                                title="Effacer ce document soumis"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Effacer</span>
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

        {selectedDoc && (
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedDoc.fileFormat} · v{selectedDoc.version} · {selectedDoc.confidentiality}
                </p>
                <h3 className="text-base font-semibold mt-0.5">{selectedDoc.title}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleAnalyzeDoc(selectedDoc)}
                  disabled={deepAnalyzing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-700 hover:bg-sky-600 text-white rounded-lg disabled:opacity-50"
                >
                  <Globe className={`w-3.5 h-3.5 ${analyzingDocId === selectedDoc.id ? 'animate-spin' : ''}`} />
                  <span>
                    {analyzingDocId === selectedDoc.id
                      ? 'Analyse Internet en cours...'
                      : selectedReport
                      ? 'Relancer l’analyse'
                      : 'Analyser (Web & Moteurs de recherche)'}
                  </span>
                </button>
                {selectedDoc.downloadUrl && (
                  <a
                    href={selectedDoc.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white rounded-lg"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Télécharger</span>
                  </a>
                )}
                {canDeleteDocument(selectedDoc) && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedDoc)}
                    disabled={deletingDoc}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Effacer</span>
                  </button>
                )}
              </div>
            </div>

            {/* Automated Web-Grounded Report Panel */}
            {selectedReport ? (
              <AutomatedReportPanel
                report={selectedReport}
                reference={selectedDoc.id.toUpperCase()}
                subjectTitle={selectedDoc.title}
                destinationCountry={cases.find((c) => c.id === selectedDoc.linkedCaseId)?.destinationCountry}
                organizationName={cases.find((c) => c.id === selectedDoc.linkedCaseId)?.organizationName}
              />
            ) : (
              <div className="space-y-3">
                <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-3">
                  <span>
                    Aucun rapport automatisé complet n’a encore été généré pour ce document. Lancez l’analyse Internet & documentaire pour vérifier l’authenticité de l’offre et des entités mentionnées.
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeDoc(selectedDoc)}
                    disabled={deepAnalyzing}
                    className="shrink-0 px-3 py-1.5 bg-sky-700 text-white rounded-lg font-medium"
                  >
                    Analyser
                  </button>
                </div>
                {selectedDoc.extractedText && (
                  <ExtractedEntitiesPanel
                    entities={extractDeterministicEntities(selectedDoc.extractedText)}
                    title="Coordonnées et données extraites du texte du document"
                  />
                )}
              </div>
            )}

            {selectedDoc.anomaliesDetected && selectedDoc.anomaliesDetected.length > 0 && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg space-y-1 text-xs">
                <p className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Indicateurs de risque relevés (ne constituent pas une preuve automatique de fraude)</span>
                </p>
                <ul className="list-disc pl-5 space-y-0.5 text-amber-900 dark:text-amber-200">
                  {selectedDoc.anomaliesDetected.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Document comparison */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Texte extrait & comparaison</span>
                </span>
                <select
                  value={compareDocId}
                  onChange={(e) => setCompareDocId(e.target.value)}
                  className="px-2.5 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                >
                  <option value="">Aucune comparaison</option>
                  {documents
                    .filter((d) => d.id !== selectedDoc.id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} ({d.fileFormat})
                      </option>
                    ))}
                </select>
              </div>
              <div className={`grid ${compareDoc ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded max-h-40 overflow-y-auto font-mono text-[11px] whitespace-pre-wrap">
                  {selectedDoc.extractedText || 'Aucun texte extrait enregistré.'}
                </div>
                {compareDoc && (
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded max-h-40 overflow-y-auto font-mono text-[11px] whitespace-pre-wrap">
                    <p className="font-sans font-semibold mb-1 text-sky-700">{compareDoc.title}</p>
                    {compareDoc.extractedText || 'Aucun texte extrait enregistré.'}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Version</label>
                <input
                  type="text"
                  value={editVersion}
                  onChange={(e) => setEditVersion(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Lier au dossier Fact-Checking</label>
                <select
                  value={editLinkedCase}
                  onChange={(e) => setEditLinkedCase(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                >
                  <option value="">Non lié</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.caseNumber}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-medium mb-1">Annotations analytiques</label>
              <textarea
                rows={2}
                value={editAnnotations}
                onChange={(e) => setEditAnnotations(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="text-xs">
              <label className="block font-medium mb-1">Commentaires d’équipe</label>
              <textarea
                rows={2}
                value={editComments}
                onChange={(e) => setEditComments(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveDocAnnotations}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg"
              >
                <FileSearch className="w-3.5 h-3.5" />
                <span>Enregistrer l’analyse documentaire</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-red-700 dark:text-red-400">
              Effacer le document soumis
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Voulez-vous vraiment supprimer définitivement le document <span className="font-semibold">« {deleteTarget.title} »</span> ({deleteTarget.fileName}) ? Cette opération est journalisée dans l’audit.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deletingDoc}
                className="px-3.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteDoc()}
                disabled={deletingDoc}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-red-700 hover:bg-red-600 text-white rounded-lg disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingDoc ? 'Suppression...' : 'Confirmer la suppression'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
