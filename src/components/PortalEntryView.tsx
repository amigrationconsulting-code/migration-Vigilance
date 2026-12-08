import React from 'react';
import { ArrowRight, GraduationCap, ShieldCheck, Sun, Moon } from 'lucide-react';

interface PortalEntryViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSelectTraining: () => void;
  onSelectAdmin: () => void;
}

export const PortalEntryView: React.FC<PortalEntryViewProps> = ({
  darkMode,
  onToggleDarkMode,
  onSelectTraining,
  onSelectAdmin,
}) => {
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Institutional Bar */}
      <header className="w-full bg-white dark:bg-slate-900 border-t-[3px] border-t-[#0C4A6E] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 h-16 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/src/assets/images/observatory_emblem_1796499444977.jpg"
            alt="Logo Migration Vigilance"
            className="h-9 w-9 rounded object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <span className="font-poppins text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white block truncate">
              Migration <span className="text-[#0369A1] dark:text-[#FACC15]">Vigilance</span>
            </span>
            <span className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Prévention des risques migratoires & protection communautaire
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          aria-label={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Dual-Portal Entry Section */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-4xl space-y-8">
          {/* Hero Intro Card */}
          <div className="bg-[#0C4A6E] text-white rounded-2xl p-6 sm:p-8 border border-[#0369A1] shadow-lg flex flex-col md:flex-row items-center gap-6">
            <div className="bg-white rounded-xl p-2 shrink-0 shadow-md">
              <img
                src="/src/assets/images/observatory_emblem_1796499444977.jpg"
                alt="Emblème Migration Vigilance"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-cover"
              />
            </div>
            <div className="text-center md:text-left space-y-2.5 min-w-0">
              <div className="w-12 h-1 bg-[#FACC15] mx-auto md:mx-0" aria-hidden="true" />
              <h1 className="font-poppins text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                Migration <span className="text-[#FACC15]">Vigilance</span>
              </h1>
              <p className="font-opensans text-base sm:text-xl font-semibold text-sky-50 leading-snug max-w-2xl">
                S’équiper pour se protéger contre l’exploitation, l’esclavage moderne et les dangers de la migration irrégulière.
              </p>
              <p className="font-opensans text-xs sm:text-sm text-sky-200 leading-relaxed max-w-2xl">
                Choisissez votre espace pour accéder à la plateforme.
              </p>
            </div>
          </div>

          {/* Two Primary Portals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {/* Option 1: Espace formation */}
            <button
              type="button"
              onClick={onSelectTraining}
              className="group text-left bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 hover:border-[#0369A1] dark:hover:border-[#FACC15] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all shadow-xs hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-sky-50 dark:bg-[#0C4A6E]/50 text-[#0C4A6E] dark:text-[#FACC15] flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-poppins text-xl font-bold text-slate-900 dark:text-white">
                    Espace formation
                  </h2>
                  <p className="font-opensans text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Accès complet aux 18 modules de cours, audios en accent ivoirien, vidéos MP4, guides PDF/Word, exercices pratiques et certificat officiel. Inscription en 1 minute avec accès immédiat pendant 5 jours.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="font-poppins text-sm font-bold text-[#0C4A6E] dark:text-[#FACC15]">
                  Accéder à la formation
                </span>
                <span className="w-9 h-9 rounded-lg bg-[#FACC15] text-[#0C4A6E] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </button>

            {/* Option 2: Espace admin */}
            <button
              type="button"
              onClick={onSelectAdmin}
              className="group text-left bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 hover:border-[#0369A1] dark:hover:border-[#FACC15] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all shadow-xs hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-sky-50 dark:bg-[#0C4A6E]/50 text-[#0C4A6E] dark:text-[#FACC15] flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-poppins text-xl font-bold text-slate-900 dark:text-white">
                    Espace admin
                  </h2>
                  <p className="font-opensans text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tableau de bord analytique des apprenants, gestion des demandes et validations (5e jour), formulaires d’opinion, contenus pédagogiques et dispositif de l’Observatoire. Connexion par Nom & Prénom et code à 6 chiffres.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="font-poppins text-sm font-bold text-[#0C4A6E] dark:text-[#FACC15]">
                  Ouvrir l’espace admin
                </span>
                <span className="w-9 h-9 rounded-lg bg-[#0C4A6E] text-[#FACC15] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-8 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Migration Vigilance · Plateforme d’éducation préventive et d’observation des risques migratoires
      </footer>
    </div>
  );
};
