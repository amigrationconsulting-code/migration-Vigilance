import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Edit3,
  ExternalLink,
  FileDown,
  FileUp,
  Globe,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { auth } from '../../firebase';
import { getSavedAdminCodeToken } from '../../services/portalApi';
import {
  DEFAULT_TRAINING_EXERCISES,
  DEFAULT_TRAINING_MODULES,
  DEFAULT_TRAINING_RESOURCES,
  TRAINING_DAYS,
  TRAINING_EXERCISE_TYPES,
  TRAINING_RESOURCE_CATEGORIES,
} from '../../data/trainingCatalog';
import {
  TrainingCaseStudy,
  TrainingDefinitionItem,
  TrainingExerciseRecord,
  TrainingExerciseType,
  TrainingExtractedSource,
  TrainingModuleRecord,
  TrainingPracticalExample,
  TrainingResourceCategory,
  TrainingResourceRecord,
  TrainingSectionBlock,
  UserProfile,
} from '../../types/domain';
import {
  createTrainingResourceRecord,
  deleteTrainingExerciseRecord,
  deleteTrainingModuleRecord,
  deleteTrainingResourceRecord,
  makeId,
  saveTrainingExerciseRecord,
  saveTrainingModuleRecord,
  seedTrainingCatalogToFirestore,
  uploadTrainingFile,
} from '../../services/firestoreService';
import { parseUploadedDocumentFile } from '../../services/documentParserService';
import { exportGeneralTrainingGuidePdf } from '../../services/pdfService';
import { exportGeneralTrainingGuideWord } from '../../services/wordExportService';

interface TrainingTrainerAdminViewProps {
  currentUser: UserProfile | null;
  modules: TrainingModuleRecord[];
  resources: TrainingResourceRecord[];
  exercises: TrainingExerciseRecord[];
  initialSubTab?: 'extract' | 'modules' | 'resources' | 'exercises';
  onRefresh: () => Promise<void>;
  onRequestAgentLogin: () => void;
}

export const TrainingTrainerAdminView: React.FC<TrainingTrainerAdminViewProps> = ({
  currentUser,
  modules,
  resources,
  exercises,
  initialSubTab,
  onRefresh,
  onRequestAgentLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'extract' | 'modules' | 'resources' | 'exercises'>(
    initialSubTab || 'extract'
  );
  const [busy, setBusy] = useState(false);
  const [guideBusy, setGuideBusy] = useState<'pdf' | 'word' | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Web, Search & File Extraction State
  const [targetModuleId, setTargetModuleId] = useState<string>(modules[0]?.id || DEFAULT_TRAINING_MODULES[0].id);
  const [extSearchQuery, setExtSearchQuery] = useState<string>(
    'OIT OIM UNODC traite des personnes exploitation moderne migration régulière guide pratique prévention'
  );
  const [extUrlsText, setExtUrlsText] = useState<string>(
    'https://www.iom.int/fr\nhttps://www.ilo.org/fr\nhttps://www.unodc.org/'
  );
  const [extPastedContent, setExtPastedContent] = useState<string>('');
  const [extFiles, setExtFiles] = useState<File[]>([]);
  const [extLoading, setExtLoading] = useState(false);
  const [alsoPublishResources, setAlsoPublishResources] = useState(true);
  const [extPreview, setExtPreview] = useState<{
    builtModule: {
      title: string;
      introduction: string;
      objectives: string[];
      detailedContent: TrainingSectionBlock[];
      definitions: TrainingDefinitionItem[];
      practicalExamples: TrainingPracticalExample[];
      caseStudies: TrainingCaseStudy[];
      keyTakeaways: string[];
      resourceLabels: string[];
    };
    extractedSources: TrainingExtractedSource[];
    searchQueriesUsed: string[];
  } | null>(null);

  // Module Editor State
  const [editingMod, setEditingMod] = useState<TrainingModuleRecord | null>(null);
  const [modDay, setModDay] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [modNum, setModNum] = useState<number>(1);
  const [modTitle, setModTitle] = useState('');
  const [modIntro, setModIntro] = useState('');
  const [modObjectivesText, setModObjectivesText] = useState('');
  const [modTakeawaysText, setModTakeawaysText] = useState('');
  const [modPublished, setModPublished] = useState(true);

  // Resource Upload State
  const [resTitle, setResTitle] = useState('');
  const [resCategory, setResCategory] = useState<TrainingResourceCategory>('fiche_verif_offres');
  const [resDay, setResDay] = useState<number>(3);
  const [resSummary, setResSummary] = useState('');
  const [resBody, setResBody] = useState('');
  const [resFile, setResFile] = useState<File | null>(null);

  // Exercise Form State
  const [exTitle, setExTitle] = useState('');
  const [exType, setExType] = useState<TrainingExerciseType>('etudes_cas');
  const [exDay, setExDay] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [exMod, setExMod] = useState<number>(1);
  const [exScenario, setExScenario] = useState('');
  const [exQuestionsText, setExQuestionsText] = useState('');
  const [exCorrection, setExCorrection] = useState('');

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900 rounded-2xl p-8 space-y-4 text-center shadow-xs font-opensans">
        <ShieldCheck className="w-9 h-9 text-[#0369A1] dark:text-[#FACC15] mx-auto" />
        <h2 className="font-poppins text-2xl font-bold text-[#0C4A6E] dark:text-white">
          Espace Formateur et Administration
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          La consultation des journées, des guides et des exercices est libre pour tous les apprenants. La modification des modules et l’ajout de fichiers dans Firebase sont réservés aux formateurs et agents autorisés.
        </p>
        <button
          type="button"
          onClick={onRequestAgentLogin}
          className="px-5 py-2.5 text-xs font-poppins font-bold bg-[#0C4A6E] text-white rounded-xl hover:bg-[#075985]"
        >
          Se connecter en tant que formateur / agent autorisé
        </button>
      </div>
    );
  }

  const handleExportAdminGuide = async (format: 'pdf' | 'word') => {
    if (guideBusy) return;
    setGuideBusy(format);
    setMsg(null);
    try {
      if (format === 'pdf') {
        await exportGeneralTrainingGuidePdf(modules, resources);
      } else {
        await exportGeneralTrainingGuideWord(modules, resources);
      }
      setMsg({
        type: 'ok',
        text: `Guide général de la formation téléchargé en ${format === 'pdf' ? 'PDF' : 'Word (.docx)'}.`,
      });
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la génération du Guide général.',
      });
    } finally {
      setGuideBusy(null);
    }
  };

  const handleSeedFirestore = async () => {
    if (!auth.currentUser) {
      setMsg({
        type: 'err',
        text: 'L’écriture directe dans Firestore nécessite une session Google super-administrateur.',
      });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await seedTrainingCatalogToFirestore(
        DEFAULT_TRAINING_MODULES,
        DEFAULT_TRAINING_RESOURCES,
        DEFAULT_TRAINING_EXERCISES,
        currentUser
      );
      await onRefresh();
      setMsg({
        type: 'ok',
        text: `Programme complet (${DEFAULT_TRAINING_MODULES.length} modules, ${DEFAULT_TRAINING_RESOURCES.length} ressources et ${DEFAULT_TRAINING_EXERCISES.length} exercices) initialisé dans Firestore avec succès.`,
      });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Échec de l’initialisation Firestore.' });
    } finally {
      setBusy(false);
    }
  };

  const selectModuleForExtraction = (mod: TrainingModuleRecord) => {
    setTargetModuleId(mod.id);
    setExtSearchQuery(`${mod.title} OIT OIM UNODC prévention migration exploitation guide pratique`);
    setExtPreview(null);
    setActiveTab('extract');
  };

  const handleRunContentExtraction = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMod = modules.find((m) => m.id === targetModuleId) || modules[0];
    if (!targetMod) return;

    const sourceUrls = extUrlsText
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (!extSearchQuery.trim() && sourceUrls.length === 0 && !extPastedContent.trim() && extFiles.length === 0) {
      setMsg({
        type: 'err',
        text: 'Renseignez une requête de recherche, une URL en ligne, du texte ou un fichier à extraire.',
      });
      return;
    }

    setExtLoading(true);
    setMsg(null);
    setExtPreview(null);

    try {
      const token = (await auth.currentUser?.getIdToken().catch(() => null)) || getSavedAdminCodeToken();
      if (!token) {
        throw new Error('Session administrateur expirée. Veuillez vous reconnecter.');
      }

      const fileContents: Array<{ fileName: string; extractedText: string }> = [];
      let inlineFile: { mimeType: string; base64Data: string; fileName?: string } | undefined;

      for (const f of extFiles.slice(0, 6)) {
        const parsed = await parseUploadedDocumentFile(f, false);
        if (parsed.extractedText.trim()) {
          fileContents.push({
            fileName: parsed.fileName,
            extractedText: parsed.extractedText.slice(0, 10000),
          });
        }
        if (!inlineFile && parsed.inlineFile) {
          inlineFile = { ...parsed.inlineFile, fileName: parsed.fileName };
        }
      }

      const resp = await fetch('/api/training/extract-and-build', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          moduleNumber: targetMod.moduleNumber,
          dayNumber: targetMod.dayNumber,
          moduleTitle: targetMod.title,
          axisName: targetMod.axisName,
          existingIntroduction: targetMod.introduction,
          searchQuery: extSearchQuery.trim(),
          sourceUrls,
          pastedContent: extPastedContent.trim(),
          fileContents,
          inlineFile,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Échec de l’extraction en ligne.');
      }

      setExtPreview(data);
      setMsg({
        type: 'ok',
        text: `Extraction réussie : ${data.extractedSources?.length || 0} source(s) exploitée(s). Vérifiez l’aperçu puis cliquez sur « Enregistrer dans le module ».`,
      });
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’extraction et structuration.',
      });
    } finally {
      setExtLoading(false);
    }
  };

  const handleApplyExtractedModule = async () => {
    if (!extPreview) return;
    if (!auth.currentUser) {
      setMsg({
        type: 'err',
        text: 'L’aperçu généré est prêt. La publication directe dans Firestore nécessite une connexion Google super-administrateur.',
      });
      return;
    }
    const targetMod = modules.find((m) => m.id === targetModuleId) || modules[0];
    if (!targetMod) return;

    setBusy(true);
    setMsg(null);
    try {
      const bm = extPreview.builtModule;
      const isAlreadySeeded = modules.some((m) => m.id === targetMod.id && Boolean(m.createdAt));

      await saveTrainingModuleRecord(
        {
          id: targetMod.id,
          dayNumber: targetMod.dayNumber,
          moduleNumber: targetMod.moduleNumber,
          title: bm.title || targetMod.title,
          axisName: targetMod.axisName,
          estimatedMinutes: targetMod.estimatedMinutes,
          objectives: bm.objectives.length > 0 ? bm.objectives : targetMod.objectives,
          introduction: bm.introduction || targetMod.introduction,
          detailedContentJson: JSON.stringify(
            bm.detailedContent.length > 0 ? bm.detailedContent : JSON.parse(targetMod.detailedContentJson || '[]')
          ),
          definitionsJson: JSON.stringify(bm.definitions),
          practicalExamplesJson: JSON.stringify(bm.practicalExamples),
          caseStudiesJson: JSON.stringify(bm.caseStudies),
          illustrationKey: targetMod.illustrationKey,
          illustrationCaption: targetMod.illustrationCaption,
          keyTakeaways: bm.keyTakeaways.length > 0 ? bm.keyTakeaways : targetMod.keyTakeaways,
          resourceLabels: bm.resourceLabels.length > 0 ? bm.resourceLabels : targetMod.resourceLabels,
          extractedSourcesJson: JSON.stringify(extPreview.extractedSources),
          extractionUpdatedAt: new Date().toISOString().slice(0, 10),
          published: true,
        },
        !isAlreadySeeded,
        currentUser
      );

      if (alsoPublishResources && extPreview.extractedSources.length > 0) {
        const onlineSourcesSummary = extPreview.extractedSources
          .map((s) => `- ${s.title}${s.uri ? ` (${s.uri})` : ''}${s.excerpt ? ` : ${s.excerpt}` : ''}`)
          .join('\n');

        await createTrainingResourceRecord(
          {
            title: `Ressources extraites — Module ${targetMod.moduleNumber} : ${bm.title || targetMod.title}`,
            category: 'manuel_formation',
            dayNumber: targetMod.dayNumber,
            fileFormat: 'FICHE_INTERACTIVE',
            summary: `Synthèse issue de ${extPreview.extractedSources.length} source(s) en ligne, recherches Web et fichiers importés pour le Module ${targetMod.moduleNumber}.`,
            contentBody: `${bm.introduction}\n\nPOINTS ESSENTIELS :\n${bm.keyTakeaways.map((k) => `• ${k}`).join('\n')}\n\nSOURCES VÉRIFIÉES :\n${onlineSourcesSummary}`,
            downloadUrl: extPreview.extractedSources.find((s) => s.uri)?.uri,
            published: true,
          },
          currentUser
        );
      }

      await onRefresh();
      setExtPreview(null);
      setExtFiles([]);
      setMsg({
        type: 'ok',
        text: `Module ${targetMod.moduleNumber} mis à jour et publié avec les ressources extraites.`,
      });
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement du module extrait.',
      });
    } finally {
      setBusy(false);
    }
  };

  const openModuleForEdit = (m: TrainingModuleRecord) => {
    setEditingMod(m);
    setModDay(m.dayNumber);
    setModNum(m.moduleNumber);
    setModTitle(m.title);
    setModIntro(m.introduction);
    setModObjectivesText(m.objectives.join('\n'));
    setModTakeawaysText(m.keyTakeaways.join('\n'));
    setModPublished(m.published);
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim() || !modIntro.trim()) {
      setMsg({ type: 'err', text: 'Titre et introduction obligatoires.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const dayMeta = TRAINING_DAYS.find((d) => d.dayNumber === modDay);
      const base = editingMod || DEFAULT_TRAINING_MODULES[0];
      await saveTrainingModuleRecord(
        {
          id: editingMod ? editingMod.id : makeId('mod'),
          dayNumber: modDay,
          moduleNumber: modNum,
          title: modTitle.trim(),
          axisName: dayMeta?.axisName || base.axisName,
          estimatedMinutes: editingMod?.estimatedMinutes || 60,
          objectives: modObjectivesText
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean),
          introduction: modIntro.trim(),
          detailedContentJson: editingMod?.detailedContentJson || JSON.stringify([{ heading: 'Contenu principal', paragraphs: [modIntro.trim()] }]),
          definitionsJson: editingMod?.definitionsJson || JSON.stringify([]),
          practicalExamplesJson: editingMod?.practicalExamplesJson || JSON.stringify([]),
          caseStudiesJson: editingMod?.caseStudiesJson || JSON.stringify([]),
          illustrationKey: dayMeta?.illustrationKey || 'prevention_workshop',
          illustrationCaption: editingMod?.illustrationCaption || 'Illustration pédagogique Migration Vigilance',
          keyTakeaways: modTakeawaysText
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean),
          resourceLabels: editingMod?.resourceLabels || [],
          published: modPublished,
        },
        !editingMod,
        currentUser
      );
      setEditingMod(null);
      setModTitle('');
      setModIntro('');
      setModObjectivesText('');
      setModTakeawaysText('');
      await onRefresh();
      setMsg({ type: 'ok', text: 'Module enregistré dans Firestore.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’enregistrement.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUploadResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim() || !resSummary.trim()) {
      setMsg({ type: 'err', text: 'Titre et résumé obligatoires.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const resourceId = makeId('tres');
      let storagePath: string | undefined;
      let downloadUrl: string | undefined;
      let fileFormat: TrainingResourceRecord['fileFormat'] = 'PDF';

      if (resFile) {
        const ext = (resFile.name.split('.').pop() || '').toUpperCase();
        fileFormat = ext === 'DOCX' || ext === 'DOC' ? 'DOCX' : 'PDF';
        const uploaded = await uploadTrainingFile(resFile, resourceId, currentUser.uid);
        if (uploaded) {
          storagePath = uploaded.storagePath;
          downloadUrl = uploaded.downloadUrl;
        }
      }

      await createTrainingResourceRecord(
        {
          title: resTitle.trim(),
          category: resCategory,
          dayNumber: resDay,
          fileFormat,
          summary: resSummary.trim(),
          contentBody: resBody.trim() || resSummary.trim(),
          storagePath,
          downloadUrl,
          published: true,
        },
        currentUser,
        resourceId
      );

      setResTitle('');
      setResSummary('');
      setResBody('');
      setResFile(null);
      await onRefresh();
      setMsg({ type: 'ok', text: 'Ressource documentaire ajoutée et publiée.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’ajout de ressource.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exTitle.trim() || !exScenario.trim()) {
      setMsg({ type: 'err', text: 'Titre et mise en situation obligatoires.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await saveTrainingExerciseRecord(
        {
          id: makeId('texo'),
          title: exTitle.trim(),
          exerciseType: exType,
          dayNumber: exDay,
          moduleNumber: exMod,
          durationMinutes: 30,
          scenarioText: exScenario.trim(),
          questionsJson: JSON.stringify(
            exQuestionsText
              .split('\n')
              .map((q) => q.trim())
              .filter(Boolean)
          ),
          correctionGuide: exCorrection.trim() || 'Restitution collective avec le formateur.',
          published: true,
        },
        true,
        currentUser
      );
      setExTitle('');
      setExScenario('');
      setExQuestionsText('');
      setExCorrection('');
      await onRefresh();
      setMsg({ type: 'ok', text: 'Exercice pratique publié dans Firestore.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur lors de la création de l’exercice.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 font-opensans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-sky-200 dark:border-slate-800 pb-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
            Espace Formateur · {currentUser.displayName}
          </p>
          <h1 className="font-poppins text-2xl sm:text-3xl font-bold text-[#0C4A6E] dark:text-white">
            Gestion dynamique des contenus de formation ({modules.length} modules)
          </h1>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSeedFirestore()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-poppins font-bold bg-[#0C4A6E] text-white rounded-xl hover:bg-[#075985] disabled:opacity-50"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4 text-[#FACC15]" />}
          <span>Synchroniser / Initialiser le programme ({DEFAULT_TRAINING_MODULES.length} modules) dans Firestore</span>
        </button>
      </div>

      {/* Admin-Only General Guide Export Card (Word & PDF) */}
      <section className="rounded-2xl bg-[#0C4A6E] text-white p-5 sm:p-6 border border-[#0369A1] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-sm">
        <div className="space-y-1.5 max-w-2xl">
          <p className="font-poppins text-xs uppercase tracking-wider text-[#FACC15] font-bold">
            Réservé à l’administrateur · Guide général complet
          </p>
          <h2 className="font-poppins text-lg sm:text-xl font-bold text-white">
            Guide général de la formation ({modules.length} modules) — Word & PDF
          </h2>
          <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
            Document maître complet réservé à l’administration (titres 16 pt, sous-titres 14 pt, paragraphes justifiés 13 pt, illustrations pleine page et lettrines).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={guideBusy !== null}
            onClick={() => void handleExportAdminGuide('pdf')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-poppins font-bold bg-[#FACC15] text-[#0C4A6E] rounded-xl hover:bg-[#EAB308] transition-colors disabled:opacity-60"
          >
            {guideBusy === 'pdf' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            <span>{guideBusy === 'pdf' ? 'Génération PDF...' : 'Télécharger en PDF'}</span>
          </button>
          <button
            type="button"
            disabled={guideBusy !== null}
            onClick={() => void handleExportAdminGuide('word')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-poppins font-bold bg-[#0369A1] text-white border border-sky-400/50 rounded-xl hover:bg-[#0284C7] transition-colors disabled:opacity-60"
          >
            {guideBusy === 'word' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4 text-[#FACC15]" />
            )}
            <span>{guideBusy === 'word' ? 'Génération Word...' : 'Télécharger en Word (.docx)'}</span>
          </button>
        </div>
      </section>

      {msg && (
        <div
          className={`p-3 rounded-xl border text-xs ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-sky-200 dark:border-slate-800 pb-3 text-xs font-poppins font-medium">
        <button
          type="button"
          onClick={() => setActiveTab('extract')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl ${activeTab === 'extract' ? 'bg-[#0C4A6E] text-[#FACC15] font-bold' : 'bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Extraction Internet & Fichiers</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('modules')}
          className={`px-3.5 py-2 rounded-xl ${activeTab === 'modules' ? 'bg-[#0C4A6E] text-[#FACC15] font-bold' : 'bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
        >
          Modules ({modules.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('resources')}
          className={`px-3.5 py-2 rounded-xl ${activeTab === 'resources' ? 'bg-[#0C4A6E] text-[#FACC15] font-bold' : 'bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
        >
          Bibliothèque & Storage ({resources.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('exercises')}
          className={`px-3.5 py-2 rounded-xl ${activeTab === 'exercises' ? 'bg-[#0C4A6E] text-[#FACC15] font-bold' : 'bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
        >
          Exercices pratiques ({exercises.length})
        </button>
      </div>

      {/* TAB 0: EXTRACTION INTERNET, MOTEUR DE RECHERCHE, URLS & FICHIERS */}
      {activeTab === 'extract' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRunContentExtraction}
            className="lg:col-span-6 bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-900 rounded-2xl p-6 space-y-4 text-xs shadow-xs"
          >
            <div className="space-y-1">
              <p className="font-mono uppercase tracking-wider text-[11px] text-[#0369A1] dark:text-[#FACC15]">
                Collecte & structuration multi-sources
              </p>
              <h2 className="font-poppins text-xl font-bold text-[#0C4A6E] dark:text-white">
                Extraire des ressources Internet, moteurs de recherche et fichiers pour un module
              </h2>
              <p className="text-slate-600 dark:text-slate-400">
                Combine automatiquement la recherche Web (Google Search), la lecture directe de pages en ligne et vos fichiers importés (PDF, Word, Excel, texte, images) pour enrichir n’importe quel module en langage simple et accessible.
              </p>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Module cible à alimenter
              </label>
              <select
                value={targetModuleId}
                onChange={(e) => {
                  const id = e.target.value;
                  setTargetModuleId(id);
                  const m = modules.find((x) => x.id === id);
                  if (m) {
                    setExtSearchQuery(`${m.title} OIT OIM UNODC prévention migration guide pratique`);
                  }
                }}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              >
                {[...modules]
                  .sort((a, b) => a.moduleNumber - b.moduleNumber)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      Séquence {m.dayNumber} · Module {m.moduleNumber} — {m.title}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-blue-900 dark:text-sky-400" />
                <span>Requête moteur de recherche Internet (Google Search)</span>
              </label>
              <input
                type="text"
                value={extSearchQuery}
                onChange={(e) => setExtSearchQuery(e.target.value)}
                placeholder="Ex : OIT indicateurs travail forcé OIM prévention traite guide pratique"
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-900 dark:text-sky-400" />
                <span>Liens et ressources en ligne à extraire directement (1 URL par ligne)</span>
              </label>
              <textarea
                rows={3}
                value={extUrlsText}
                onChange={(e) => setExtUrlsText(e.target.value)}
                placeholder="https://www.iom.int/fr&#10;https://www.ilo.org/fr"
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950 font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <FileUp className="w-3.5 h-3.5 text-blue-900 dark:text-sky-400" />
                <span>Importer des fichiers (PDF, DOCX, XLSX, TXT, JPG, PNG)</span>
              </label>
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png"
                onChange={(e) => setExtFiles(Array.from(e.target.files || []))}
                className="w-full text-xs"
              />
              {extFiles.length > 0 && (
                <p className="mt-1 text-[11px] text-blue-900 dark:text-sky-400">
                  {extFiles.length} fichier(s) sélectionné(s) : {extFiles.map((f) => f.name).join(', ')}
                </p>
              )}
            </div>

            <div>
              <label className="block font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Textes ou extraits complémentaires copiés en ligne (facultatif)
              </label>
              <textarea
                rows={3}
                value={extPastedContent}
                onChange={(e) => setExtPastedContent(e.target.value)}
                placeholder="Collez ici des extraits de guides, lois, articles ou fiches pédagogiques..."
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>

            <label className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
              <input
                type="checkbox"
                checked={alsoPublishResources}
                onChange={(e) => setAlsoPublishResources(e.target.checked)}
              />
              <span>Publier également les sources extraites dans l’Espace Documentaire</span>
            </label>

            <button
              type="submit"
              disabled={extLoading || busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-900 text-white rounded-lg font-semibold hover:bg-blue-950 disabled:opacity-50"
            >
              {extLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {extLoading
                  ? 'Extraction Internet, lecture des URLs et fichiers en cours...'
                  : 'Extraire les ressources et préparer le module'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 space-y-4 text-xs">
            <h3 className="font-editorial text-xl font-semibold text-stone-900 dark:text-white">
              Aperçu du module généré à partir des ressources extraites
            </h3>

            {!extPreview ? (
              <div className="py-12 text-center text-stone-500 space-y-2 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl px-4">
                <Globe className="w-7 h-7 mx-auto text-stone-400" />
                <p>
                  Lancez une extraction à gauche pour voir ici l’introduction, les sections, définitions, cas pratiques et sources Internet vérifiées avant publication.
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                <div className="p-4 rounded-lg bg-[#FBF9F5] dark:bg-stone-950 border border-stone-200 dark:border-stone-800 space-y-2">
                  <p className="font-mono text-[11px] uppercase text-amber-900 dark:text-amber-400">
                    Contenu structuré prêt à publier
                  </p>
                  <p className="font-editorial text-lg font-semibold text-stone-900 dark:text-white">
                    {extPreview.builtModule.title}
                  </p>
                  <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
                    {extPreview.builtModule.introduction}
                  </p>
                  <div className="pt-2 text-[11px] font-mono text-stone-500">
                    {extPreview.builtModule.objectives.length} objectifs ·{' '}
                    {extPreview.builtModule.detailedContent.length} sections ·{' '}
                    {extPreview.builtModule.definitions.length} définitions ·{' '}
                    {extPreview.builtModule.caseStudies.length} étude(s) de cas
                  </div>
                </div>

                {extPreview.extractedSources.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold text-stone-800 dark:text-stone-200">
                      Sources récupérées ({extPreview.extractedSources.length}) :
                    </p>
                    <ul className="space-y-1.5">
                      {extPreview.extractedSources.map((src, i) => (
                        <li
                          key={i}
                          className="p-2.5 rounded border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-stone-900 dark:text-white truncate">{src.title}</p>
                            <p className="text-[11px] text-stone-500">
                              {src.sourceType === 'moteur_recherche'
                                ? 'Moteur de recherche'
                                : src.sourceType === 'ressource_en_ligne'
                                ? 'Page en ligne'
                                : 'Fichier importé'}
                            </p>
                          </div>
                          {src.uri && (
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-900 dark:text-sky-400 shrink-0"
                            >
                              <span>Voir</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleApplyExtractedModule()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-800 text-white rounded-lg font-semibold hover:bg-emerald-900 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Enregistrer et publier dans ce module</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: MODULES */}
      {activeTab === 'modules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveModule}
            className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-3 text-xs"
          >
            <h2 className="font-semibold text-sm text-stone-900 dark:text-white">
              {editingMod ? `Modifier Module ${editingMod.moduleNumber}` : 'Ajouter un nouveau module'}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium mb-1">Séquence (1 à 5)</label>
                <select
                  value={modDay}
                  onChange={(e) => setModDay(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                  className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
                >
                  {[1, 2, 3, 4, 5].map((d) => (
                    <option key={d} value={d}>Séquence {d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">N° Module (1 à 18)</label>
                <input
                  type="number"
                  min={1}
                  max={18}
                  value={modNum}
                  onChange={(e) => setModNum(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-sky-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Titre du module</label>
              <input
                type="text"
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Introduction</label>
              <textarea
                rows={3}
                value={modIntro}
                onChange={(e) => setModIntro(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Objectifs pédagogiques (1 par ligne)</label>
              <textarea
                rows={3}
                value={modObjectivesText}
                onChange={(e) => setModObjectivesText(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Points essentiels à retenir (1 par ligne)</label>
              <textarea
                rows={3}
                value={modTakeawaysText}
                onChange={(e) => setModTakeawaysText(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={modPublished} onChange={(e) => setModPublished(e.target.checked)} />
              <span>Publié publiquement dans l’espace apprenant</span>
            </label>
            <div className="flex gap-2 pt-1">
              {editingMod && (
                <button
                  type="button"
                  onClick={() => setEditingMod(null)}
                  className="px-3 py-2 border border-stone-300 rounded-lg"
                >
                  Annuler
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-900 text-white rounded-lg font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>{editingMod ? 'Mettre à jour' : 'Enregistrer le module'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl divide-y divide-stone-100 dark:divide-stone-800 max-h-[600px] overflow-y-auto">
            {modules.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-stone-500">
                    Séquence {m.dayNumber} · Module {m.moduleNumber} · {m.published ? 'Publié' : 'Brouillon'}
                  </p>
                  <p className="font-semibold text-stone-900 dark:text-white truncate">{m.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => selectModuleForExtraction(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-blue-900/30 text-blue-900 dark:text-sky-400 rounded hover:bg-blue-50 dark:hover:bg-stone-800"
                    title="Enrichir ce module depuis Internet et des fichiers"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Extraire</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModuleForEdit(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 dark:border-stone-700 rounded hover:bg-stone-100"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Éditer</span>
                  </button>
                  {(currentUser.role === 'super_admin' || currentUser.role === 'director') && (
                    <button
                      type="button"
                      onClick={() => void deleteTrainingModuleRecord(m.id, m.title, currentUser).then(onRefresh)}
                      className="p-1.5 text-red-700 hover:bg-red-50 rounded"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: RESOURCES & FIREBASE STORAGE */}
      {activeTab === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleUploadResource}
            className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-3 text-xs"
          >
            <h2 className="font-semibold text-sm text-stone-900 dark:text-white">
              Publier un guide ou support téléchargeable
            </h2>
            <div>
              <label className="block font-medium mb-1">Titre du support</label>
              <input
                type="text"
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium mb-1">Catégorie</label>
                <select
                  value={resCategory}
                  onChange={(e) => setResCategory(e.target.value as TrainingResourceCategory)}
                  className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
                >
                  {TRAINING_RESOURCE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Séquence</label>
                <select
                  value={resDay}
                  onChange={(e) => setResDay(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
                >
                  <option value={0}>Transversal</option>
                  {[1, 2, 3, 4, 5].map((d) => (
                    <option key={d} value={d}>Séquence {d}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Résumé court</label>
              <textarea
                rows={2}
                value={resSummary}
                onChange={(e) => setResSummary(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Contenu texte (pour export PDF/Word hors ligne)</label>
              <textarea
                rows={3}
                value={resBody}
                onChange={(e) => setResBody(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Fichier joint Firebase Storage (PDF/DOCX, facultatif)</label>
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.jpg,.png"
                onChange={(e) => setResFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-900 text-white rounded-lg font-medium"
            >
              <Upload className="w-4 h-4" />
              <span>Publier la ressource</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl divide-y divide-stone-100 dark:divide-stone-800 max-h-[560px] overflow-y-auto">
            {resources.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-stone-500">
                    {r.fileFormat} · {r.dayNumber > 0 ? `Séquence ${r.dayNumber}` : 'Transversal'}
                  </p>
                  <p className="font-semibold text-stone-900 dark:text-white truncate">{r.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteTrainingResourceRecord(r, currentUser).then(onRefresh)}
                  className="p-1.5 text-red-700 hover:bg-red-50 rounded shrink-0"
                  aria-label="Supprimer ressource"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EXERCISES */}
      {activeTab === 'exercises' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddExercise}
            className="lg:col-span-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-3 text-xs"
          >
            <h2 className="font-semibold text-sm text-stone-900 dark:text-white">
              Ajouter un exercice pratique
            </h2>
            <div>
              <label className="block font-medium mb-1">Titre de l’exercice</label>
              <input
                type="text"
                value={exTitle}
                onChange={(e) => setExTitle(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block font-medium mb-1">Séquence</label>
                <select
                  value={exDay}
                  onChange={(e) => setExDay(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                  className="w-full px-2 py-2 border border-stone-300 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
                >
                  {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>Séquence {d}</option>)}
                </select>
              </div>
              <div className="col-span-1">
                <label className="block font-medium mb-1">Module (1 à 18)</label>
                <input
                  type="number"
                  min={1}
                  max={18}
                  value={exMod}
                  onChange={(e) => setExMod(Number(e.target.value))}
                  className="w-full px-2 py-2 border border-sky-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div className="col-span-1">
                <label className="block font-medium mb-1">Type</label>
                <select
                  value={exType}
                  onChange={(e) => setExType(e.target.value as TrainingExerciseType)}
                  className="w-full px-2 py-2 border border-stone-300 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
                >
                  {TRAINING_EXERCISE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Scénario / Document fictif</label>
              <textarea
                rows={3}
                value={exScenario}
                onChange={(e) => setExScenario(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Questions (1 par ligne)</label>
              <textarea
                rows={2}
                value={exQuestionsText}
                onChange={(e) => setExQuestionsText(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Repères de restitution / correction</label>
              <textarea
                rows={2}
                value={exCorrection}
                onChange={(e) => setExCorrection(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-lg bg-[#FBF9F5] dark:bg-stone-950"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-900 text-white rounded-lg font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Publier l’exercice</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl divide-y divide-stone-100 dark:divide-stone-800 max-h-[560px] overflow-y-auto">
            {exercises.map((ex) => (
              <div key={ex.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-stone-500">
                    Séquence {ex.dayNumber} · Module {ex.moduleNumber}
                  </p>
                  <p className="font-semibold text-stone-900 dark:text-white truncate">{ex.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteTrainingExerciseRecord(ex.id, ex.title, currentUser).then(onRefresh)}
                  className="p-1.5 text-red-700 hover:bg-red-50 rounded shrink-0"
                  aria-label="Supprimer exercice"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
