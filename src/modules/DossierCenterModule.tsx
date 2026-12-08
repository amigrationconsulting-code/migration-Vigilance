import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileDown,
  FileText,
  FolderKanban,
  History,
  Link2,
  Loader2,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AGE_GROUPS,
  DOSSIER_CATEGORIES,
  DOSSIER_CATEGORY_MAP,
  MULTICHANNEL_TYPES,
  MultichannelContentType,
  OFFICIAL_CONCLUSIONS,
  PREDEFINED_INDICATORS,
} from '../data/indicatorsCatalog';
import {
  CredibilityDeductionSummary,
  CustomIndicatorRecord,
  DocumentRecord,
  DossierCategoryId,
  DossierRecord,
  MigrationReport,
  MultichannelAnalysisOutput,
  MultichannelArtifact,
  ResourceExistenceStatus,
  UserProfile,
  VerificationCase,
} from '../types/domain';
import {
  createCustomIndicator,
  createDossierRecord,
  deleteDossierRecord,
  makeId,
  runMultichannelVerificationApi,
  updateDossierRecord,
  uploadDocumentFile,
  validateAndArchiveDossier,
} from '../services/firestoreService';
import { parseUploadedDocumentFile } from '../services/documentParserService';
import { extractDeterministicEntities } from '../utils/entityExtractor';
import { computeCredibilityDeduction } from '../utils/credibilityCalculator';
import { validateAnalysisRelevance } from '../utils/relevanceValidator';
import { exportIndividualDossierWord } from '../services/wordExportService';
import { exportIndividualDossierPdf } from '../services/pdfService';
import { MultichannelAnalysisPanel } from '../components/MultichannelAnalysisPanel';
import { canApproveValidation } from '../services/rbac';

interface DossierCenterModuleProps {
  dossiers: DossierRecord[];
  customIndicators: CustomIndicatorRecord[];
  agents: UserProfile[];
  currentUser: UserProfile;
  globalSearch: string;
  selectedDossierId: string | null;
  onSelectDossierId: (id: string | null) => void;
  legacyReports: MigrationReport[];
  legacyCases: VerificationCase[];
  legacyDocuments: DocumentRecord[];
  onRefresh: () => Promise<void>;
}

function safeParse<T>(json: string | undefined, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

export const DossierCenterModule: React.FC<DossierCenterModuleProps> = ({
  dossiers,
  customIndicators,
  agents,
  currentUser,
  globalSearch,
  selectedDossierId,
  onSelectDossierId,
  legacyReports,
  legacyCases,
  legacyDocuments,
  onRefresh,
}) => {
  // Filters
  const [localSearch, setLocalSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'' | DossierCategoryId>('');
  const [statusFilter, setStatusFilter] = useState<'' | DossierRecord['statut']>('');
  const [yearFilter, setYearFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');

  // Form / Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DossierCategoryId>('exploitation_moderne_tentative');
  const [indicatorIds, setIndicatorIds] = useState<string[]>([]);
  const [contentTypes, setContentTypes] = useState<MultichannelContentType[]>(['document_fichier']);
  const [originCountry, setOriginCountry] = useState('Côte d’Ivoire');
  const [destinationCountry, setDestinationCountry] = useState('');
  const [region, setRegion] = useState('');
  const [locality, setLocality] = useState('');
  const [ageGroup, setAgeGroup] = useState<string>('Non précisé');
  const [dossierDate, setDossierDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [organizationName, setOrganizationName] = useState('');
  const [personInvolvedName, setPersonInvolvedName] = useState('');
  const [assignedAgentId, setAssignedAgentId] = useState(currentUser.uid);

  const [rawTextContent, setRawTextContent] = useState('');
  const [primaryUrl, setPrimaryUrl] = useState('');
  const [primaryEmail, setPrimaryEmail] = useState('');
  const [emailHeadersRaw, setEmailHeadersRaw] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [socialProfiles, setSocialProfiles] = useState('');

  const [artifacts, setArtifacts] = useState<MultichannelArtifact[]>([]);
  const [inlinePreviewFile, setInlinePreviewFile] = useState<{ mimeType: string; base64Data: string } | undefined>(
    undefined
  );
  const [activeArtifactPageIdx, setActiveArtifactPageIdx] = useState<Record<string, number>>({});

  // Custom indicator quick creator
  const [showNewIndicator, setShowNewIndicator] = useState(false);
  const [newIndGroup, setNewIndGroup] = useState('Indicateur spécifique');
  const [newIndLabel, setNewIndLabel] = useState('');
  const [newIndDesc, setNewIndDesc] = useState('');
  const [newIndSeverity, setNewIndSeverity] = useState<'faible' | 'moyen' | 'eleve' | 'critique'>('moyen');

  // Validation fields
  const [valConclusion, setValConclusion] = useState<string>(OFFICIAL_CONCLUSIONS[3]);
  const [valDecision, setValDecision] = useState('');
  const [valRecommendations, setValRecommendations] = useState('');
  const [valNotes, setValNotes] = useState('');
  const [resourceVerifications, setResourceVerifications] = useState<Record<string, ResourceExistenceStatus | null>>({});

  // Async states & confirmations
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DossierRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [legacyDrawerOpen, setLegacyDrawerOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Quick Top-of-Workspace 3-Option Intake (Files, Text, or Link) & Immediate Indicator Analysis
  const [quickInputMode, setQuickInputMode] = useState<'file' | 'text' | 'url'>('file');
  const [quickCategory, setQuickCategory] = useState<DossierCategoryId>('exploitation_moderne_tentative');
  const [quickIndicatorIds, setQuickIndicatorIds] = useState<string[]>([]);
  const [quickOriginCountry, setQuickOriginCountry] = useState('Afrique subsaharienne');
  const [quickDestinationCountry, setQuickDestinationCountry] = useState('');
  const [quickFiles, setQuickFiles] = useState<File[]>([]);
  const [quickRawText, setQuickRawText] = useState('');
  const [quickUrl, setQuickUrl] = useState('');
  const [quickRunning, setQuickRunning] = useState(false);
  const [quickShowIndicators, setQuickShowIndicators] = useState(false);
  const [lastQuickDossierId, setLastQuickDossierId] = useState<string | null>(null);

  const quickCategoryIndicators = useMemo(() => {
    const builtIn = PREDEFINED_INDICATORS.filter((i) => i.categoryId === quickCategory);
    const custom = customIndicators
      .filter((i) => i.categoryId === quickCategory)
      .map((i) => ({
        id: i.id,
        code: i.code,
        categoryId: i.categoryId,
        indicatorGroup: i.indicatorGroup,
        label: i.label,
        description: i.description,
        severity: i.severity,
      }));
    return [...builtIn, ...custom];
  }, [quickCategory, customIndicators]);

  const lastQuickDossier = useMemo(
    () => (lastQuickDossierId ? dossiers.find((d) => d.id === lastQuickDossierId) || null : null),
    [dossiers, lastQuickDossierId]
  );

  const allIndicatorsForCategory = useMemo(() => {
    const builtIn = PREDEFINED_INDICATORS.filter((i) => i.categoryId === category);
    const custom = customIndicators
      .filter((i) => i.categoryId === category)
      .map((i) => ({
        id: i.id,
        code: i.code,
        categoryId: i.categoryId,
        indicatorGroup: i.indicatorGroup,
        label: i.label,
        description: i.description,
        severity: i.severity,
      }));
    return [...builtIn, ...custom];
  }, [category, customIndicators]);

  const activeDossier = useMemo(
    () => (editingId ? dossiers.find((d) => d.id === editingId) || null : null),
    [dossiers, editingId]
  );

  const activeAnalysis = useMemo<MultichannelAnalysisOutput | null>(
    () => (activeDossier ? safeParse<MultichannelAnalysisOutput | null>(activeDossier.analysisJson, null) : null),
    [activeDossier]
  );

  const liveDeduction = useMemo<CredibilityDeductionSummary | null>(() => {
    if (!activeAnalysis?.extractedEntities) return null;
    return computeCredibilityDeduction({
      entities: activeAnalysis.extractedEntities,
      verifications: resourceVerifications,
      indicatorCount: indicatorIds.length,
      category,
      aiConformityIndex: activeAnalysis.conformityIndex,
      aiRiskIndex: activeAnalysis.riskIndex,
    });
  }, [activeAnalysis, resourceVerifications, indicatorIds.length, category]);

  const hydrateEditorFromDossier = (d: DossierRecord) => {
    setEditingId(d.id);
    setTitle(d.title);
    setCategory(d.category);
    setIndicatorIds(d.indicatorIds || []);
    setContentTypes(d.contentTypes?.length ? d.contentTypes : ['document_fichier']);
    setOriginCountry(d.originCountry || 'Côte d’Ivoire');
    setDestinationCountry(d.destinationCountry || '');
    setRegion(d.region || '');
    setLocality(d.locality || '');
    setAgeGroup(d.ageGroup || 'Non précisé');
    setDossierDate(d.dossierDate || new Date().toISOString().slice(0, 10));
    setOrganizationName(d.organizationName || '');
    setPersonInvolvedName(d.personInvolvedName || '');
    setAssignedAgentId(d.assignedAgentId || currentUser.uid);
    setRawTextContent(d.rawTextContent || '');
    setPrimaryUrl(d.primaryUrl || '');
    setPrimaryEmail(d.primaryEmail || '');
    setEmailHeadersRaw(d.emailHeadersRaw || '');
    setPrimaryPhone(d.primaryPhone || '');
    setSocialProfiles(d.socialProfiles || '');
    setArtifacts(safeParse<MultichannelArtifact[]>(d.artifactsJson, []));
    setResourceVerifications(
      safeParse<Record<string, ResourceExistenceStatus | null>>(d.resourceVerificationsJson, {})
    );
    setInlinePreviewFile(undefined);

    const parsedAnalysis = safeParse<MultichannelAnalysisOutput | null>(d.analysisJson, null);
    setValConclusion(
      d.agentModifiedConclusion || d.officialConclusion || parsedAnalysis?.officialConclusion || OFFICIAL_CONCLUSIONS[3]
    );
    setValDecision(d.agentModifiedDecision || parsedAnalysis?.proposedFinalDecision || '');
    setValRecommendations(
      d.agentModifiedRecommendations ||
        (parsedAnalysis?.recommendations ? parsedAnalysis.recommendations.join('\n') : '')
    );
    setValNotes(d.agentNotes || '');
    setEditorOpen(true);
  };

  useEffect(() => {
    if (selectedDossierId) {
      const found = dossiers.find((d) => d.id === selectedDossierId);
      if (found) {
        hydrateEditorFromDossier(found);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDossierId]);

  const resetFormNew = () => {
    setEditingId(null);
    onSelectDossierId(null);
    setTitle('');
    setCategory('exploitation_moderne_tentative');
    setIndicatorIds([]);
    setContentTypes(['document_fichier']);
    setOriginCountry('Côte d’Ivoire');
    setDestinationCountry('');
    setRegion('');
    setLocality('');
    setAgeGroup('Non précisé');
    setDossierDate(new Date().toISOString().slice(0, 10));
    setOrganizationName('');
    setPersonInvolvedName('');
    setAssignedAgentId(currentUser.uid);
    setRawTextContent('');
    setPrimaryUrl('');
    setPrimaryEmail('');
    setEmailHeadersRaw('');
    setPrimaryPhone('');
    setSocialProfiles('');
    setArtifacts([]);
    setResourceVerifications({});
    setInlinePreviewFile(undefined);
    setValConclusion(OFFICIAL_CONCLUSIONS[3]);
    setValDecision('');
    setValRecommendations('');
    setValNotes('');
    setEditorOpen(true);
  };

  const toggleIndicator = (id: string) => {
    setIndicatorIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleContentType = (ct: MultichannelContentType) => {
    setContentTypes((prev) => {
      if (prev.includes(ct)) {
        return prev.length > 1 ? prev.filter((x) => x !== ct) : prev;
      }
      return [...prev, ct];
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingFiles(true);
    setFeedback(null);

    try {
      const newArtifacts: MultichannelArtifact[] = [];
      let firstInline: { mimeType: string; base64Data: string } | undefined = inlinePreviewFile;

      for (const file of Array.from(files)) {
        const artifactId = makeId('art');
        const parsed = await parseUploadedDocumentFile(file, true);
        const uploaded = await uploadDocumentFile(file, artifactId, currentUser.uid);

        if (!firstInline && parsed.inlineFile) {
          firstInline = parsed.inlineFile;
        }

        newArtifacts.push({
          id: artifactId,
          contentType: ['JPG', 'JPEG', 'PNG'].includes(parsed.fileFormat) ? 'image_visuel' : 'document_fichier',
          label: parsed.fileName,
          fileName: parsed.fileName,
          fileFormat: parsed.fileFormat,
          fileSize: parsed.fileSize,
          storagePath: uploaded?.storagePath,
          downloadUrl: uploaded?.downloadUrl,
          qrDecodedValues: parsed.qrDecodedValues.length ? parsed.qrDecodedValues : undefined,
          extractedText: parsed.extractedText.slice(0, 12000),
          pages: parsed.pages.slice(0, 25),
        });
      }

      setArtifacts((prev) => [...prev, ...newArtifacts]);
      if (firstInline) setInlinePreviewFile(firstInline);
      setFeedback({
        type: 'ok',
        text: `${newArtifacts.length} fichier(s) importé(s), contenu multi-pages extrait${
          newArtifacts.some((a) => a.qrDecodedValues?.length) ? ' et QR code(s) décodé(s)' : ''
        }.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’importation documentaire.',
      });
    } finally {
      setUploadingFiles(false);
      e.target.value = '';
    }
  };

  const handleCreateCustomIndicator = async () => {
    if (!newIndLabel.trim()) return;
    try {
      const code = `CUST-${DOSSIER_CATEGORY_MAP[category].code}-${String(customIndicators.length + 1).padStart(2, '0')}`;
      const newId = await createCustomIndicator(
        {
          code,
          categoryId: category,
          indicatorGroup: newIndGroup.trim() || 'Indicateur personnalisé',
          label: newIndLabel.trim(),
          description: newIndDesc.trim() || newIndLabel.trim(),
          severity: newIndSeverity,
        },
        currentUser
      );
      setIndicatorIds((prev) => [...prev, newId]);
      setNewIndLabel('');
      setNewIndDesc('');
      setShowNewIndicator(false);
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Impossible d’ajouter l’indicateur.' });
    }
  };

  const buildDossierPayload = () => {
    const assigned = agents.find((a) => a.uid === assignedAgentId);
    const parsedDate = new Date(dossierDate || Date.now());
    const year = Number.isNaN(parsedDate.getFullYear()) ? new Date().getFullYear() : parsedDate.getFullYear();
    const month = Number.isNaN(parsedDate.getMonth()) ? new Date().getMonth() + 1 : parsedDate.getMonth() + 1;

    const selectedLabels = indicatorIds
      .map((id) => allIndicatorsForCategory.find((i) => i.id === id)?.label)
      .filter((x): x is string => Boolean(x));

    return {
      title: title.trim() || `Dossier ${DOSSIER_CATEGORY_MAP[category].shortLabel}`,
      category,
      indicatorIds,
      indicatorLabels: selectedLabels,
      contentTypes,
      originCountry: originCountry.trim() || 'Côte d’Ivoire',
      destinationCountry: destinationCountry.trim() || 'Non précisé',
      region: region.trim() || undefined,
      locality: locality.trim() || undefined,
      ageGroup: ageGroup || 'Non précisé',
      dossierDate,
      year,
      month,
      organizationName: organizationName.trim() || undefined,
      personInvolvedName: personInvolvedName.trim() || undefined,
      assignedAgentId: assigned?.uid || currentUser.uid,
      assignedAgentName: assigned?.displayName || currentUser.displayName,
      rawTextContent: rawTextContent.trim() || undefined,
      primaryUrl: primaryUrl.trim() || undefined,
      primaryEmail: primaryEmail.trim() || undefined,
      emailHeadersRaw: emailHeadersRaw.trim() || undefined,
      primaryPhone: primaryPhone.trim() || undefined,
      socialProfiles: socialProfiles.trim() || undefined,
      artifactsJson: artifacts.length ? JSON.stringify(artifacts) : undefined,
    };
  };

  const handleSaveDossier = async (): Promise<string | null> => {
    setFeedback(null);
    if (!title.trim()) {
      setFeedback({ type: 'err', text: 'Veuillez saisir un titre ou objet pour ce dossier.' });
      return null;
    }
    setSaving(true);
    try {
      const payload = buildDossierPayload();
      if (editingId) {
        await updateDossierRecord(editingId, payload, currentUser);
        await onRefresh();
        setFeedback({ type: 'ok', text: 'Dossier mis à jour dans le Centre d’analyse.' });
        return editingId;
      } else {
        const res = await createDossierRecord(payload, currentUser);
        setEditingId(res.id);
        onSelectDossierId(res.id);
        await onRefresh();
        setFeedback({ type: 'ok', text: `Dossier ${res.dossierNumber} créé (ROUGE : ANALYSE EN COURS).` });
        return res.id;
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’enregistrement.' });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const executeAnalysisOnDossier = async (
    targetId: string,
    payloadOverride?: Omit<ReturnType<typeof buildDossierPayload>, 'region' | 'locality' | 'personInvolvedName' | 'emailHeadersRaw'> & {
      region?: string;
      locality?: string;
      personInvolvedName?: string;
      emailHeadersRaw?: string;
    },
    artifactsOverride?: MultichannelArtifact[],
    inlineFileOverride?: { mimeType: string; base64Data: string }
  ) => {
    setAnalyzingId(targetId);
    setFeedback(null);
    try {
      const target = dossiers.find((d) => d.id === targetId);
      const p = payloadOverride || {
        title: target?.title || '',
        category: target?.category || 'exploitation_moderne_tentative',
        indicatorLabels: target?.indicatorLabels || [],
        contentTypes: target?.contentTypes || ['document_fichier'],
        originCountry: target?.originCountry || '',
        destinationCountry: target?.destinationCountry || '',
        organizationName: target?.organizationName,
        primaryUrl: target?.primaryUrl,
        primaryEmail: target?.primaryEmail,
        emailHeadersRaw: target?.emailHeadersRaw,
        primaryPhone: target?.primaryPhone,
        socialProfiles: target?.socialProfiles,
        rawTextContent: target?.rawTextContent,
      };
      const artList =
        artifactsOverride || (target?.artifactsJson ? safeParse<MultichannelArtifact[]>(target.artifactsJson, []) : []);

      const artifactsSummary = artList
        .map((a) => {
          const pageTexts =
            a.pages && a.pages.length > 0
              ? a.pages.map((pg) => `[${a.label} · Page ${pg.pageNumber}]\n${pg.text}`).join('\n')
              : a.extractedText || '';
          return `=== Pièce : ${a.label} (${a.fileFormat || a.contentType}) ===\n${pageTexts}`;
        })
        .join('\n\n')
        .slice(0, 14000);

      const qrValues = Array.from(new Set(artList.flatMap((a) => a.qrDecodedValues || [])));

      const relevance = validateAnalysisRelevance({
        title: p.title,
        categoryLabel: DOSSIER_CATEGORY_MAP[p.category as DossierCategoryId]?.label || p.category,
        indicatorLabels: p.indicatorLabels,
        rawText: [p.rawTextContent || '', artifactsSummary].filter(Boolean).join('\n'),
        url: p.primaryUrl,
        organizationName: p.organizationName,
        destinationCountry: p.destinationCountry,
        originCountry: p.originCountry,
        hasBinaryAttachment: Boolean(inlineFileOverride),
      });
      if (!relevance.valid) {
        setFeedback({ type: 'err', text: relevance.reason || 'Document ou texte rejeté : hors sujet.' });
        setAnalyzingId(null);
        return;
      }

      const analysis = await runMultichannelVerificationApi({
        title: p.title,
        category: DOSSIER_CATEGORY_MAP[p.category as DossierCategoryId]?.label || p.category,
        indicatorLabels: p.indicatorLabels,
        contentTypes: p.contentTypes.map((ct) => MULTICHANNEL_TYPES.find((m) => m.id === ct)?.label || ct),
        originCountry: p.originCountry,
        destinationCountry: p.destinationCountry,
        organizationName: p.organizationName,
        primaryUrl: p.primaryUrl,
        primaryEmail: p.primaryEmail,
        emailHeadersRaw: p.emailHeadersRaw,
        primaryPhone: p.primaryPhone,
        socialProfiles: p.socialProfiles,
        rawText: p.rawTextContent,
        artifactsSummary,
        qrDecodedValues: qrValues,
        inlineFile: inlineFileOverride,
      });

      const existingChecks =
        editingId === targetId
          ? resourceVerifications
          : safeParse<Record<string, ResourceExistenceStatus | null>>(target?.resourceVerificationsJson, {});
      const initialDeduction = computeCredibilityDeduction({
        entities: analysis.extractedEntities,
        verifications: existingChecks,
        indicatorCount:
          editingId === targetId ? indicatorIds.length : target?.indicatorIds?.length ?? p.indicatorLabels.length,
        category: p.category as DossierCategoryId,
        aiConformityIndex: analysis.conformityIndex,
        aiRiskIndex: analysis.riskIndex,
      });

      await updateDossierRecord(
        targetId,
        {
          analysisJson: JSON.stringify(analysis),
          conformityIndex: analysis.conformityIndex,
          riskIndex: analysis.riskIndex,
          officialConclusion: analysis.officialConclusion,
          credibilityAssessmentJson: JSON.stringify(initialDeduction),
        },
        currentUser,
        'ANALYSE_MULTICANALE_DOSSIER'
      );

      if (editingId === targetId) {
        setValConclusion(analysis.officialConclusion);
        setValDecision(analysis.proposedFinalDecision || '');
        setValRecommendations((analysis.recommendations || []).join('\n'));
      }

      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Analyse multicanale terminée : ${analysis.officialConclusion} (Conformité ${analysis.conformityIndex}/100 · Risque ${analysis.riskIndex}/100).`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur lors de l’analyse.' });
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleSaveAndAnalyze = async () => {
    const id = await handleSaveDossier();
    if (!id) return;
    const payload = buildDossierPayload();
    await executeAnalysisOnDossier(id, payload, artifacts, inlinePreviewFile);
  };

  const handleQuickDirectUploadAndAnalyze = async (filesToProcess?: File[]) => {
    const selected = filesToProcess && filesToProcess.length > 0 ? filesToProcess : quickFiles;
    if (quickInputMode === 'file' && selected.length === 0) {
      setFeedback({ type: 'err', text: 'Veuillez sélectionner ou déposer au moins un fichier à analyser.' });
      return;
    }
    if (quickInputMode === 'text' && quickRawText.trim().length < 10) {
      setFeedback({ type: 'err', text: 'Veuillez saisir ou coller un texte d’au moins 10 caractères à analyser.' });
      return;
    }
    const rawUrlCandidate = quickUrl.trim();
    if (quickInputMode === 'url' && !rawUrlCandidate) {
      setFeedback({ type: 'err', text: 'Veuillez saisir un lien (URL) à vérifier et analyser.' });
      return;
    }

    setQuickRunning(true);
    setFeedback(null);
    try {
      const parsedArtifacts: MultichannelArtifact[] = [];
      let firstInline: { mimeType: string; base64Data: string } | undefined;

      if (quickInputMode === 'file') {
        for (const file of selected) {
          const artifactId = makeId('art');
          const parsed = await parseUploadedDocumentFile(file, true);
          const uploaded = await uploadDocumentFile(file, artifactId, currentUser.uid);
          if (!firstInline && parsed.inlineFile) {
            firstInline = parsed.inlineFile;
          }
          parsedArtifacts.push({
            id: artifactId,
            contentType: ['JPG', 'JPEG', 'PNG'].includes(parsed.fileFormat) ? 'image_visuel' : 'document_fichier',
            label: parsed.fileName,
            fileName: parsed.fileName,
            fileFormat: parsed.fileFormat,
            fileSize: parsed.fileSize,
            storagePath: uploaded?.storagePath,
            downloadUrl: uploaded?.downloadUrl,
            qrDecodedValues: parsed.qrDecodedValues.length ? parsed.qrDecodedValues : undefined,
            extractedText: parsed.extractedText.slice(0, 12000),
            pages: parsed.pages.slice(0, 25),
          });
        }
      }

      const normalizedQuickUrl =
        quickInputMode === 'url'
          ? /^https?:\/\//i.test(rawUrlCandidate)
            ? rawUrlCandidate
            : `https://${rawUrlCandidate}`
          : '';

      const combinedText =
        quickInputMode === 'file'
          ? parsedArtifacts
              .map((a) => (a.pages?.length ? a.pages.map((p) => p.text).join('\n') : a.extractedText || ''))
              .join('\n\n')
          : quickInputMode === 'text'
          ? quickRawText.trim()
          : `Lien soumis pour vérification : ${normalizedQuickUrl}`;

      const qrList = Array.from(new Set(parsedArtifacts.flatMap((a) => a.qrDecodedValues || [])));
      const entities = extractDeterministicEntities(`${combinedText}\n${normalizedQuickUrl}\n${qrList.join('\n')}`);

      const effectiveIndicatorIds =
        quickIndicatorIds.length > 0
          ? quickIndicatorIds
          : quickCategoryIndicators.slice(0, 4).map((ind) => ind.id);
      const effectiveIndicatorLabels = effectiveIndicatorIds
        .map((id) => quickCategoryIndicators.find((i) => i.id === id)?.label)
        .filter((x): x is string => Boolean(x));

      const quickTitlePreview =
        quickInputMode === 'file'
          ? selected[0]?.name || ''
          : quickInputMode === 'text'
          ? ''
          : normalizedQuickUrl;

      const quickRelevance = validateAnalysisRelevance({
        title: quickTitlePreview,
        categoryLabel: DOSSIER_CATEGORY_MAP[quickCategory]?.label,
        indicatorLabels: quickIndicatorIds.length > 0 ? effectiveIndicatorLabels : [],
        rawText: combinedText,
        url: normalizedQuickUrl,
        destinationCountry: quickDestinationCountry,
        originCountry: quickOriginCountry,
        hasBinaryAttachment: Boolean(firstInline),
      });

      if (!quickRelevance.valid) {
        setFeedback({
          type: 'err',
          text:
            quickRelevance.reason ||
            'Contenu rejeté automatiquement : le fichier, lien ou texte soumis n’a aucun rapport avec la vigilance migratoire et les indicateurs sélectionnés.',
        });
        setQuickRunning(false);
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const nowDate = new Date();
      const sourceLabel =
        quickInputMode === 'file'
          ? `${selected[0]?.name || 'Document importé'}${selected.length > 1 ? ` (+${selected.length - 1})` : ''}`
          : quickInputMode === 'text'
          ? `Texte saisi (${quickRawText.trim().slice(0, 48)}${quickRawText.trim().length > 48 ? '...' : ''})`
          : `Lien (${normalizedQuickUrl.replace(/^https?:\/\//i, '').slice(0, 60)})`;

      const inferredDest =
        quickDestinationCountry.trim() ||
        entities.countries.find((c) => c.toLowerCase() !== quickOriginCountry.toLowerCase()) ||
        'Non précisé';
      const inferredOrg = entities.organizations[0] || undefined;

      const contentTypesDetected: MultichannelContentType[] = Array.from(
        new Set([
          ...parsedArtifacts.map((a) => a.contentType),
          ...(quickInputMode === 'text' ? (['texte_redactionnel'] as MultichannelContentType[]) : []),
          ...(quickInputMode === 'url' || entities.websites.length
            ? (['site_internet'] as MultichannelContentType[])
            : []),
          ...(entities.emails.length ? (['email_communication'] as MultichannelContentType[]) : []),
          ...(entities.phones.length ? (['telephone_professionnel'] as MultichannelContentType[]) : []),
          ...(qrList.length ? (['lien_qrcode_reference'] as MultichannelContentType[]) : []),
        ])
      );

      const newDossierPayload = {
        title: `Analyse directe — ${sourceLabel}`.slice(0, 220),
        category: quickCategory,
        indicatorIds: effectiveIndicatorIds,
        indicatorLabels: effectiveIndicatorLabels,
        contentTypes: contentTypesDetected.length > 0 ? contentTypesDetected : (['texte_redactionnel'] as MultichannelContentType[]),
        originCountry: quickOriginCountry.trim() || 'Afrique subsaharienne',
        destinationCountry: inferredDest,
        ageGroup: 'Non précisé',
        dossierDate: todayIso,
        year: nowDate.getFullYear(),
        month: nowDate.getMonth() + 1,
        organizationName: inferredOrg,
        assignedAgentId: currentUser.uid,
        assignedAgentName: currentUser.displayName,
        rawTextContent: combinedText.slice(0, 28000) || undefined,
        primaryUrl: normalizedQuickUrl || entities.websites[0] || qrList.find((v) => v.startsWith('http')) || undefined,
        primaryEmail: entities.emails[0] || undefined,
        primaryPhone: entities.phones[0] || undefined,
        socialProfiles: entities.socialNetworks.join(', ') || undefined,
        artifactsJson: parsedArtifacts.length > 0 ? JSON.stringify(parsedArtifacts) : undefined,
      };

      const created = await createDossierRecord(newDossierPayload, currentUser);
      setLastQuickDossierId(created.id);
      setEditingId(created.id);
      onSelectDossierId(created.id);
      setQuickFiles([]);
      setQuickRawText('');
      setQuickUrl('');

      await executeAnalysisOnDossier(created.id, newDossierPayload, parsedArtifacts, firstInline);

      // Hydrate form state with newly created & analyzed dossier
      setTitle(newDossierPayload.title);
      setCategory(newDossierPayload.category);
      setIndicatorIds(newDossierPayload.indicatorIds);
      setContentTypes(newDossierPayload.contentTypes);
      setOriginCountry(newDossierPayload.originCountry);
      setDestinationCountry(newDossierPayload.destinationCountry);
      setOrganizationName(newDossierPayload.organizationName || '');
      setRawTextContent(newDossierPayload.rawTextContent || '');
      setPrimaryUrl(newDossierPayload.primaryUrl || '');
      setPrimaryEmail(newDossierPayload.primaryEmail || '');
      setPrimaryPhone(newDossierPayload.primaryPhone || '');
      setSocialProfiles(newDossierPayload.socialProfiles || '');
      setArtifacts(parsedArtifacts);
      setResourceVerifications({});
      setEditorOpen(true);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’analyse directe.',
      });
    } finally {
      setQuickRunning(false);
    }
  };

  const handleValidateAndArchive = async () => {
    if (!activeDossier) return;
    setValidating(true);
    setFeedback(null);
    try {
      const res = await validateAndArchiveDossier(
        activeDossier,
        {
          officialConclusion: valConclusion,
          proposedDecision: valDecision.trim() || 'Décision confirmée par l’analyste validateur.',
          recommendations: valRecommendations.trim() || 'Maintenir la vigilance documentaire.',
          agentNotes: valNotes.trim(),
        },
        currentUser
      );
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Dossier ${activeDossier.dossierNumber} passé en VERT : ANALYSE ET VALIDÉ et archivé automatiquement (${res.archiveId}).`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Échec de la validation.' });
    } finally {
      setValidating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDossierRecord(deleteTarget, currentUser);
      if (editingId === deleteTarget.id) {
        setEditorOpen(false);
        setEditingId(null);
        onSelectDossierId(null);
      }
      setDeleteTarget(null);
      await onRefresh();
      setFeedback({ type: 'ok', text: `Dossier ${deleteTarget.dossierNumber} supprimé.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Suppression impossible.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleImportLegacy = (kind: 'report' | 'case' | 'doc', item: MigrationReport | VerificationCase | DocumentRecord) => {
    resetFormNew();
    if (kind === 'report') {
      const r = item as MigrationReport;
      setTitle(`Reprise signalement ${r.referenceNumber} — ${r.riskType}`);
      setCategory('migration_irreguliere_tentative');
      setOriginCountry(r.country || 'Côte d’Ivoire');
      setRegion(r.region || '');
      setLocality(r.locality || '');
      setOrganizationName(r.organizationName || r.entityImplicated || '');
      setPrimaryUrl(r.url || '');
      setRawTextContent(r.description);
    } else if (kind === 'case') {
      const c = item as VerificationCase;
      setTitle(`Reprise dossier ${c.caseNumber} — ${c.organizationName}`);
      setCategory('exploitation_moderne_tentative');
      setOriginCountry(c.originCountry || 'Côte d’Ivoire');
      setDestinationCountry(c.destinationCountry || '');
      setOrganizationName(c.organizationName || '');
      setPrimaryUrl(c.website || '');
      setSocialProfiles(c.socialLinks || '');
      setRawTextContent(c.promiseSummary);
    } else {
      const docItem = item as DocumentRecord;
      setTitle(`Reprise document — ${docItem.title}`);
      setRawTextContent(docItem.extractedText || `Fichier d’origine : ${docItem.fileName}`);
      if (docItem.downloadUrl) {
        setArtifacts([
          {
            id: makeId('art'),
            contentType: 'document_fichier',
            label: docItem.fileName,
            fileName: docItem.fileName,
            fileFormat: docItem.fileFormat,
            downloadUrl: docItem.downloadUrl,
            extractedText: docItem.extractedText,
          },
        ]);
      }
    }
    setLegacyDrawerOpen(false);
    setFeedback({ type: 'ok', text: 'Données historiques pré-remplies dans le nouveau dossier (aucune donnée d’origine n’a été supprimée).' });
  };

  const filteredDossiers = useMemo(() => {
    const q = `${globalSearch} ${localSearch}`.trim().toLowerCase();
    return dossiers.filter((d) => {
      if (categoryFilter && d.category !== categoryFilter) return false;
      if (statusFilter && d.statut !== statusFilter) return false;
      if (yearFilter && String(d.year) !== yearFilter) return false;
      if (countryFilter && d.originCountry !== countryFilter && d.destinationCountry !== countryFilter) return false;
      if (q) {
        const hay = `${d.dossierNumber} ${d.title} ${d.organizationName || ''} ${d.originCountry} ${d.destinationCountry} ${d.officialConclusion || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dossiers, globalSearch, localSearch, categoryFilter, statusFilter, yearFilter, countryFilter]);

  const years = useMemo(
    () => Array.from(new Set(dossiers.map((d) => d.year).filter(Boolean))).sort((a, b) => b - a),
    [dossiers]
  );
  const countries = useMemo(
    () => Array.from(new Set([...dossiers.map((d) => d.originCountry), ...dossiers.map((d) => d.destinationCountry)].filter(Boolean))).sort(),
    [dossiers]
  );

  const countInProgress = dossiers.filter((d) => d.statut === 'analyse_en_cours').length;
  const countValidated = dossiers.filter((d) => d.statut === 'analyse_valide').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-sky-700" />
            <span>Centre d’analyse</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Importez n’importe quel fichier pour extraction immédiate des données et analyse par indicateurs (14 catégories), vérification croisée Gemini + ChatGPT + OSINT et production de rapports Word/PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLegacyDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <History className="w-3.5 h-3.5" />
            <span>Importer données historiques ({legacyReports.length + legacyCases.length + legacyDocuments.length})</span>
            {legacyDrawerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={resetFormNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau dossier manuel</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] font-semibold hover:underline">
            Fermer
          </button>
        </div>
      )}

      {/* TOP OF WORKSPACE: 3-OPTION DIRECT INTAKE (FILES, TEXT, URL) & IMMEDIATE INDICATOR-BASED ANALYSIS */}
      <section className="bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900/70 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-sky-700 dark:text-sky-400 font-semibold">
              Entrée directe · 3 options d’analyse & Cases Existe / Inexistante
            </p>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
              Analyser une offre, un document ou une publication (Fichiers · Texte · Lien)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Choisissez un fichier, un texte ou un lien URL : le système extrait e-mails, téléphones, sites, réseaux et entités, coche leur existence réelle puis déduit la crédibilité (offre fiable, tentative d’exploitation ou migration irrégulière).
            </p>
          </div>

          {lastQuickDossier && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => exportIndividualDossierWord(lastQuickDossier)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Rapport Word ({lastQuickDossier.dossierNumber})</span>
              </button>
              <button
                type="button"
                onClick={() => exportIndividualDossierPdf(lastQuickDossier)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Rapport PDF</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
          <div className="lg:col-span-5 space-y-2.5">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Catégorie analytique de référence
              </label>
              <select
                value={quickCategory}
                onChange={(e) => {
                  setQuickCategory(e.target.value as DossierCategoryId);
                  setQuickIndicatorIds([]);
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {DOSSIER_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Pays d’origine</label>
                <input
                  type="text"
                  value={quickOriginCountry}
                  onChange={(e) => setQuickOriginCountry(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pays cible (ou auto)
                </label>
                <input
                  type="text"
                  value={quickDestinationCountry}
                  onChange={(e) => setQuickDestinationCountry(e.target.value)}
                  placeholder="Détection auto si vide"
                  className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setQuickShowIndicators((v) => !v)}
                className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-400 font-medium hover:underline"
              >
                <span>
                  Indicateurs sélectionnés ({quickIndicatorIds.length || `auto : ${Math.min(4, quickCategoryIndicators.length)}`})
                </span>
                {quickShowIndicators ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {quickShowIndicators && (
                <div className="mt-2 max-h-44 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 space-y-1.5 bg-slate-50 dark:bg-slate-950">
                  {quickCategoryIndicators.map((ind) => (
                    <label key={ind.id} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={quickIndicatorIds.includes(ind.id)}
                        onChange={() =>
                          setQuickIndicatorIds((prev) =>
                            prev.includes(ind.id) ? prev.filter((x) => x !== ind.id) : [...prev, ind.id]
                          )
                        }
                        className="mt-0.5"
                      />
                      <span className="leading-snug">
                        <strong className="font-mono text-[10px] text-slate-500">{ind.code}</strong> · {ind.label}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {/* 3 intake option tabs */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setQuickInputMode('file')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border ${
                  quickInputMode === 'file'
                    ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>1. Uploader des fichiers</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickInputMode('text')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border ${
                  quickInputMode === 'text'
                    ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>2. Saisir un texte</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickInputMode('url')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border ${
                  quickInputMode === 'url'
                    ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>3. Saisir un lien (URL)</span>
              </button>
            </div>

            {quickInputMode === 'file' && (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = Array.from(e.dataTransfer.files || []);
                  if (dropped.length > 0) setQuickFiles(dropped);
                }}
                className="flex flex-col items-center justify-center border-2 border-dashed border-sky-300 dark:border-sky-800 bg-sky-50/40 dark:bg-sky-950/20 rounded-xl p-5 cursor-pointer hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors text-center"
              >
                <Upload className="w-6 h-6 text-sky-700 dark:text-sky-400 mb-2" />
                <span className="font-semibold text-slate-900 dark:text-white">
                  {quickFiles.length > 0
                    ? `${quickFiles.length} fichier(s) prêt(s) : ${quickFiles.map((f) => f.name).join(', ')}`
                    : 'Cliquer ou déposer ici un ou plusieurs fichiers à analyser'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Formats supportés : PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, EML, CSV, JPG, JPEG, PNG
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.eml,.csv,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    const chosen = Array.from(e.target.files || []);
                    if (chosen.length > 0) setQuickFiles(chosen);
                  }}
                  className="hidden"
                />
              </label>
            )}

            {quickInputMode === 'text' && (
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Texte de l’offre, message WhatsApp, e-mail, contrat ou témoignage à analyser
                </label>
                <textarea
                  rows={5}
                  value={quickRawText}
                  onChange={(e) => setQuickRawText(e.target.value)}
                  placeholder="Collez ici l’annonce de recrutement, le message reçu, l’offre de bourse ou le récit complet..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
            )}

            {quickInputMode === 'url' && (
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Lien web (URL) de l’offre, de la page, de l’agence ou de la publication à vérifier
                </label>
                <input
                  type="url"
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="https://exemple-agence.org/offre-emploi..."
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Le lien est analysé (domaine, HTTPS, contenu, entités extraites et vérification croisée) puis classé automatiquement.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                Extraction automatique + cases à cocher Existe / Inexistante + déduction de crédibilité
              </span>
              <button
                type="button"
                disabled={
                  quickRunning ||
                  (quickInputMode === 'file' && quickFiles.length === 0) ||
                  (quickInputMode === 'text' && quickRawText.trim().length < 10) ||
                  (quickInputMode === 'url' && !quickUrl.trim())
                }
                onClick={() => void handleQuickDirectUploadAndAnalyze()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {quickRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>
                  {quickRunning ? 'Extraction et analyse en cours...' : 'Extraire & Analyser par indicateurs'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Preserved Historical Bridge */}
      {legacyDrawerOpen && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-slate-900 dark:text-white">
              Données historiques conservées (lecture seule — importation non destructive vers le nouveau format)
            </p>
            <button type="button" onClick={() => setLegacyDrawerOpen(false)} className="text-slate-500 hover:text-slate-900">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-h-60 overflow-y-auto">
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Signalements ({legacyReports.length})</p>
              {legacyReports.slice(0, 8).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <span className="truncate">{r.referenceNumber} · {r.riskType}</span>
                  <button
                    type="button"
                    onClick={() => handleImportLegacy('report', r)}
                    className="text-sky-700 hover:underline shrink-0 font-medium"
                  >
                    Importer
                  </button>
                </div>
              ))}
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Anciens dossiers FC ({legacyCases.length})</p>
              {legacyCases.slice(0, 8).map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <span className="truncate">{c.caseNumber} · {c.organizationName}</span>
                  <button
                    type="button"
                    onClick={() => handleImportLegacy('case', c)}
                    className="text-sky-700 hover:underline shrink-0 font-medium"
                  >
                    Importer
                  </button>
                </div>
              ))}
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Anciens documents ({legacyDocuments.length})</p>
              {legacyDocuments.slice(0, 8).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <span className="truncate">{d.title}</span>
                  <button
                    type="button"
                    onClick={() => handleImportLegacy('doc', d)}
                    className="text-sky-700 hover:underline shrink-0 font-medium"
                  >
                    Importer
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Status Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-slate-500">Total dossiers enregistrés</p>
            <p className="text-2xl font-mono font-semibold tabular-nums mt-1">{dossiers.length}</p>
          </div>
          <FolderKanban className="w-5 h-5 text-slate-400" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="font-semibold text-red-700 dark:text-red-400">ROUGE : ANALYSE EN COURS</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-red-700 dark:text-red-400 mt-1">{countInProgress}</p>
          </div>
          <span className="w-3 h-3 rounded-full bg-red-600" aria-hidden="true" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="font-semibold text-emerald-700 dark:text-emerald-400">VERT : ANALYSE ET VALIDÉ</p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{countValidated}</p>
          </div>
          <span className="w-3 h-3 rounded-full bg-emerald-600" aria-hidden="true" />
        </div>
      </div>

      {/* Dossier Creation & Detail Workspace */}
      {editorOpen && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {activeDossier ? `${activeDossier.dossierNumber} — ${activeDossier.title}` : 'Nouveau dossier d’analyse multicanale'}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-mono text-[11px] font-semibold ${
                    activeDossier?.statut === 'analyse_valide'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-red-600 text-white'
                  }`}
                >
                  {activeDossier?.statut === 'analyse_valide' ? 'VERT : ANALYSE ET VALIDÉ' : 'ROUGE : ANALYSE EN COURS'}
                </span>
              </div>
              <p className="text-slate-500">
                Renseignez les sources, classez la catégorie et les indicateurs, puis exécutez l’analyse croisée Gemini + ChatGPT + OSINT.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeDossier && (
                <>
                  <button
                    type="button"
                    onClick={() => exportIndividualDossierWord(activeDossier)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Word (.docx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportIndividualDossierPdf(activeDossier)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>PDF (.pdf)</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  onSelectDossierId(null);
                }}
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Fermer l’éditeur
              </button>
            </div>
          </div>

          {/* Step 1: Classification & Geographic / Temporal Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Titre / Objet du dossier *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex : Offre de contrat BTP Canada — Société X / Email suspect"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Catégorie analytique principale *</label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as DossierCategoryId);
                  setIndicatorIds([]);
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
              >
                {DOSSIER_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium mb-1">Pays d’origine</label>
              <input
                type="text"
                value={originCountry}
                onChange={(e) => setOriginCountry(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Pays de destination</label>
              <input
                type="text"
                value={destinationCountry}
                onChange={(e) => setDestinationCountry(e.target.value)}
                placeholder="Ex : Canada, France, Golfe..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Date du dossier</label>
              <input
                type="date"
                value={dossierDate}
                onChange={(e) => setDossierDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Région / Ville (localité)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Région"
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Ville"
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1">Tranche d’âge concernée</label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {AGE_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium mb-1">Agent assigné</label>
              <select
                value={assignedAgentId}
                onChange={(e) => setAssignedAgentId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {agents.length === 0 ? (
                  <option value={currentUser.uid}>{currentUser.displayName}</option>
                ) : (
                  agents.map((a) => (
                    <option key={a.uid} value={a.uid}>
                      {a.displayName} ({a.role})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block font-medium mb-1">Organisation / Recruteur / Agence</label>
              <input
                type="text"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Nom de l’entité mentionnée"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Personne / Interlocuteur cité (usage interne)</label>
              <input
                type="text"
                value={personInvolvedName}
                onChange={(e) => setPersonInvolvedName(e.target.value)}
                placeholder="Nom du signataire ou personne concernée"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          {/* Step 2: Indicators Selection */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  Indicateurs associés ({DOSSIER_CATEGORY_MAP[category].label})
                </p>
                <p className="text-[11px] text-slate-500">
                  Sélectionnez un ou plusieurs indicateurs. Ils sont comptabilisés séparément du nombre unique de dossiers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewIndicator((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un indicateur personnalisé</span>
              </button>
            </div>

            {showNewIndicator && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                <input
                  type="text"
                  value={newIndGroup}
                  onChange={(e) => setNewIndGroup(e.target.value)}
                  placeholder="Groupe d’indicateur"
                  className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={newIndLabel}
                  onChange={(e) => setNewIndLabel(e.target.value)}
                  placeholder="Libellé de l’indicateur *"
                  className="md:col-span-2 px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                />
                <div className="flex gap-2">
                  <select
                    value={newIndSeverity}
                    onChange={(e) => setNewIndSeverity(e.target.value as 'faible' | 'moyen' | 'eleve' | 'critique')}
                    className="px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 flex-1"
                  >
                    <option value="faible">Faible</option>
                    <option value="moyen">Moyen</option>
                    <option value="eleve">Élevé</option>
                    <option value="critique">Critique</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateCustomIndicator}
                    className="px-3 py-1.5 bg-sky-700 text-white rounded font-medium"
                  >
                    Créer
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {allIndicatorsForCategory.map((ind) => {
                const checked = indicatorIds.includes(ind.id);
                return (
                  <label
                    key={ind.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-400 dark:border-sky-800'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleIndicator(ind.id)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-500">{ind.code}</span>
                        <span className="font-medium text-slate-900 dark:text-white">{ind.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{ind.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Step 3: 14 Multichannel Content Categories */}
          <div className="space-y-3">
            <p className="font-semibold text-slate-900 dark:text-white">
              Types de contenus et sources à analyser (14 catégories multicanales)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
              {MULTICHANNEL_TYPES.map((mt) => {
                const selected = contentTypes.includes(mt.id);
                return (
                  <button
                    key={mt.id}
                    type="button"
                    onClick={() => toggleContentType(mt.id)}
                    title={`${mt.label}\n${mt.criteria.join(' · ')}`}
                    className={`px-2.5 py-2 rounded-lg border text-left text-[11px] transition-colors ${
                      selected
                        ? 'bg-slate-900 dark:bg-sky-700 text-white border-slate-900 dark:border-sky-700 font-medium'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {mt.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Active criteria preview */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Critères de vérification activés :</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {contentTypes.flatMap((ct) => {
                  const def = MULTICHANNEL_TYPES.find((m) => m.id === ct);
                  return (def?.criteria || []).slice(0, 2).map((crit, i) => (
                    <span key={`${ct}-${i}`}>• [{def?.shortLabel}] {crit}</span>
                  ));
                })}
              </div>
            </div>
          </div>

          {/* Step 4: Digital Channels & File Import (Multi-page OCR + QR + Headers) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Site web / URL(s) (site, annonce, vidéo, lien)</label>
              <input
                type="text"
                value={primaryUrl}
                onChange={(e) => setPrimaryUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Adresse e-mail déclarée</label>
              <input
                type="email"
                value={primaryEmail}
                onChange={(e) => setPrimaryEmail(e.target.value)}
                placeholder="contact@exemple.org"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Téléphone / WhatsApp professionnel ou institutionnel</label>
              <input
                type="text"
                value={primaryPhone}
                onChange={(e) => setPrimaryPhone(e.target.value)}
                placeholder="+225 ..., +1 ..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">Profils / Comptes réseaux sociaux</label>
              <input
                type="text"
                value={socialProfiles}
                onChange={(e) => setSocialProfiles(e.target.value)}
                placeholder="LinkedIn, Facebook, TikTok, Instagram, Telegram..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Texte copié-collé, annonce, message ou contenu rédactionnel</label>
              <textarea
                rows={4}
                value={rawTextContent}
                onChange={(e) => setRawTextContent(e.target.value)}
                placeholder="Collez le texte de l’offre, de la lettre, de l’email ou de la publication à examiner..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-medium mb-1">En-têtes techniques d’email (facultatif — Return-Path, Received, Authentication-Results)</label>
              <textarea
                rows={2}
                value={emailHeadersRaw}
                onChange={(e) => setEmailHeadersRaw(e.target.value)}
                placeholder="Collez les en-têtes SMTP bruts pour vérifier SPF / DKIM / DMARC et la cohérence Return-Path..."
                className="w-full px-3 py-2 font-mono text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          {/* Multi-file Upload + Multi-page Pagination Viewer */}
          <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  Importation documentaire multi-formats & OCR multi-pages
                </p>
                <p className="text-[11px] text-slate-500">
                  Formats supportés : PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, EML, JPG, JPEG, PNG. Décodage automatique des QR codes sur images.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                {uploadingFiles ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{uploadingFiles ? 'Extraction & OCR...' : 'Importer des fichiers'}</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.eml,.csv,.jpg,.jpeg,.png"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {artifacts.length > 0 && (
              <div className="space-y-3 pt-2">
                {artifacts.map((art) => {
                  const pages = art.pages || [];
                  const curIdx = activeArtifactPageIdx[art.id] || 0;
                  const activePage = pages[curIdx];
                  return (
                    <div
                      key={art.id}
                      className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-sky-700 shrink-0" />
                          <span className="font-medium truncate">{art.label}</span>
                          {art.fileFormat && (
                            <span className="font-mono text-[10px] text-slate-500">[{art.fileFormat}]</span>
                          )}
                          {art.downloadUrl && (
                            <a
                              href={art.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sky-700 hover:underline text-[11px]"
                            >
                              <span>Original</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setArtifacts((prev) => prev.filter((x) => x.id !== art.id))}
                          className="text-red-600 hover:text-red-800 p-1"
                          title="Retirer cette pièce"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {art.qrDecodedValues && art.qrDecodedValues.length > 0 && (
                        <div className="flex items-center gap-2 text-[11px] text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1.5 rounded">
                          <QrCode className="w-3.5 h-3.5 shrink-0" />
                          <span>QR Code(s) décodé(s) : {art.qrDecodedValues.join(' | ')}</span>
                        </div>
                      )}

                      {pages.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {pages.map((pg, idx) => (
                              <button
                                key={pg.pageNumber}
                                type="button"
                                onClick={() => setActiveArtifactPageIdx((m) => ({ ...m, [art.id]: idx }))}
                                className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                                  curIdx === idx
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                Page {pg.pageNumber}
                              </button>
                            ))}
                          </div>
                          {activePage && (
                            <pre className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] whitespace-pre-wrap max-h-40 overflow-y-auto font-sans">
                              {activePage.text}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Primary Save & Analyze Action Buttons */}
          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSaveDossier}
              disabled={saving}
              className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer le brouillon'}
            </button>
            <button
              type="button"
              onClick={handleSaveAndAnalyze}
              disabled={saving || Boolean(analyzingId)}
              className="inline-flex items-center gap-2 px-5 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              {analyzingId ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>
                {analyzingId
                  ? 'Analyse multicanale & OSINT en cours...'
                  : activeAnalysis
                  ? 'Enregistrer et relancer l’analyse'
                  : 'Enregistrer et lancer l’analyse'}
              </span>
            </button>
          </div>

          {/* Full Multichannel Output Panel */}
          {activeAnalysis && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-6">
              <MultichannelAnalysisPanel
                analysis={activeAnalysis}
                verifications={resourceVerifications}
                deduction={liveDeduction}
                onToggleVerification={(key, status) => {
                  const nextMap: Record<string, ResourceExistenceStatus | null> = {
                    ...resourceVerifications,
                  };
                  if (status === null) {
                    delete nextMap[key];
                  } else {
                    nextMap[key] = status;
                  }
                  setResourceVerifications(nextMap);
                  if (activeDossier && activeAnalysis?.extractedEntities) {
                    const nextDeduction = computeCredibilityDeduction({
                      entities: activeAnalysis.extractedEntities,
                      verifications: nextMap,
                      indicatorCount: indicatorIds.length,
                      category,
                      aiConformityIndex: activeAnalysis.conformityIndex,
                      aiRiskIndex: activeAnalysis.riskIndex,
                    });
                    void updateDossierRecord(
                      activeDossier.id,
                      {
                        resourceVerificationsJson: JSON.stringify(nextMap),
                        credibilityAssessmentJson: JSON.stringify(nextDeduction),
                      },
                      currentUser,
                      'VERIFICATION_RESSOURCES_EXISTENCE'
                    ).then(() => onRefresh());
                  }
                }}
              />

              {/* Human Validation & Automatic Archival */}
              <div className="p-5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>Validation humaine & Archivage automatique</span>
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      La validation fait passer le dossier de ROUGE à VERT : ANALYSE ET VALIDÉ, alimente le Tableau de bord Power BI et archive le dossier dans Archives.
                    </p>
                  </div>
                  {activeDossier?.archiveId && (
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                      Archive : {activeDossier.archiveId}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium mb-1">Conclusion officielle retenue (7 libellés)</label>
                    <select
                      value={valConclusion}
                      onChange={(e) => setValConclusion(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg font-medium"
                    >
                      {OFFICIAL_CONCLUSIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium mb-1">Décision finale proposée</label>
                    <input
                      type="text"
                      value={valDecision}
                      onChange={(e) => setValDecision(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-medium mb-1">Recommandations retenues</label>
                    <textarea
                      rows={3}
                      value={valRecommendations}
                      onChange={(e) => setValRecommendations(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block font-medium mb-1">Observations et notes de l’analyste validateur</label>
                    <textarea
                      rows={3}
                      value={valNotes}
                      onChange={(e) => setValNotes(e.target.value)}
                      placeholder="Précisez les vérifications complémentaires ou sources consultées..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-slate-500">
                    {canApproveValidation(currentUser.role)
                      ? 'Habilitation Direction / Super Admin : validation directe activée.'
                      : 'Validation enregistrée sous votre identifiant agent avec traçabilité d’audit.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleValidateAndArchive}
                    disabled={validating}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold disabled:opacity-50"
                  >
                    <Archive className="w-4 h-4" />
                    <span>
                      {validating
                        ? 'Validation et archivage...'
                        : activeDossier?.statut === 'analyse_valide'
                        ? 'Mettre à jour la validation & ré-archiver'
                        : 'Valider (VERT) & Archiver automatiquement'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search & Filter Strip for Dossiers List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Rechercher n°, titre, entité..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as '' | DossierCategoryId)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes catégories (A, B, C, D)</option>
          {DOSSIER_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | DossierRecord['statut'])}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Tous statuts</option>
          <option value="analyse_en_cours">ROUGE : ANALYSE EN COURS</option>
          <option value="analyse_valide">VERT : ANALYSE ET VALIDÉ</option>
        </select>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Toutes années</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
        >
          <option value="">Tous pays</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Dossiers Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Dossier & Statut</th>
                <th className="py-3 px-4">Catégorie & Indicateurs</th>
                <th className="py-3 px-4">Origine → Dest. / Date</th>
                <th className="py-3 px-4">Indices & Conclusion</th>
                <th className="py-3 px-4 text-right">Actions (Analyser / Exporter / Effacer)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDossiers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Aucun dossier enregistré pour les critères sélectionnés. Cliquez sur « Nouveau dossier d’analyse » pour démarrer.
                  </td>
                </tr>
              ) : (
                filteredDossiers.map((d) => {
                  const cat = DOSSIER_CATEGORY_MAP[d.category];
                  const isAnalyzingThis = analyzingId === d.id;
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 align-top">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-[11px] text-slate-500">{d.dossierNumber}</span>
                          <button
                            type="button"
                            onClick={() => hydrateEditorFromDossier(d)}
                            className="font-semibold text-slate-900 dark:text-white text-left hover:text-sky-700"
                          >
                            {d.title}
                          </button>
                          <span
                            className={`inline-flex w-fit px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${
                              d.statut === 'analyse_valide'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-red-600 text-white'
                            }`}
                          >
                            {d.statut === 'analyse_valide' ? 'VERT : ANALYSE ET VALIDÉ' : 'ROUGE : ANALYSE EN COURS'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top max-w-xs">
                        <p className="font-medium text-slate-800 dark:text-slate-200">{cat?.shortLabel || d.category}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {(d.indicatorLabels || []).length} indicateur(s) · {d.organizationName || 'Entité N/C'}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="font-medium">
                          {d.originCountry} → {d.destinationCountry}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {d.dossierDate} · {d.ageGroup}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        {d.conformityIndex !== undefined ? (
                          <div>
                            <p className="font-mono text-[11px] tabular-nums">
                              Conf. {d.conformityIndex}/100 · Risque {d.riskIndex}/100
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                              {d.agentModifiedConclusion || d.officialConclusion || '—'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Non analysé</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => hydrateEditorFromDossier(d)}
                            className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                          >
                            Ouvrir
                          </button>
                          <button
                            type="button"
                            onClick={() => executeAnalysisOnDossier(d.id)}
                            disabled={isAnalyzingThis}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-700 text-white rounded hover:bg-sky-800 font-medium disabled:opacity-50"
                            title="Analyser / Relancer l’analyse automatique"
                          >
                            {isAnalyzingThis ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                            <span>{d.analysisJson ? 'Relancer' : 'Analyser'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportIndividualDossierWord(d)}
                            className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Télécharger Word (.docx)"
                          >
                            Word
                          </button>
                          <button
                            type="button"
                            onClick={() => exportIndividualDossierPdf(d)}
                            className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Télécharger PDF (.pdf)"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(d)}
                            className="px-2 py-1 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Effacer ce dossier"
                          >
                            Effacer
                          </button>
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

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Confirmer la suppression du dossier
            </h3>
            <p className="text-slate-600 dark:text-slate-300">
              Voulez-vous vraiment effacer le dossier <strong>{deleteTarget.dossierNumber}</strong> ({deleteTarget.title}) et ses pièces jointes ? Cette action est tracée dans le journal d’audit.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-3.5 py-1.5 bg-red-700 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {deleting ? 'Suppression...' : 'Confirmer et effacer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
