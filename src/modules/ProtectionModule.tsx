import React, { useState } from 'react';
import { HeartHandshake, Plus, Lock, CheckCircle2, AlertCircle, Building2 } from 'lucide-react';
import {
  PartnerOrganization,
  ProtectionCase,
  ProtectionSituationType,
  ReferralRecord,
  ReferralStatus,
  UrgencyLevel,
  UserProfile,
} from '../types/domain';
import {
  createGenericRecord,
  createProtectionCase,
  updateGenericRecord,
} from '../services/firestoreService';

interface ProtectionModuleProps {
  mode: 'protection_referral' | 'partners';
  protectionCases: ProtectionCase[];
  referrals: ReferralRecord[];
  partners: PartnerOrganization[];
  agents: UserProfile[];
  currentUser: UserProfile;
  onRefresh: () => Promise<void>;
}

const SITUATION_TYPES: ProtectionSituationType[] = [
  'Assistance juridique',
  'Protection contre la traite',
  'Assistance sociale',
  'Protection des mineurs',
  'Assistance psychologique',
  'Assistance consulaire',
  'Protection contre l\'exploitation',
  'Assistance aux migrants vulnérables',
];

const REFERRAL_STATUS_LABELS: Record<ReferralStatus, string> = {
  a_orienter: 'À orienter',
  orientation_proposee: 'Orientation proposée',
  orientation_effectuee: 'Orientation effectuée',
  en_attente_reponse: 'En attente de réponse',
  suivi_en_cours: 'Suivi en cours',
  cloture: 'Clôturé',
};

export const ProtectionModule: React.FC<ProtectionModuleProps> = ({
  mode,
  protectionCases,
  referrals,
  partners,
  agents,
  currentUser,
  onRefresh,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [selectedCase, setSelectedCase] = useState<ProtectionCase | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Protection Case Form
  const [situationType, setSituationType] = useState<ProtectionSituationType>('Assistance juridique');
  const [urgency, setUrgency] = useState<UrgencyLevel>('eleve');
  const [identifiedNeed, setIdentifiedNeed] = useState('');
  const [competentService, setCompetentService] = useState('');
  const [partnerOrganization, setPartnerOrganization] = useState('');
  const [confidentialNotes, setConfidentialNotes] = useState('');
  const [followUpOfficerId, setFollowUpOfficerId] = useState(currentUser.uid);

  // Partner Form
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('ONG spécialisée');
  const [pCountry, setPCountry] = useState('Côte d’Ivoire');
  const [pRegion, setPRegion] = useState('District d’Abidjan');
  const [pSpecialty, setPSpecialty] = useState('Protection et assistance juridique');
  const [pEmail, setPEmail] = useState('');
  const [pPhone, setPPhone] = useState('');

  const handleCreateProtectionCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (identifiedNeed.trim().length < 4) {
      setFeedback({ type: 'err', text: 'Veuillez décrire le besoin identifié.' });
      return;
    }
    setSubmitting(true);
    try {
      const officer = agents.find((a) => a.uid === followUpOfficerId);
      const res = await createProtectionCase(
        {
          situationType,
          urgency,
          identifiedNeed: identifiedNeed.trim(),
          competentService: competentService.trim() || undefined,
          partnerOrganization: partnerOrganization.trim() || undefined,
          referralDate: new Date().toISOString().slice(0, 10),
          status: 'a_orienter',
          followUpOfficerId: officer?.uid || currentUser.uid,
          followUpOfficerName: officer?.displayName || currentUser.displayName,
          confidentialNotes: confidentialNotes.trim() || undefined,
        },
        currentUser
      );

      if (partnerOrganization.trim()) {
        await createGenericRecord(
          'referrals',
          'ref',
          {
            protectionCaseId: res.id,
            caseReference: res.caseReference,
            partnerName: partnerOrganization.trim(),
            serviceType: competentService.trim() || situationType,
            referralDate: new Date().toISOString().slice(0, 10),
            status: 'orientation_proposee',
          },
          currentUser,
          'CREATION_ORIENTATION_PARTENAIRE',
          res.caseReference
        );
      }

      setIdentifiedNeed('');
      setConfidentialNotes('');
      setShowForm(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: `Dossier confidentiel ${res.caseReference} créé.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur création.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateProtectionStatus = async (pc: ProtectionCase, status: ReferralStatus) => {
    try {
      await updateGenericRecord('protectionCases', pc.id, { status }, currentUser, 'MAJ_STATUT_PROTECTION');
      await onRefresh();
      if (selectedCase?.id === pc.id) setSelectedCase({ ...pc, status });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Mise à jour impossible.' });
    }
  };

  const handleCreatePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createGenericRecord(
        'partners',
        'part',
        {
          name: pName.trim(),
          category: pCategory,
          country: pCountry.trim(),
          region: pRegion.trim() || undefined,
          specialty: pSpecialty.trim(),
          contactEmail: pEmail.trim() || undefined,
          contactPhone: pPhone.trim() || undefined,
          agreementStatus: 'actif',
        },
        currentUser,
        'AJOUT_PARTENAIRE_REFERENCEMENT',
        pName.trim()
      );
      setPName('');
      setPEmail('');
      setPPhone('');
      setShowForm(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Partenaire de référencement enregistré.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erreur création partenaire.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'partners') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Partenaires et structures de référencement</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Répertoire des structures juridiques, sociales, médicales, consulaires et associatives habilitées.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter un partenaire</span>
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleCreatePartner} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
            <h2 className="text-base font-semibold flex items-center gap-2"><Building2 className="w-4 h-4" /><span>Enregistrer une structure partenaire</span></h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input type="text" value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Nom de l’organisation *" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              <input type="text" value={pCategory} onChange={(e) => setPCategory(e.target.value)} placeholder="Catégorie" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              <input type="text" value={pSpecialty} onChange={(e) => setPSpecialty(e.target.value)} placeholder="Spécialité *" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              <input type="text" value={pCountry} onChange={(e) => setPCountry(e.target.value)} placeholder="Pays *" required className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              <input type="email" value={pEmail} onChange={(e) => setPEmail(e.target.value)} placeholder="E-mail de contact" className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
              <input type="text" value={pPhone} onChange={(e) => setPPhone(e.target.value)} placeholder="Téléphone de permanence" className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg">Annuler</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-900 text-white rounded-lg">Enregistrer</button>
            </div>
          </form>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
                <th className="py-3 px-4">Structure partenaire</th>
                <th className="py-3 px-4">Domaine</th>
                <th className="py-3 px-4">Localisation</th>
                <th className="py-3 px-4">Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {partners.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-slate-500">Aucun partenaire enregistré.</td></tr>
              ) : (
                partners.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-medium">{p.name}</td>
                    <td className="py-3 px-4">{p.specialty} ({p.category})</td>
                    <td className="py-3 px-4">{p.region ? `${p.region}, ` : ''}{p.country}</td>
                    <td className="py-3 px-4">{p.contactEmail || p.contactPhone || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <HeartHandshake className="w-6 h-6 text-sky-700" />
            <span>MIGRANT PROTECTION & REFERRAL</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Module confidentiel réservé aux agents habilités. L’observatoire oriente vers les services compétents sans jamais se substituer aux autorités.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-sky-700 text-white rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau dossier d’orientation</span>
        </button>
      </div>

      <div className="p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-start gap-2.5 text-xs text-red-900 dark:text-red-200">
        <Lock className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Accès strictement restreint :</strong> Les données de protection ne sont accessibles qu’à la Direction et aux Responsables protection et référencement.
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

      {showForm && (
        <form onSubmit={handleCreateProtectionCase} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <h2 className="text-base font-semibold">Ouvrir un dossier confidentiel de protection</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1">Type de situation</label>
              <select value={situationType} onChange={(e) => setSituationType(e.target.value as ProtectionSituationType)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                {SITUATION_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Niveau d’urgence</label>
              <select value={urgency} onChange={(e) => setUrgency(e.target.value as UrgencyLevel)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                <option value="faible">Faible</option>
                <option value="moyen">Moyen</option>
                <option value="eleve">Élevé</option>
                <option value="critique">Critique</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Responsable du suivi</label>
              <select value={followUpOfficerId} onChange={(e) => setFollowUpOfficerId(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg">
                {agents.map((a) => <option key={a.uid} value={a.uid}>{a.displayName}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Service compétent</label>
              <input type="text" value={competentService} onChange={(e) => setCompetentService(e.target.value)} placeholder="Assistance juridique / Brigade mineurs..." className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Organisation partenaire d’orientation</label>
              <input
                type="text"
                list="partners-datalist"
                value={partnerOrganization}
                onChange={(e) => setPartnerOrganization(e.target.value)}
                placeholder="Nom de la structure partenaire..."
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
              <datalist id="partners-datalist">
                {partners.map((p) => <option key={p.id} value={p.name} />)}
              </datalist>
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Besoin identifié *</label>
            <textarea rows={2} value={identifiedNeed} onChange={(e) => setIdentifiedNeed(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          </div>
          <div>
            <label className="block font-medium mb-1">Notes confidentielles (strictement protégées)</label>
            <textarea rows={2} value={confidentialNotes} onChange={(e) => setConfidentialNotes(e.target.value)} className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg">Annuler</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium">Créer le dossier</button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase bg-slate-50 dark:bg-slate-950">
              <th className="py-3 px-4">Référence</th>
              <th className="py-3 px-4">Situation & Besoin</th>
              <th className="py-3 px-4">Partenaire</th>
              <th className="py-3 px-4">Urgence</th>
              <th className="py-3 px-4">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {protectionCases.length === 0 ? (
              <tr><td colSpan={5} className="py-10 text-center text-slate-500">Aucun dossier de protection enregistré.</td></tr>
            ) : (
              protectionCases.map((pc) => (
                <tr key={pc.id} onClick={() => setSelectedCase(pc)} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono font-semibold">{pc.caseReference}</td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{pc.situationType}</p>
                    <p className="text-slate-500 line-clamp-1">{pc.identifiedNeed}</p>
                  </td>
                  <td className="py-3 px-4">{pc.partnerOrganization || 'À désigner'}</td>
                  <td className="py-3 px-4 font-semibold">{pc.urgency.toUpperCase()}</td>
                  <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={pc.status}
                      onChange={(e) => handleUpdateProtectionStatus(pc, e.target.value as ReferralStatus)}
                      className="px-2 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      {Object.entries(REFERRAL_STATUS_LABELS).map(([k, l]) => (
                        <option key={k} value={k}>{l}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedCase && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 text-xs">
          <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <p className="font-mono font-semibold text-sky-700 dark:text-sky-400">{selectedCase.caseReference}</p>
              <h3 className="text-sm font-semibold mt-0.5">{selectedCase.situationType}</h3>
              <p className="text-slate-500">
                Suivi : {selectedCase.followUpOfficerName || 'Non assigné'} · Date d’orientation : {selectedCase.referralDate || '—'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCase(null)}
              className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded text-xs"
            >
              Fermer
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <p className="font-semibold text-slate-600 dark:text-slate-300">Besoin identifié</p>
              <p className="mt-1 whitespace-pre-wrap">{selectedCase.identifiedNeed}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-600 dark:text-slate-300">Service compétent & partenaire</p>
              <p className="mt-1">{selectedCase.competentService || '—'} · {selectedCase.partnerOrganization || 'À désigner'}</p>
            </div>
          </div>
          {selectedCase.confidentialNotes && (
            <div className="p-3 bg-red-50/70 dark:bg-red-950/25 border border-red-200 dark:border-red-900 rounded-lg">
              <p className="font-semibold text-red-800 dark:text-red-300">Notes confidentielles (accès protégé)</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-200">{selectedCase.confidentialNotes}</p>
            </div>
          )}
        </div>
      )}

      {referrals.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 text-xs">
          <h3 className="text-sm font-semibold">Orientations transmises ({referrals.length})</h3>
          {referrals.map((ref) => (
            <div key={ref.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span><strong>{ref.caseReference}</strong> → {ref.partnerName} ({ref.serviceType})</span>
              <span className="font-mono text-slate-500">{ref.referralDate} · {REFERRAL_STATUS_LABELS[ref.status]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
