import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Globe,
  GraduationCap,
  LogIn,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import {
  reconnectLearnerPortal,
  registerLearnerPortal,
  setSavedLearnerToken,
} from '../../services/portalApi';
import { LearnerEnrollment } from '../../types/domain';
import { evaluateLearnerAccess } from '../../utils/learnerAccess';

interface TrainingAuthModalProps {
  open: boolean;
  inlinePage?: boolean;
  initialMode?: 'register' | 'login';
  learnerProfile: LearnerEnrollment | null;
  onClose: () => void;
  onBackToEntry?: () => void;
  onAuthenticatedLearner: (learner: LearnerEnrollment) => void;
  onRefreshLearner: () => Promise<LearnerEnrollment | null>;
  onSignOutLearner?: () => Promise<void> | void;
}

export const TrainingAuthModal: React.FC<TrainingAuthModalProps> = ({
  open,
  inlinePage = false,
  initialMode = 'register',
  learnerProfile,
  onClose,
  onBackToEntry,
  onAuthenticatedLearner,
  onRefreshLearner,
  onSignOutLearner,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // First-time Registration Fields
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [isReturnMigrant, setIsReturnMigrant] = useState<boolean>(false);
  const [livingAbroad, setLivingAbroad] = useState<boolean>(false);
  const [hostCountry, setHostCountry] = useState('');

  // Quick Reconnect Fields (Nom + Prénom seulement; Email only if duplicate names exist)
  const [recLastName, setRecLastName] = useState('');
  const [recFirstName, setRecFirstName] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [needsDisambiguationEmail, setNeedsDisambiguationEmail] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMsg(null);
      setInfoMsg(null);
      setNeedsDisambiguationEmail(false);
    }
  }, [open, initialMode]);

  if (!open && !inlinePage) return null;

  const learnerEval = evaluateLearnerAccess(learnerProfile);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (lastName.trim().length < 2 || firstName.trim().length < 2) {
      setErrorMsg('Veuillez renseigner votre nom et votre prénom.');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 6) {
      setErrorMsg('Veuillez saisir un numéro de téléphone valide.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (country.trim().length < 2) {
      setErrorMsg('Veuillez indiquer votre pays.');
      return;
    }
    if (livingAbroad && hostCountry.trim().length < 2) {
      setErrorMsg('Veuillez préciser le pays dans lequel vous vivez actuellement.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerLearnerPortal({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        country: country.trim(),
        isReturnMigrant,
        livingAbroad,
        hostCountry: livingAbroad ? hostCountry.trim() : '',
      });
      onAuthenticatedLearner(res.learner);
      if (res.recognizedExisting) {
        setInfoMsg('Compte reconnu automatiquement. Bon retour dans votre formation !');
      }
      if (evaluateLearnerAccess(res.learner).hasAccess) {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de valider votre connexion.');
    } finally {
      setLoading(false);
    }
  };

  const handleReconnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedLast = recLastName.trim();
    const trimmedFirst = recFirstName.trim();
    const combinedFull = [trimmedFirst, trimmedLast].filter(Boolean).join(' ').trim();

    if (combinedFull.length < 2) {
      setErrorMsg('Veuillez saisir votre nom et votre prénom (ex. AKA BEUGRE JEAN ou Aka Beugré Jean).');
      return;
    }

    setLoading(true);
    try {
      const res = await reconnectLearnerPortal({
        lastName: trimmedLast || undefined,
        firstName: trimmedFirst || undefined,
        fullName: combinedFull,
        email: needsDisambiguationEmail ? recEmail.trim().toLowerCase() : undefined,
      });
      onAuthenticatedLearner(res.learner);
      if (evaluateLearnerAccess(res.learner).hasAccess) {
        onClose();
      }
    } catch (err) {
      const typed = err as Error & { needsEmail?: boolean };
      if (typed.needsEmail) {
        setNeedsDisambiguationEmail(true);
      }
      setErrorMsg(typed.message || 'Aucun apprenant trouvé avec ce nom et prénom.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogoutClick = async () => {
    setSavedLearnerToken(null);
    if (onSignOutLearner) {
      await onSignOutLearner();
    }
  };

  // Access paused/blocked view when learner exists but trial expired (day > 5) or rejected/removed/suspended
  if (learnerProfile && !learnerEval.hasAccess) {
    const statusMap: Record<
      string,
      { title: string; tone: string; desc: string }
    > = {
      pending: {
        title: 'Période de 5 jours écoulée · Validation administrative requise',
        tone: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100',
        desc: 'Vos 5 jours d’accès automatique après inscription sont arrivés à échéance. À partir du 5e jour, votre demande est validable par l’administration afin de poursuivre les cours.',
      },
      removed: {
        title: 'Accès retiré du programme de formation',
        tone: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100',
        desc: learnerProfile.removalReason
          ? `Motif : ${learnerProfile.removalReason}`
          : 'Votre inscription a été retirée par l’administration.',
      },
      suspended: {
        title: 'Accès temporairement suspendu',
        tone: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100',
        desc: learnerProfile.removalReason
          ? `Motif : ${learnerProfile.removalReason}`
          : 'Votre compte apprenant est temporairement suspendu.',
      },
      rejected: {
        title: 'Demande d’inscription annulée / non validée',
        tone: 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100',
        desc: learnerProfile.removalReason
          ? `Précision : ${learnerProfile.removalReason}`
          : 'Votre demande n’a pas été retenue par l’administration.',
      },
    };
    const info = statusMap[learnerProfile.status] || statusMap.pending;

    const statusCard = (
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden my-4">
        <div className="px-5 py-4 bg-[#0C4A6E] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-white rounded p-0.5 shrink-0">
              <img
                src="/src/assets/images/observatory_emblem_1796499444977.jpg"
                alt="Logo Migration Vigilance"
                className="h-8 w-8 rounded object-cover"
              />
            </div>
            <h2 className="font-poppins text-sm sm:text-base font-bold truncate">
              Statut de votre inscription
            </h2>
          </div>
          {!inlinePage && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5 font-opensans">
          <div className={`p-4 rounded-xl border space-y-2 ${info.tone}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-poppins font-bold text-sm">{info.title}</span>
              {learnerProfile.status === 'pending' ? (
                <Clock className="w-5 h-5 shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 shrink-0" />
              )}
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">{info.desc}</p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
            <p>
              <span className="font-semibold">Apprenant :</span> {learnerProfile.fullName}
            </p>
            <p>
              <span className="font-semibold">E-mail :</span> {learnerProfile.email}
            </p>
            <p>
              <span className="font-semibold">Téléphone :</span> {learnerProfile.phone}
            </p>
            <p>
              <span className="font-semibold">Pays :</span> {learnerProfile.country}
              {learnerProfile.livingAbroad && learnerProfile.hostCountry
                ? ` · Vit actuellement en : ${learnerProfile.hostCountry}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                const refreshed = await onRefreshLearner();
                setLoading(false);
                if (evaluateLearnerAccess(refreshed).hasAccess) {
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-poppins font-semibold bg-[#0C4A6E] text-white rounded-lg hover:bg-[#093854] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#FACC15] ${loading ? 'animate-spin' : ''}`} />
              <span>Vérifier ma validation</span>
            </button>

            <div className="flex items-center gap-2">
              {onBackToEntry && (
                <button
                  type="button"
                  onClick={onBackToEntry}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-poppins font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Accueil</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleLogoutClick()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-poppins font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );

    return inlinePage ? (
      <div className="min-h-screen w-full overflow-y-auto bg-slate-50 dark:bg-slate-950 flex items-start sm:items-center justify-center p-4">
        {statusCard}
      </div>
    ) : (
      <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-950/65 backdrop-blur-xs">
        <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-4">
          {statusCard}
        </div>
      </div>
    );
  }

  const formCard = (
    <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-3">
      {/* Header */}
      <div className="px-5 py-4 bg-[#0C4A6E] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="bg-white rounded p-0.5 shrink-0">
            <img
              src="/src/assets/images/observatory_emblem_1796499444977.jpg"
              alt="Logo Migration Vigilance"
              className="h-9 w-9 rounded object-cover"
            />
          </div>
          <div className="min-w-0">
            <h2 className="font-poppins text-sm sm:text-base font-bold truncate flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-[#FACC15] shrink-0" />
              <span>Espace Formation · Migration Vigilance</span>
            </h2>
            <p className="text-[11px] text-sky-200 truncate">
              Inscription unique (Nom & Prénom sauvegardés) · Accès 5 jours
            </p>
          </div>
        </div>
        {onBackToEntry && inlinePage ? (
          <button
            type="button"
            onClick={onBackToEntry}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-poppins font-semibold shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Retour</span>
          </button>
        ) : !inlinePage ? (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        ) : null}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-poppins">
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`py-3 px-2 font-semibold transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
            mode === 'register'
              ? 'border-[#0C4A6E] dark:border-[#FACC15] text-[#0C4A6E] dark:text-[#FACC15] bg-white dark:bg-slate-900'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-[#0C4A6E]'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5 shrink-0" />
          <span>Première connexion</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`py-3 px-2 font-semibold transition-colors border-b-2 flex items-center justify-center gap-1.5 ${
            mode === 'login'
              ? 'border-[#0C4A6E] dark:border-[#FACC15] text-[#0C4A6E] dark:text-[#FACC15] bg-white dark:bg-slate-900'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-[#0C4A6E]'
          }`}
        >
          <LogIn className="w-3.5 h-3.5 shrink-0" />
          <span>Déjà inscrit (Nom & Prénom)</span>
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-4 font-opensans">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode === 'register' ? (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Nom <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ex. Koné"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Prénom <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ex. Aminata"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Numéro de téléphone <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Adresse e-mail <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nom@exemple.com"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                Pays <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Ex. Côte d’Ivoire, Mali, Sénégal, Burkina Faso..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                />
              </div>
            </div>

            {/* Migration Profile Questions for Analytics Database */}
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
              <p className="text-xs font-poppins font-bold text-[#0C4A6E] dark:text-[#FACC15]">
                Profil migratoire (suivi et statistiques du programme)
              </p>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Êtes-vous un(e) migrant(e) de retour ?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsReturnMigrant(true)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      isReturnMigrant
                        ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsReturnMigrant(false)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      !isReturnMigrant
                        ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Non
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Êtes-vous un(e) migrant(e) vivant hors de votre pays ?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setLivingAbroad(true)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      livingAbroad
                        ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLivingAbroad(false);
                      setHostCountry('');
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      !livingAbroad
                        ? 'bg-[#0C4A6E] text-white border-[#0C4A6E]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Non
                  </button>
                </div>
              </div>

              {livingAbroad && (
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Préciser le pays où vous vivez actuellement <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={hostCountry}
                    onChange={(e) => setHostCountry(e.target.value)}
                    placeholder="Ex. France, Italie, Tunisie, Canada..."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                  />
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Dès votre inscription, votre Nom et votre Prénom sont enregistrés pour vous permettre de vous reconnecter librement (majuscules, minuscules ou accents). Accès automatique de 5 jours, puis validation admin au 5e jour.
            </p>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-lg text-sm font-poppins font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4 text-[#FACC15]" />
              <span>{loading ? 'Validation...' : 'Valider et accéder à la formation'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleReconnectSubmit} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Si vous êtes déjà inscrit(e), saisissez votre Nom et Prénom (toute écriture acceptée : ex. « AKA BEUGRE JEAN », « Aka Beugré Jean » ou « aka beugre jean »).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Nom (ou Nom & Prénom complet) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={recLastName}
                  onChange={(e) => setRecLastName(e.target.value)}
                  placeholder="Ex. Aka ou AKA BEUGRE JEAN"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Prénom
                </label>
                <input
                  type="text"
                  value={recFirstName}
                  onChange={(e) => setRecFirstName(e.target.value)}
                  placeholder="Ex. Beugré Jean"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                />
              </div>
            </div>

            {needsDisambiguationEmail && (
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Adresse e-mail (confirmation requise en cas d’homonyme) <span className="text-red-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  placeholder="nom@exemple.com"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-lg text-sm font-poppins font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <LogIn className="w-4 h-4 text-[#FACC15]" />
              <span>{loading ? 'Recherche...' : 'Me reconnecter à la formation'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );

  if (inlinePage) {
    return (
      <div className="min-h-screen w-full max-w-full overflow-y-auto overflow-x-clip bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-start sm:justify-center p-3 sm:p-6">
        {formCard}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-950/70 backdrop-blur-xs">
      <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-4">
        {formCard}
      </div>
    </div>
  );
};
