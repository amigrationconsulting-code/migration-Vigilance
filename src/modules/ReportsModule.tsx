import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Plus, Merge, ArrowUpRight, Trash2, History, X, CheckCircle2, AlertCircle, Sparkles, Globe, RefreshCw } from 'lucide-react';
import {
  AutomatedVerificationReport,
  ExtractedVerificationEntities,
  MigrationProcedure,
  MigrationReport,
  OrganizationRecord,
  REPORT_CATEGORIES,
  REPORT_STATUS_LABELS,
  ReportHistoryEntry,
  ReportStatus,
  UrgencyLevel,
  UserProfile,
} from '../types/domain';
import {
  createReport,
  deleteReportAdminOnly,
  extractEntitiesApi,
  fetchReportHistory,
  runDeepVerificationApi,
  updateReport,
} from '../services/firestoreService';
import { ExtractedEntitiesPanel } from '../components/ExtractedEntitiesPanel';
import { AutomatedReportPanel } from '../components/AutomatedReportPanel';
import { extractDeterministicEntities, mergeExtractedEntities } from '../utils/entityExtractor';

interface ReportsModuleProps {
  reports: MigrationReport[];
  agents: UserProfile[];
  procedures?: MigrationProcedure[];
  organizations?: OrganizationRecord[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onEscalateToFactChecking: (report: MigrationReport) => Promise<void>;
  onOrientToProtection: (report: MigrationReport) => void;
}

const ITEMS_PER_PAGE = 10;

export const ReportsModule: React.FC<ReportsModuleProps> = ({
  reports,
  agents,
  procedures = [],
  organizations = [],
  currentUser,
  globalSearch,
  onRefresh,
  onEscalateToFactChecking,
  onOrientToProtection,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [selectedReport, setSelectedReport] = useState<MigrationReport | null>(null);
  const [historyList, setHistoryList] = useState<ReportHistoryEntry[]>([]);
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MigrationReport | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [page, setPage] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form state
  const [receivedAt, setReceivedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [receptionChannel, setReceptionChannel] = useState('Signalement direct');
  const [country, setCountry] = useState('Côte d’Ivoire');
  const [region, setRegion] = useState('District d’Abidjan');
  const [locality, setLocality] = useState('Abidjan');
  const [riskType, setRiskType] = useState<string>(REPORT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [entityImplicated, setEntityImplicated] = useState('');
  const [url, setUrl] = useState('');
  const [platform, setPlatform] = useState('Facebook');
  const [amountRequested, setAmountRequested] = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [incidentDate, setIncidentDate] = useState('');
  const [urgency, setUrgency] = useState<UrgencyLevel>('moyen');
  const [assignedAgentId, setAssignedAgentId] = useState(currentUser.uid);
  const [attachmentNamesText, setAttachmentNamesText] = useState('');
  const [formExtractedEntities, setFormExtractedEntities] = useState<ExtractedVerificationEntities | null>(null);
  const [extractingForm, setExtractingForm] = useState(false);
  const [inspectorEntities, setInspectorEntities] = useState<ExtractedVerificationEntities | null>(null);
  const [extractingInspector, setExtractingInspector] = useState(false);
  const [analyzingReportId, setAnalyzingReportId] = useState<string | null>(null);
  const [webReportsByReportId, setWebReportsByReportId] = useState<Record<string, AutomatedVerificationReport>>({});

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (categoryFilter && r.riskType !== categoryFilter) return false;
      if (urgencyFilter && r.urgency !== urgencyFilter) return false;
      if (q) {
        const hay = `${r.referenceNumber} ${r.organizationName || ''} ${r.entityImplicated || ''} ${r.riskType} ${r.region} ${r.locality} ${r.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, statusFilter, categoryFilter, urgencyFilter, globalSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  useEffect(() => {
    if (!selectedReport) {
      setHistoryList([]);
      setInspectorEntities(null);
      return;
    }
    setInspectorEntities(
      extractDeterministicEntities(selectedReport.description, {
        websiteUrl: selectedReport.url,
        contactPhone: selectedReport.reporterContact,
        organizationName: selectedReport.organizationName || selectedReport.entityImplicated,
        originCountry: selectedReport.country,
      })
    );
    fetchReportHistory(selectedReport.id)
      .then(setHistoryList)
      .catch(() => setHistoryList([]));
  }, [selectedReport]);

  const readFileBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const s = String(r.result || '');
        const idx = s.indexOf(',');
        resolve(idx >= 0 ? s.slice(idx + 1) : s);
      };
      r.onerror = reject;
      r.readAsDataURL(file);
    });

  const handleExtractFromFormFileOrText = async (pickedFile?: File) => {
    setFeedback(null);
    let textPayload = description.trim();
    let inlineFile: { mimeType: string; base64Data: string } | undefined;
    let fileName: string | undefined;

    if (pickedFile) {
      fileName = pickedFile.name;
      setAttachmentNamesText((prev) =>
        prev ? (prev.includes(pickedFile.name) ? prev : `${prev}, ${pickedFile.name}`) : pickedFile.name
      );
      const ext = pickedFile.name.split('.').pop()?.toUpperCase() || '';
      if (ext === 'XLSX') {
        try {
          const wb = XLSX.read(await pickedFile.arrayBuffer(), { type: 'array' });
          const sheet = wb.SheetNames[0];
          if (sheet) {
            const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheet]).slice(0, 12000);
            textPayload = textPayload ? `${textPayload}\n\n[Contenu ${pickedFile.name}]\n${csv}` : csv;
          }
        } catch {
          // ignore
        }
      } else if (['image/jpeg', 'image/png', 'application/pdf'].includes(pickedFile.type) && pickedFile.size <= 4_500_000) {
        inlineFile = { mimeType: pickedFile.type, base64Data: await readFileBase64(pickedFile) };
      } else {
        try {
          const raw = (await pickedFile.text()).replace(/[^\x20-\x7EÀ-ÿ\n]/g, ' ').replace(/\s{2,}/g, ' ').trim();
          if (raw.length > 15) {
            textPayload = textPayload ? `${textPayload}\n\n${raw.slice(0, 12000)}` : raw.slice(0, 12000);
          }
        } catch {
          // ignore
        }
      }
    }

    if (!textPayload && !inlineFile) {
      setFeedback({ type: 'err', text: 'Collez une description ou sélectionnez un fichier pour extraire les données.' });
      return;
    }

    setExtractingForm(true);
    try {
      const res = await extractEntitiesApi({
        rawText: textPayload,
        fileName,
        inlineFile,
        hints: {
          websiteUrl: url || undefined,
          organizationName: organizationName || undefined,
          originCountry: country || undefined,
        },
      });
      const ent = res.extractedEntities;
      setFormExtractedEntities(ent);
      if (!description.trim() && res.extractedText) {
        setDescription(res.extractedText.slice(0, 4800));
      } else if (pickedFile && res.extractedText && !description.includes(pickedFile.name)) {
        setDescription((prev) => `${prev ? `${prev}\n\n` : ''}[Extrait ${pickedFile.name}]\n${res.extractedText}`.slice(0, 4800));
      }
      if (!organizationName && ent.organizations[0]) setOrganizationName(ent.organizations[0]);
      if (!entityImplicated && ent.personNames[0]) setEntityImplicated(ent.personNames[0]);
      if (!url && ent.websites[0]) setUrl(ent.websites[0].startsWith('http') ? ent.websites[0] : `https://${ent.websites[0]}`);
      if (ent.locations[0] && locality === 'Abidjan') setLocality(ent.locations[0]);
      if (ent.countries.length > 0) {
        const foreign = ent.countries.find((c) => !c.toLowerCase().includes('ivoire'));
        if (foreign && country === 'Côte d’Ivoire') setCountry(foreign);
      }
      setFeedback({ type: 'ok', text: 'Toutes les coordonnées et données vérifiables ont été extraites.' });
    } catch (err) {
      if (textPayload) {
        setFormExtractedEntities(extractDeterministicEntities(textPayload));
      }
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Extraction IA indisponible.' });
    } finally {
      setExtractingForm(false);
    }
  };

  const handleDeepExtractInspector = async () => {
    if (!selectedReport) return;
    setExtractingInspector(true);
    setFeedback(null);
    try {
      const res = await extractEntitiesApi({
        rawText: selectedReport.description,
        hints: {
          websiteUrl: selectedReport.url,
          contactPhone: selectedReport.reporterContact,
          organizationName: selectedReport.organizationName || selectedReport.entityImplicated,
          originCountry: selectedReport.country,
        },
      });
      setInspectorEntities((prev) => mergeExtractedEntities(prev, res.extractedEntities));
      setFeedback({ type: 'ok', text: 'Extraction approfondie des données vérifiables terminée.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Extraction impossible.' });
    } finally {
      setExtractingInspector(false);
    }
  };

  const handleAnalyzeReport = async (report: MigrationReport) => {
    setSelectedReport(report);
    setAnalyzingReportId(report.id);
    setFeedback(null);
    try {
      const localEnt = extractDeterministicEntities(report.description, {
        websiteUrl: report.url,
        contactPhone: report.reporterContact,
        organizationName: report.organizationName || report.entityImplicated,
        originCountry: report.country,
      });
      const aiReport = await runDeepVerificationApi({
        subjectType: 'offer',
        title: `${report.referenceNumber} — ${report.riskType}`,
        proposalType: report.riskType,
        organizationName: report.organizationName || report.entityImplicated || localEnt.organizations[0],
        originCountry: report.country,
        destinationCountry: localEnt.countries.find((c) => !c.toLowerCase().includes('ivoire')),
        websiteUrl: report.url || localEnt.websites[0],
        contactEmail: localEnt.emails[0],
        contactPhone: report.reporterContact || localEnt.phones[0],
        amountRequested: report.amountRequested,
        currency: report.currency,
        rawText: report.description,
        procedures,
        organizations,
      });
      setWebReportsByReportId((prev) => ({ ...prev, [report.id]: aiReport }));
      if (aiReport.extractedEntities) {
        setInspectorEntities((prev) => mergeExtractedEntities(prev, aiReport.extractedEntities));
      }
      setFeedback({
        type: 'ok',
        text: `Analyse Web & authenticité de ${report.referenceNumber} terminée (indice : ${aiReport.authenticityScore}/100).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Échec de l’analyse automatisée du signalement.',
      });
    } finally {
      setAnalyzingReportId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!description.trim() || description.trim().length < 5) {
      setFeedback({ type: 'err', text: 'La description des faits doit contenir au moins 5 caractères.' });
      return;
    }
    setSubmitting(true);
    try {
      const assignedAgent = agents.find((a) => a.uid === assignedAgentId);
      const attachmentNames = attachmentNamesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);

      const res = await createReport(
        {
          receivedAt,
          reporterName: reporterName.trim() || undefined,
          reporterContact: reporterContact.trim() || undefined,
          receptionChannel,
          country: country.trim(),
          region: region.trim(),
          locality: locality.trim(),
          riskType,
          description: description.trim(),
          organizationName: organizationName.trim() || undefined,
          entityImplicated: entityImplicated.trim() || undefined,
          url: url.trim() || undefined,
          platform: platform || undefined,
          amountRequested: amountRequested ? Number(amountRequested) : undefined,
          currency: amountRequested ? currency : undefined,
          incidentDate: incidentDate || undefined,
          urgency,
          assignedAgentId: assignedAgent?.uid || currentUser.uid,
          assignedAgentName: assignedAgent?.displayName || currentUser.displayName,
          status: 'nouveau',
          attachmentNames: attachmentNames.length > 0 ? attachmentNames : undefined,
        },
        currentUser
      );

      setFeedback({ type: 'ok', text: `Signalement ${res.referenceNumber} enregistré avec succès.` });
      setShowForm(false);
      setDescription('');
      setOrganizationName('');
      setEntityImplicated('');
      setUrl('');
      setAmountRequested('');
      setReporterName('');
      setReporterContact('');
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (report: MigrationReport, nextStatus: ReportStatus) => {
    setSubmitting(true);
    try {
      await updateReport(
        report.id,
        { status: nextStatus },
        `Changement de statut : ${REPORT_STATUS_LABELS[report.status]} -> ${REPORT_STATUS_LABELS[nextStatus]}`,
        currentUser
      );
      await onRefresh();
      if (selectedReport?.id === report.id) {
        setSelectedReport({ ...report, status: nextStatus });
      }
      setFeedback({ type: 'ok', text: `Statut du signalement ${report.referenceNumber} mis à jour.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Mise à jour impossible.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMergeReports = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) {
      setFeedback({ type: 'err', text: 'Sélectionnez deux signalements distincts à fusionner.' });
      return;
    }
    const sourceRep = reports.find((r) => r.id === mergeSourceId);
    const targetRep = reports.find((r) => r.id === mergeTargetId);
    if (!sourceRep || !targetRep) return;

    setSubmitting(true);
    try {
      const mergedList = Array.from(new Set([...(targetRep.mergedFromIds || []), sourceRep.id])).slice(0, 20);
      await updateReport(
        targetRep.id,
        { mergedFromIds: mergedList },
        `Fusion reçue du signalement ${sourceRep.referenceNumber} (historique individuel conservé).`,
        currentUser
      );
      await updateReport(
        sourceRep.id,
        { status: 'archive', mergedIntoId: targetRep.id },
        `Signalement fusionné vers le dossier principal ${targetRep.referenceNumber}.`,
        currentUser
      );
      setShowMergeModal(false);
      setMergeSourceId('');
      setMergeTargetId('');
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Signalement ${sourceRep.referenceNumber} fusionné vers ${targetRep.referenceNumber}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de la fusion.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminDelete = async () => {
    if (!deleteTarget || deleteReason.trim().length < 8) {
      setFeedback({ type: 'err', text: 'Une justification écrite (min. 8 caractères) est obligatoire.' });
      return;
    }
    setSubmitting(true);
    try {
      await deleteReportAdminOnly(deleteTarget.id, deleteTarget.referenceNumber, deleteReason.trim(), currentUser);
      setDeleteTarget(null);
      setDeleteReason('');
      setSelectedReport(null);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Suppression exceptionnelle journalisée.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Suppression refusée.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Gestion des signalements</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Réception centralisée, suivi chronologique, fusion des doublons et transmission vers le fact-checking ou la protection.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMergeModal(true)}
            disabled={reports.length < 2}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Merge className="w-3.5 h-3.5" />
            <span>Fusionner</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau signalement</span>
          </button>
        </div>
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

      {/* Creation Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-base font-semibold">Enregistrer un nouveau signalement</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Date de réception</label>
              <input
                type="date"
                value={receivedAt}
                onChange={(e) => setReceivedAt(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Mode de réception</label>
              <select
                value={receptionChannel}
                onChange={(e) => setReceptionChannel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="Signalement direct">Signalement direct</option>
                <option value="Ligne d’écoute">Ligne d’écoute</option>
                <option value="Veille numérique">Veille numérique</option>
                <option value="Relais communautaire">Relais communautaire</option>
                <option value="Partenaire institutionnel">Partenaire institutionnel</option>
                <option value="Courrier / E-mail">Courrier / E-mail</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Catégorie de risque</label>
              <select
                value={riskType}
                onChange={(e) => setRiskType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Nom du déclarant (facultatif)</label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Anonyme si non communiqué"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Coordonnées déclarant (facultatives)</label>
              <input
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                placeholder="Téléphone ou e-mail protégé"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Niveau d’urgence</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="faible">Faible</option>
                <option value="moyen">Moyen</option>
                <option value="eleve">Élevé</option>
                <option value="critique">Critique</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Pays</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Région</label>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Localité</label>
              <input
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Organisation / Intermédiaire concerné</label>
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Personne ou entité mise en cause</label>
              <input
                type="text"
                value={entityImplicated}
                onChange={(e) => setEntityImplicated(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Agent responsable</label>
              <select
                value={assignedAgentId}
                onChange={(e) => setAssignedAgentId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {agents.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.displayName} ({a.unit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Plateforme concernée</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="Facebook">Facebook</option>
                <option value="TikTok">TikTok</option>
                <option value="Instagram">Instagram</option>
                <option value="Telegram">Telegram</option>
                <option value="WhatsApp (transmis)">WhatsApp (transmis)</option>
                <option value="Site Internet">Site Internet</option>
                <option value="Plateforme de recrutement">Plateforme de recrutement</option>
                <option value="Contact physique">Contact physique</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lien Internet (URL)</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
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
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  <option value="XOF">FCFA (XOF)</option>
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                  <option value="CAD">CAD</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date des faits</label>
              <input
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Pièces / Captures disponibles (noms séparés par virgule)</label>
              <input
                type="text"
                value={attachmentNamesText}
                onChange={(e) => setAttachmentNamesText(e.target.value)}
                placeholder="capture_annonce.png, recu_transfert.pdf"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium">Description factuelle des faits *</label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <span>Importer fichier (PDF/Image/DOCX/XLSX)</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleExtractFromFormFileOrText(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={extractingForm}
                  onClick={() => void handleExtractFromFormFileOrText()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-700 text-white rounded-lg hover:bg-sky-600 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{extractingForm ? 'Extraction en cours...' : 'Extraire mails, tél, URL, adresses & pays'}</span>
                </button>
              </div>
            </div>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (e.target.value.trim().length > 15) {
                  setFormExtractedEntities((prev) =>
                    mergeExtractedEntities(prev, extractDeterministicEntities(e.target.value))
                  );
                }
              }}
              required
              placeholder="Décrivez objectivement les faits signalés, collez une annonce ou importez un fichier pour extraire automatiquement toutes les données..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            {formExtractedEntities && (
              <ExtractedEntitiesPanel
                entities={formExtractedEntities}
                title="Données extraites de la soumission (prêtes à vérifier)"
              />
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg disabled:opacity-50"
            >
              {submitting ? 'Enregistrement...' : 'Enregistrer le signalement'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Tous les statuts</option>
          {Object.entries(REPORT_STATUS_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes les catégories</option>
          {REPORT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={urgencyFilter}
          onChange={(e) => {
            setUrgencyFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes urgences</option>
          <option value="critique">Critique</option>
          <option value="eleve">Élevé</option>
          <option value="moyen">Moyen</option>
          <option value="faible">Faible</option>
        </select>
      </div>

      {/* Table & Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`${selectedReport ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-50 dark:bg-slate-950">
                  <th className="py-3 px-4">Référence</th>
                  <th className="py-3 px-4">Catégorie & Localité</th>
                  <th className="py-3 px-4">Urgence</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Date</th>
                  <th className="py-3 px-4 text-right">Analyse</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Aucun signalement enregistré pour ces filtres.
                    </td>
                  </tr>
                ) : (
                  paginated.map((r) => {
                    const isRowAnalyzing = analyzingReportId === r.id;
                    const hasReport = Boolean(webReportsByReportId[r.id]);
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedReport(r)}
                        className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                          selectedReport?.id === r.id ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {r.referenceNumber}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 dark:text-slate-100">{r.riskType}</p>
                          <p className="text-slate-500">
                            {r.locality} · {r.region}
                            {r.organizationName ? ` · ${r.organizationName}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-medium">
                          <span
                            className={
                              r.urgency === 'critique'
                                ? 'text-red-600 dark:text-red-400'
                                : r.urgency === 'eleve'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-300'
                            }
                          >
                            {r.urgency.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">{REPORT_STATUS_LABELS[r.status]}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {r.receivedAt}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => void handleAnalyzeReport(r)}
                            disabled={analyzingReportId !== null}
                            title={hasReport ? 'Relancer l’analyse de ce signalement' : 'Analyser ce signalement'}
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

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 tabular-nums">
                Page {page} / {totalPages} ({filtered.length} résultats)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded disabled:opacity-40"
                >
                  Précédent
                </button>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded disabled:opacity-40"
                >
                  Suivant
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Detailed Inspector */}
        {selectedReport && (
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <p className="font-mono text-sm font-semibold text-sky-700 dark:text-sky-400">
                  {selectedReport.referenceNumber}
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {selectedReport.riskType}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleAnalyzeReport(selectedReport)}
                  disabled={analyzingReportId !== null}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-700 hover:bg-sky-600 text-white rounded-lg disabled:opacity-50"
                >
                  <Globe className={`w-3.5 h-3.5 ${analyzingReportId === selectedReport.id ? 'animate-spin' : ''}`} />
                  <span>
                    {analyzingReportId === selectedReport.id
                      ? 'Analyse...'
                      : webReportsByReportId[selectedReport.id]
                      ? 'Relancer l’analyse'
                      : 'Analyser'}
                  </span>
                </button>
                <button type="button" onClick={() => setSelectedReport(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500">Localisation :</span>
                <p className="font-medium">{selectedReport.locality}, {selectedReport.region} ({selectedReport.country})</p>
              </div>
              <div>
                <span className="text-slate-500">Canal :</span>
                <p className="font-medium">{selectedReport.receptionChannel}</p>
              </div>
              <div>
                <span className="text-slate-500">Organisation citée :</span>
                <p className="font-medium">{selectedReport.organizationName || 'Non précisée'}</p>
              </div>
              <div>
                <span className="text-slate-500">Montant demandé :</span>
                <p className="font-mono font-medium">
                  {selectedReport.amountRequested ? `${selectedReport.amountRequested} ${selectedReport.currency || ''}` : 'Aucun indiqué'}
                </p>
              </div>
              {selectedReport.reporterName && (
                <div>
                  <span className="text-slate-500">Déclarant :</span>
                  <p className="font-medium">{selectedReport.reporterName}</p>
                </div>
              )}
              <div>
                <span className="text-slate-500">Agent responsable :</span>
                <p className="font-medium">{selectedReport.assignedAgentName || 'Non attribué'}</p>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Description des faits :</span>
                <button
                  type="button"
                  onClick={handleDeepExtractInspector}
                  disabled={extractingInspector}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{extractingInspector ? 'Extraction IA...' : 'Extraction approfondie IA (toutes données)'}</span>
                </button>
              </div>
              <p className="p-3 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 whitespace-pre-wrap leading-relaxed">
                {selectedReport.description}
              </p>
            </div>

            {webReportsByReportId[selectedReport.id] ? (
              <AutomatedReportPanel
                report={webReportsByReportId[selectedReport.id]}
                reference={selectedReport.referenceNumber}
                subjectTitle={`${selectedReport.riskType} — ${selectedReport.organizationName || selectedReport.locality}`}
                organizationName={selectedReport.organizationName || selectedReport.entityImplicated}
              />
            ) : (
              inspectorEntities && (
                <ExtractedEntitiesPanel
                  entities={inspectorEntities}
                  title="Données & coordonnées extraites du signalement"
                />
              )
            )}

            {/* Status Update */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Statut opérationnel du signalement
              </label>
              <select
                value={selectedReport.status}
                onChange={(e) => handleStatusChange(selectedReport, e.target.value as ReportStatus)}
                disabled={submitting}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {Object.entries(REPORT_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onEscalateToFactChecking(selectedReport)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-700 text-white rounded-lg hover:bg-sky-800"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Ouvrir un dossier Fact-Checking</span>
              </button>
              <button
                type="button"
                onClick={() => onOrientToProtection(selectedReport)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span>Transmettre Protection</span>
              </button>
              {currentUser.role === 'super_admin' && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Suppression admin</span>
                </button>
              )}
            </div>

            {/* Immutable History */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <History className="w-3.5 h-3.5" />
                <span>Historique complet du dossier</span>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-2">
                {historyList.length === 0 ? (
                  <p className="text-xs text-slate-400">Aucune entrée d’historique chargée.</p>
                ) : (
                  historyList.map((h) => (
                    <div key={h.id} className="text-xs p-2.5 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {h.action} · <span className="text-slate-500">{h.actorName}</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">{h.details}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Merge Modal */}
      {showMergeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleMergeReports}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-base font-semibold">Fusionner deux signalements portant sur les mêmes faits</h3>
            <p className="text-xs text-slate-500">
              Le signalement secondaire sera archivé avec référence vers le dossier principal tout en conservant son historique complet.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">Signalement secondaire (à fusionner)</label>
              <select
                value={mergeSourceId}
                onChange={(e) => setMergeSourceId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="">Sélectionner...</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.referenceNumber} — {r.riskType} ({r.organizationName || r.locality})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Signalement principal (conservé)</label>
              <select
                value={mergeTargetId}
                onChange={(e) => setMergeTargetId(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="">Sélectionner...</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.referenceNumber} — {r.riskType} ({r.organizationName || r.locality})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="px-3.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg"
              >
                Confirmer la fusion
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Delete Justification Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-red-700 dark:text-red-400">
              Suppression exceptionnelle — {deleteTarget.referenceNumber}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Cette action est réservée aux administrateurs et sera inscrite de façon immuable dans le journal d’audit.
            </p>
            <textarea
              rows={3}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="Justification administrative obligatoire..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleAdminDelete}
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium bg-red-700 text-white rounded-lg"
              >
                Supprimer et journaliser
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
