import React, { useState } from 'react';
import {
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  loginAdminWithCodePortal,
  submitAdminAccessRequestPortal,
} from '../services/portalApi';
import { AdminAccessRequest } from '../types/domain';

interface LoginViewProps {
  deniedReason?: string;
  unverifiedUserEmail?: string | null;
  onRefreshSession: () => Promise<void>;
  onAdminCodeAuthenticated?: (admin: AdminAccessRequest) => Promise<void> | void;
  onBackToEntry?: () => void;
  onOpenTraining?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  deniedReason,
  unverifiedUserEmail,
  onRefreshSession,
  onAdminCodeAuthenticated,
  onBackToEntry,
  onOpenTraining,
}) => {
  const [tab, setTab] = useState<'login' | 'request'>('login');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // 6-digit code login fields (Nom & Prénom OR E-mail)
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [accessCode6, setAccessCode6] = useState('');
  const [showCode6, setShowCode6] = useState(true);

  // Admin Access Request fields (Nom, Prénom, E-mail, Téléphone, Pays)
  const [reqLastName, setReqLastName] = useState('');
  const [reqFirstName, setReqFirstName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqCountry, setReqCountry] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState<AdminAccessRequest | null>(null);

  const handleCodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanCode = accessCode6.replace(/\D/g, '').slice(0, 6);
    if (!loginIdentifier.trim() || loginIdentifier.trim().length < 3) {
      setErrorMsg('Veuillez saisir votre nom et prénom (ou votre e-mail) administrateur.');
      return;
    }
    if (cleanCode.length !== 6) {
      setErrorMsg('Veuillez saisir votre code d’accès à 6 chiffres.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginAdminWithCodePortal({
        identifier: loginIdentifier.trim(),
        email: loginIdentifier.includes('@') ? loginIdentifier.trim().toLowerCase() : undefined,
        code: cleanCode,
      });
      if (onAdminCodeAuthenticated) {
        await onAdminCodeAuthenticated(res.admin);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Code à 6 chiffres, nom ou e-mail invalide.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (reqLastName.trim().length < 2 || reqFirstName.trim().length < 2) {
      setErrorMsg('Veuillez indiquer votre nom et votre prénom.');
      return;
    }
    if (!reqEmail.trim() || !reqEmail.includes('@')) {
      setErrorMsg('Veuillez indiquer une adresse e-mail valide.');
      return;
    }
    if (reqPhone.replace(/\D/g, '').length < 6) {
      setErrorMsg('Veuillez indiquer un numéro de téléphone valide.');
      return;
    }
    if (reqCountry.trim().length < 2) {
      setErrorMsg('Veuillez indiquer votre pays.');
      return;
    }

    setLoading(true);
    try {
      const request = await submitAdminAccessRequestPortal({
        lastName: reqLastName.trim(),
        firstName: reqFirstName.trim(),
        email: reqEmail.trim().toLowerCase(),
        phone: reqPhone.trim(),
        country: reqCountry.trim(),
      });
      setSubmittedRequest(request);
      setInfoMsg(
        'Votre demande d’accès administrateur a été transmise. Une fois approuvée par un administrateur, vous recevrez votre code de connexion à 6 chiffres.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’enregistrer votre demande.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Échec de connexion Google.';
      setErrorMsg(
        msg.includes('popup-closed')
          ? 'Fenêtre de connexion fermée avant validation.'
          : `Connexion impossible : ${msg}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg('Un nouvel e-mail de vérification vient d’être envoyé.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Échec d’envoi de l’e-mail de vérification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="w-full bg-white dark:bg-slate-900 border-t-[3px] border-t-[#0C4A6E] border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 h-14 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/src/assets/images/observatory_emblem_1796499444977.jpg"
            alt="Logo Migration Vigilance"
            className="h-8 w-8 rounded object-cover shrink-0 border border-slate-200"
          />
          <span className="font-poppins text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
            Migration <span className="text-[#0369A1] dark:text-[#FACC15]">Vigilance</span>
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenTraining && (
            <button
              type="button"
              onClick={onOpenTraining}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-poppins font-semibold transition-colors whitespace-nowrap"
            >
              <span>Espace formation</span>
            </button>
          )}
          {onBackToEntry && (
            <button
              type="button"
              onClick={onBackToEntry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0C4A6E] text-white hover:bg-[#093854] text-xs font-poppins font-semibold transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              <span>Accueil plateforme</span>
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 grid lg:grid-cols-12">
        {/* Left Institutional Context Column */}
        <div className="lg:col-span-5 relative hidden lg:flex flex-col justify-between p-10 bg-[#0C4A6E] text-white overflow-hidden">
          <img
            src="/assets/aistudio/istockphoto-2194739313-612x612_5a25973e.jpg"
            alt="Observatoire Migration Vigilance — Drapeaux et consulats officiels"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#072B42] via-[#0C4A6E]/85 to-[#0C4A6E]/70" />

          <div className="relative z-10 flex items-center gap-4">
            <div className="rounded-lg bg-white p-1.5 shrink-0">
              <img
                src="/src/assets/images/observatory_emblem_1796499444977.jpg"
                alt="Logo Migration Vigilance"
                className="h-12 w-12 rounded object-cover"
              />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight text-white">
                MIGRATION <span className="text-[#FACC15]">VIGILANCE</span>
              </p>
              <p className="text-xs text-sky-200">Administration, Suivi & Observatoire</p>
            </div>
          </div>

          <div className="relative z-10 max-w-lg space-y-5">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white">
              Espace d’administration et de pilotage
            </h1>
            <p className="text-sm text-sky-100 leading-relaxed">
              Consultez l’analytique des apprenants (migrants de retour, diaspora, pays), validez les demandes au 5e jour, publiez des formulaires d’opinion et pilotez le dispositif de l’Observatoire.
            </p>
            <div className="pt-4 border-t border-[#0369A1]/80 grid grid-cols-2 gap-4 text-xs text-sky-100">
              <div>
                <p className="font-semibold text-[#FACC15]">Approbation préalable</p>
                <p className="mt-1 text-sky-200">Chaque nouvel admin est validé avant réception de son code</p>
              </div>
              <div>
                <p className="font-semibold text-[#FACC15]">Nom & Prénom ou E-mail</p>
                <p className="mt-1 text-sky-200">Connexion par Nom & Prénom (majuscules ou minuscules) + code 6 chiffres</p>
              </div>
            </div>
          </div>

          <p className="relative z-10 text-xs text-sky-200">
            Migration Vigilance · Accès administrateur sécurisé
          </p>
        </div>

        {/* Right Authentication & Access Request Column */}
        <div className="lg:col-span-7 flex items-center justify-center p-4 sm:p-10">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 pt-6 pb-4 space-y-1.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-[#0369A1] dark:text-[#FACC15] text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Espace Admin · Accès restreint</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {tab === 'login' ? 'Connexion Administrateur' : 'Demander un accès Administrateur'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {tab === 'login'
                  ? 'Connectez-vous avec votre Nom et Prénom (ou e-mail) et votre code à 6 chiffres, ou avec votre compte Google habilité.'
                  : 'Votre demande doit d’abord être approuvée par l’administration avant de recevoir votre code à 6 chiffres.'}
              </p>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-poppins">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`py-3 px-2 font-semibold border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
                  tab === 'login'
                    ? 'border-[#0C4A6E] dark:border-[#FACC15] text-[#0C4A6E] dark:text-[#FACC15] bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>J’ai un code à 6 chiffres</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('request');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`py-3 px-2 font-semibold border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
                  tab === 'request'
                    ? 'border-[#0C4A6E] dark:border-[#FACC15] text-[#0C4A6E] dark:text-[#FACC15] bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Demander un accès</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              {deniedReason && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{deniedReason}</span>
                  </div>
                  {unverifiedUserEmail && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={loading}
                        className="px-2.5 py-1 bg-red-700 text-white rounded text-xs font-medium hover:bg-red-800"
                      >
                        Renvoyer l’e-mail de vérification
                      </button>
                      <button
                        type="button"
                        onClick={onRefreshSession}
                        disabled={loading}
                        className="px-2.5 py-1 border border-red-300 dark:border-red-700 rounded text-xs font-medium"
                      >
                        J’ai vérifié mon e-mail
                      </button>
                    </div>
                  )}
                  {auth.currentUser && (
                    <button
                      type="button"
                      onClick={() => signOut(auth)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium underline pt-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Changer de compte Google
                    </button>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {tab === 'login' ? (
                <div className="space-y-4">
                  <form onSubmit={handleCodeLogin} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Nom & Prénom ou Adresse e-mail <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="Ex. Aka Beugré Jean ou admin@exemple.com"
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Majuscules, minuscules ou accents acceptés (ex. AKA BEUGRE JEAN, aka beugré jean).
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Code d’accès à 6 chiffres <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type={showCode6 ? 'text' : 'password'}
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={accessCode6}
                          onChange={(e) => setAccessCode6(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full pl-9 pr-10 py-2 text-sm font-mono tracking-[0.35em] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCode6((v) => !v)}
                          aria-label={showCode6 ? 'Masquer le code' : 'Afficher le code'}
                          className="absolute right-2.5 top-2 p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                        >
                          {showCode6 ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-lg text-sm font-poppins font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                      <span>{loading ? 'Vérification...' : 'Connexion avec le code'}</span>
                      <ArrowRight className="w-4 h-4 text-[#FACC15]" />
                    </button>
                  </form>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                    <span className="px-3 text-[11px] text-slate-400">ou super-administrateur Google</span>
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="w-full py-2.5 px-4 border border-[#0369A1] bg-[#0369A1] hover:bg-[#025583] text-white rounded-lg text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <span>Connexion Google (Administrateurs principaux)</span>
                    <ArrowRight className="w-4 h-4 text-[#FACC15]" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRequestAccess} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Nom <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={reqLastName}
                        onChange={(e) => setReqLastName(e.target.value)}
                        placeholder="Ex. Kouassi"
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
                        value={reqFirstName}
                        onChange={(e) => setReqFirstName(e.target.value)}
                        placeholder="Ex. Jean-Marc"
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Adresse e-mail <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="email"
                          required
                          value={reqEmail}
                          onChange={(e) => setReqEmail(e.target.value)}
                          placeholder="nom@organisation.org"
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Numéro de téléphone <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="tel"
                          required
                          value={reqPhone}
                          onChange={(e) => setReqPhone(e.target.value)}
                          placeholder="+225 07 00 00 00 00"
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
                        value={reqCountry}
                        onChange={(e) => setReqCountry(e.target.value)}
                        placeholder="Ex. Côte d’Ivoire"
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0369A1]"
                      />
                    </div>
                  </div>

                  {submittedRequest && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-200">
                      Statut actuel pour <strong>{submittedRequest.fullName}</strong> : En attente d’approbation. Votre nom et prénom sont enregistrés ; dès validation, connectez-vous avec votre code à 6 chiffres.
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-lg text-sm font-poppins font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <UserPlus className="w-4 h-4 text-[#FACC15]" />
                    <span>{loading ? 'Envoi...' : 'Soumettre la demande d’accès admin'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
