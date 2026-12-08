import React, { useMemo, useState } from 'react';
import { Plus, ExternalLink, ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  CLASSIFICATION_LABELS,
  MigrationOffer,
  MigrationProcedure,
  OrganizationRecord,
  RiskCategory,
  SourceCategory,
  UrgencyLevel,
  UserProfile,
  VerificationCase,
  VerificationSource,
} from '../types/domain';
import { createGenericRecord, updateGenericRecord } from '../services/firestoreService';

interface RiskDatabaseModuleProps {
  mode: 'risk_database' | 'institutional_sources' | 'migration_procedures';
  organizations: OrganizationRecord[];
  offers: MigrationOffer[];
  riskCategories: RiskCategory[];
  sources: VerificationSource[];
  procedures: MigrationProcedure[];
  cases: VerificationCase[];
  currentUser: UserProfile;
  globalSearch: string;
  onRefresh: () => Promise<void>;
}

const PROCEDURE_CATEGORIES = [
  'Visa de travail',
  'Visa étudiant',
  'Visa touristique',
  'Regroupement familial',
  'Immigration professionnelle',
  'Programmes de mobilité',
  'Reconnaissance des qualifications',
  'Procédures de recrutement international',
  'Permis de travail',
  'Séjour et résidence',
];

const SOURCE_CATEGORY_LABELS: Record<SourceCategory, string> = {
  ministere: 'Ministère',
  service_immigration: 'Service d’immigration',
  ambassade: 'Ambassade',
  consulat: 'Consulat',
  universite: 'Université',
  service_emploi: 'Service public de l’emploi',
  organisation_internationale: 'Organisation internationale',
  recruteur_autorise: 'Organisme de recrutement autorisé',
  autre: 'Autre source fiable',
};

export const RiskDatabaseModule: React.FC<RiskDatabaseModuleProps> = ({
  mode,
  organizations,
  offers,
  riskCategories,
  sources,
  procedures,
  cases,
  currentUser,
  globalSearch,
  onRefresh,
}) => {
  const [riskTab, setRiskTab] = useState<'orgs' | 'offers' | 'practices' | 'history'>('orgs');
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Org form
  const [orgName, setOrgName] = useState('');
  const [orgCountry, setOrgCountry] = useState('Côte d’Ivoire');
  const [orgSector, setOrgSector] = useState('');
  const [orgWebsite, setOrgWebsite] = useState('');
  const [orgAddress, setOrgAddress] = useState('');
  const [orgStatus, setOrgStatus] = useState<OrganizationRecord['verificationStatus']>('non_verifie');

  // Offer form
  const [offerTitle, setOfferTitle] = useState('');
  const [offerType, setOfferType] = useState('Offre d’emploi');
  const [offerDest, setOfferDest] = useState('Canada');
  const [offerOrgName, setOfferOrgName] = useState('');
  const [offerAmount, setOfferAmount] = useState('');
  const [offerConditions, setOfferConditions] = useState('');

  // Risk practice form
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSeverity, setCatSeverity] = useState<UrgencyLevel>('moyen');

  // Source form
  const [srcName, setSrcName] = useState('');
  const [srcCountry, setSrcCountry] = useState('France');
  const [srcCat, setSrcCat] = useState<SourceCategory>('ministere');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcContact, setSrcContact] = useState('');
  const [srcReliability, setSrcReliability] = useState<'elevee' | 'moyenne' | 'a_verifier'>('elevee');

  // Procedure form
  const [procCountry, setProcCountry] = useState('Canada');
  const [procType, setProcType] = useState(PROCEDURE_CATEGORIES[0]);
  const [procConditions, setProcConditions] = useState('');
  const [procDocs, setProcDocs] = useState('');
  const [procAuthority, setProcAuthority] = useState('');
  const [procFees, setProcFees] = useState('');
  const [procTimelines, setProcTimelines] = useState('');
  const [procUrl, setProcUrl] = useState('');

  // Contestation modal
  const [contestOrg, setContestOrg] = useState<OrganizationRecord | null>(null);
  const [contestNote, setContestNote] = useState('');

  const q = globalSearch.trim().toLowerCase();

  const filteredOrgs = useMemo(
    () =>
      organizations.filter(
        (o) => !q || `${o.name} ${o.country} ${o.sector}`.toLowerCase().includes(q)
      ),
    [organizations, q]
  );

  const filteredSources = useMemo(
    () =>
      sources.filter(
        (s) => !q || `${s.name} ${s.country} ${s.category}`.toLowerCase().includes(q)
      ),
    [sources, q]
  );

  const filteredProcedures = useMemo(
    () =>
      procedures.filter(
        (p) => !q || `${p.country} ${p.procedureType} ${p.competentAuthority}`.toLowerCase().includes(q)
      ),
    [procedures, q]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (mode === 'institutional_sources') {
        await createGenericRecord(
          'verificationSources',
          'src',
          {
            name: srcName.trim(),
            country: srcCountry.trim(),
            category: srcCat,
            officialUrl: srcUrl.trim(),
            publicContact: srcContact.trim() || undefined,
            reliabilityLevel: srcReliability,
            lastVerifiedAt: today,
          },
          currentUser,
          'AJOUT_SOURCE_INSTITUTIONNELLE',
          srcName.trim()
        );
        setSrcName('');
        setSrcUrl('');
        setSrcContact('');
      } else if (mode === 'migration_procedures') {
        await createGenericRecord(
          'migrationProcedures',
          'proc',
          {
            country: procCountry.trim(),
            procedureType: procType,
            officialConditions: procConditions.trim(),
            requiredDocuments: procDocs.trim() || undefined,
            competentAuthority: procAuthority.trim(),
            officialFees: procFees.trim() || undefined,
            announcedTimelines: procTimelines.trim() || undefined,
            officialUrl: procUrl.trim(),
            lastVerifiedAt: today,
            updatedBy: currentUser.uid,
          },
          currentUser,
          'AJOUT_PROCEDURE_OFFICIELLE',
          `${procCountry} — ${procType}`
        );
        setProcConditions('');
        setProcDocs('');
        setProcAuthority('');
        setProcUrl('');
      } else if (riskTab === 'orgs') {
        await createGenericRecord(
          'organizations',
          'org',
          {
            name: orgName.trim(),
            country: orgCountry.trim(),
            businessAddress: orgAddress.trim() || undefined,
            website: orgWebsite.trim() || undefined,
            sector: orgSector.trim(),
            verificationStatus: orgStatus,
            contestStatus: 'aucune',
          },
          currentUser,
          'AJOUT_ORGANISATION_BASE_RISQUES',
          orgName.trim()
        );
        setOrgName('');
        setOrgSector('');
      } else if (riskTab === 'offers') {
        await createGenericRecord(
          'migrationOffers',
          'off',
          {
            offerType,
            title: offerTitle.trim(),
            destinationCountry: offerDest.trim(),
            announcedConditions: offerConditions.trim() || undefined,
            amountRequested: offerAmount ? Number(offerAmount) : undefined,
            currency: offerAmount ? 'XOF' : undefined,
            organizationName: offerOrgName.trim(),
            verificationStatus: 'non_verifie',
            recordedAt: today,
          },
          currentUser,
          'AJOUT_OFFRE_BASE_RISQUES',
          offerTitle.trim()
        );
        setOfferTitle('');
        setOfferOrgName('');
      } else if (riskTab === 'practices') {
        await createGenericRecord(
          'riskCategories',
          'rcat',
          {
            name: catName.trim(),
            code: catCode.trim().toUpperCase(),
            description: catDesc.trim(),
            severityDefault: catSeverity,
          },
          currentUser,
          'AJOUT_PRATIQUE_FRAUDULEUSE',
          catName.trim()
        );
        setCatName('');
        setCatCode('');
        setCatDesc('');
      }

      setShowAdd(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Enregistrement effectué dans Firestore.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’enregistrement.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleContestSubmit = async () => {
    if (!contestOrg || !contestNote.trim()) return;
    setSubmitting(true);
    try {
      await updateGenericRecord(
        'organizations',
        contestOrg.id,
        {
          contestStatus: 'contestation_recue',
          contestNotes: contestNote.trim(),
        },
        currentUser,
        'ENREGISTREMENT_CONTESTATION_ORGANISATION'
      );
      setContestOrg(null);
      setContestNote('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Procédure de contestation / rectification ouverte pour cette organisation.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Mise à jour impossible.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {mode === 'institutional_sources'
              ? 'Sources institutionnelles fiables'
              : mode === 'migration_procedures'
              ? 'Bibliothèque des procédures migratoires officielles'
              : 'Base de données des risques migratoires'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {mode === 'risk_database'
              ? 'Répertoire interne réservé aux agents autorisés (ne constitue pas une liste noire publique). Procédure de contestation et rectification intégrée.'
              : mode === 'migration_procedures'
              ? 'Référentiel officiel vérifié par les administrateurs. Aucune procédure obsolète n’est présentée comme actuelle.'
              : 'Annuaire vérifié des ministères, ambassades, universités, services publics de l’emploi et organisations internationales.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter une fiche</span>
        </button>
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

      {mode === 'risk_database' && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'orgs', label: `Organisations (${organizations.length})` },
            { id: 'offers', label: `Offres migratoires (${offers.length})` },
            { id: 'practices', label: `Pratiques frauduleuses (${riskCategories.length})` },
            { id: 'history', label: `Historique des vérifications (${cases.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRiskTab(tab.id as typeof riskTab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border ${
                riskTab === tab.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs"
        >
          {mode === 'institutional_sources' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium mb-1">Nom de la source *</label>
                <input type="text" value={srcName} onChange={(e) => setSrcName(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Pays *</label>
                <input type="text" value={srcCountry} onChange={(e) => setSrcCountry(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Domaine institutionnel</label>
                <select value={srcCat} onChange={(e) => setSrcCat(e.target.value as SourceCategory)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  {Object.entries(SOURCE_CATEGORY_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Site officiel (URL) *</label>
                <input type="url" value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Coordonnées publiques</label>
                <input type="text" value={srcContact} onChange={(e) => setSrcContact(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Niveau de fiabilité</label>
                <select value={srcReliability} onChange={(e) => setSrcReliability(e.target.value as 'elevee' | 'moyenne' | 'a_verifier')} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="elevee">Élevée</option>
                  <option value="moyenne">Moyenne</option>
                  <option value="a_verifier">À vérifier</option>
                </select>
              </div>
            </div>
          )}

          {mode === 'migration_procedures' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium mb-1">Pays de destination *</label>
                <input type="text" value={procCountry} onChange={(e) => setProcCountry(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Type de procédure *</label>
                <select value={procType} onChange={(e) => setProcType(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  {PROCEDURE_CATEGORIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Autorité compétente *</label>
                <input type="text" value={procAuthority} onChange={(e) => setProcAuthority(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Lien officiel *</label>
                <input type="url" value={procUrl} onChange={(e) => setProcUrl(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Frais officiels publiés</label>
                <input type="text" value={procFees} onChange={(e) => setProcFees(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Délais annoncés</label>
                <input type="text" value={procTimelines} onChange={(e) => setProcTimelines(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div className="md:col-span-3">
                <label className="block font-medium mb-1">Conditions officielles *</label>
                <textarea rows={3} value={procConditions} onChange={(e) => setProcConditions(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div className="md:col-span-3">
                <label className="block font-medium mb-1">Documents officiellement requis</label>
                <textarea rows={2} value={procDocs} onChange={(e) => setProcDocs(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
            </div>
          )}

          {mode === 'risk_database' && riskTab === 'orgs' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium mb-1">Nom de l’organisation *</label>
                <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Pays *</label>
                <input type="text" value={orgCountry} onChange={(e) => setOrgCountry(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Domaine d’activité *</label>
                <input type="text" value={orgSector} onChange={(e) => setOrgSector(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Adresse professionnelle</label>
                <input type="text" value={orgAddress} onChange={(e) => setOrgAddress(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Site Internet</label>
                <input type="text" value={orgWebsite} onChange={(e) => setOrgWebsite(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Statut de vérification</label>
                <select value={orgStatus} onChange={(e) => setOrgStatus(e.target.value as OrganizationRecord['verificationStatus'])} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="non_verifie">Non vérifié</option>
                  <option value="verifie">Vérifié</option>
                  <option value="partiellement_verifie">Partiellement vérifié</option>
                  <option value="suspect">Suspect</option>
                  <option value="frauduleux_confirme">Frauduleux confirmé</option>
                </select>
              </div>
            </div>
          )}

          {mode === 'risk_database' && riskTab === 'offers' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium mb-1">Intitulé de l’offre *</label>
                <input type="text" value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Type d’offre</label>
                <input type="text" value={offerType} onChange={(e) => setOfferType(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Pays de destination *</label>
                <input type="text" value={offerDest} onChange={(e) => setOfferDest(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Organisme concerné *</label>
                <input type="text" value={offerOrgName} onChange={(e) => setOfferOrgName(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Montant demandé (XOF)</label>
                <input type="number" min="0" value={offerAmount} onChange={(e) => setOfferAmount(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Conditions annoncées</label>
                <input type="text" value={offerConditions} onChange={(e) => setOfferConditions(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
            </div>
          )}

          {mode === 'risk_database' && riskTab === 'practices' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium mb-1">Intitulé de la pratique *</label>
                <input type="text" value={catName} onChange={(e) => setCatName(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Code typologie *</label>
                <input type="text" value={catCode} onChange={(e) => setCatCode(e.target.value)} required placeholder="ex: VISA_GARANTI" className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium mb-1">Sévérité par défaut</label>
                <select value={catSeverity} onChange={(e) => setCatSeverity(e.target.value as UrgencyLevel)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                  <option value="faible">Faible</option>
                  <option value="moyen">Moyen</option>
                  <option value="eleve">Élevé</option>
                  <option value="critique">Critique</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block font-medium mb-1">Description du mode opératoire *</label>
                <textarea rows={2} value={catDesc} onChange={(e) => setCatDesc(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg">Annuler</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-900 dark:bg-sky-700 text-white rounded-lg font-medium">Enregistrer</button>
          </div>
        </form>
      )}

      {/* Render content by mode */}
      {mode === 'institutional_sources' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Institution</th>
                <th className="py-3 px-4">Catégorie & Pays</th>
                <th className="py-3 px-4">Fiabilité</th>
                <th className="py-3 px-4">Vérifiée le</th>
                <th className="py-3 px-4 text-right">Site officiel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSources.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-500">Aucune source institutionnelle enregistrée.</td></tr>
              ) : (
                filteredSources.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-medium">{s.name}</td>
                    <td className="py-3 px-4">{SOURCE_CATEGORY_LABELS[s.category]} · {s.country}</td>
                    <td className="py-3 px-4">{s.reliabilityLevel}</td>
                    <td className="py-3 px-4 font-mono">{s.lastVerifiedAt}</td>
                    <td className="py-3 px-4 text-right">
                      <a href={s.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-700 hover:underline">
                        <span>Consulter</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'migration_procedures' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProcedures.length === 0 ? (
            <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
              Aucune fiche de procédure migratoire officielle enregistrée.
            </div>
          ) : (
            filteredProcedures.map((p) => (
              <div key={p.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">{p.country} — {p.procedureType}</p>
                    <p className="text-slate-500">{p.competentAuthority} · Vérifié le {p.lastVerifiedAt}</p>
                  </div>
                  <a href={p.officialUrl} target="_blank" rel="noopener noreferrer" className="text-sky-700 hover:underline inline-flex items-center gap-1 shrink-0">
                    <span>Source officielle</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{p.officialConditions}</p>
                {p.requiredDocuments && <p><span className="font-semibold">Pièces requises :</span> {p.requiredDocuments}</p>}
                <div className="flex flex-wrap gap-4 text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span>Frais officiels : {p.officialFees || 'Consulter le portail officiel'}</span>
                  <span>Délais : {p.announcedTimelines || 'Variables selon consulat'}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {mode === 'risk_database' && riskTab === 'orgs' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Organisation</th>
                <th className="py-3 px-4">Pays & Secteur</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4">Contestation</th>
                <th className="py-3 px-4 text-right">Rectification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredOrgs.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-500">Aucune organisation enregistrée.</td></tr>
              ) : (
                filteredOrgs.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4 font-medium">{o.name}</td>
                    <td className="py-3 px-4">{o.country} · {o.sector}</td>
                    <td className="py-3 px-4 font-semibold">{CLASSIFICATION_LABELS[o.verificationStatus]}</td>
                    <td className="py-3 px-4">{o.contestStatus}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setContestOrg(o);
                          setContestNote(o.contestNotes || '');
                        }}
                        className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Contester / Rectifier
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'risk_database' && riskTab === 'offers' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Offre</th>
                <th className="py-3 px-4">Organisme & Destination</th>
                <th className="py-3 px-4">Montant</th>
                <th className="py-3 px-4">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {offers.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-500">Aucune offre enregistrée.</td></tr>
              ) : (
                offers.map((of) => (
                  <tr key={of.id}>
                    <td className="py-3 px-4 font-medium">{of.title} ({of.offerType})</td>
                    <td className="py-3 px-4">{of.organizationName} → {of.destinationCountry}</td>
                    <td className="py-3 px-4 font-mono">{of.amountRequested ? `${of.amountRequested} ${of.currency || ''}` : '—'}</td>
                    <td className="py-3 px-4">{CLASSIFICATION_LABELS[of.verificationStatus]}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'risk_database' && riskTab === 'practices' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {riskCategories.length === 0 ? (
            <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
              Aucune typologie de pratique frauduleuse enregistrée.
            </div>
          ) : (
            riskCategories.map((rc) => (
              <div key={rc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{rc.name}</span>
                  <span className="font-mono text-slate-500">{rc.code} · {rc.severityDefault}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400">{rc.description}</p>
              </div>
            ))
          )}
        </div>
      )}

      {mode === 'risk_database' && riskTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Dossier</th>
                <th className="py-3 px-4">Organisation</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4">Ouvert le</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cases.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4 font-mono">{c.caseNumber}</td>
                  <td className="py-3 px-4">{c.organizationName}</td>
                  <td className="py-3 px-4">{CLASSIFICATION_LABELS[c.classification]}</td>
                  <td className="py-3 px-4 font-mono">{c.openedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {contestOrg && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>Contestation / Rectification — {contestOrg.name}</span>
            </h3>
            <textarea
              rows={3}
              value={contestNote}
              onChange={(e) => setContestNote(e.target.value)}
              placeholder="Motif de la demande de contestation ou éléments de rectification..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setContestOrg(null)} className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg">Annuler</button>
              <button type="button" onClick={handleContestSubmit} disabled={submitting} className="px-3.5 py-1.5 bg-slate-900 text-white rounded-lg">Enregistrer la contestation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
