import React from 'react';
import { Award, CheckCircle2, FileDown, ShieldCheck, X } from 'lucide-react';
import { LearnerEnrollment } from '../../types/domain';
import { exportTrainingCertificatePdf } from '../../services/pdfService';

interface TrainingCompletionModalProps {
  open: boolean;
  learner: LearnerEnrollment;
  onClose: () => void;
}

export const TrainingCompletionModal: React.FC<TrainingCompletionModalProps> = ({
  open,
  learner,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mv-completion-title"
      className="fixed inset-0 z-[65] overflow-y-auto overscroll-contain bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-5">
        <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-3">
          {/* Celebratory Top Band */}
          <div className="bg-[#0C4A6E] text-white p-6 text-center relative space-y-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-sky-200 hover:bg-white/10 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-16 h-16 mx-auto rounded-full bg-[#FACC15] text-[#0C4A6E] flex items-center justify-center shadow-lg">
              <Award className="w-9 h-9" />
            </div>

            <h2 id="mv-completion-title" className="mv-subtitle font-poppins text-xl sm:text-2xl font-extrabold text-white">
              Félicitations, {learner.fullName} !
            </h2>
            <p className="mv-body font-opensans text-sky-100 max-w-md mx-auto leading-relaxed">
              Vous avez achevé les 18 modules du parcours complet <strong>Migration Vigilance</strong>. Vous êtes désormais outillé(e) pour protéger votre entourage et vérifier toute proposition migratoire.
            </p>
          </div>

          <div className="p-6 space-y-5 font-opensans">
            {/* Earned Badge */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#0C4A6E] border-2 border-[#FACC15] text-[#FACC15] flex items-center justify-center shrink-0 shadow-sm">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <p className="mv-eyebrow font-poppins text-xs font-bold uppercase tracking-wider text-[#0369A1] dark:text-[#FACC15]">
                  Badge officiel obtenu
                </p>
                <p className="mv-subtitle font-poppins font-bold text-slate-900 dark:text-white">
                  Sentinelle de la Vigilance Migratoire
                </p>
                <p className="mv-caption text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  18 / 18 modules validés · 5 séquences complètes
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-slate-700 dark:text-slate-300 space-y-1.5">
              <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Certificat classique format paysage (A4) prêt</span>
              </p>
              <p className="mv-body">
                Titulaire : <strong>{learner.fullName}</strong>
                {learner.country ? ` · ${learner.country}` : ''}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => exportTrainingCertificatePdf(learner)}
                className="flex-1 py-3 px-4 bg-[#0C4A6E] hover:bg-[#093854] text-white rounded-xl text-sm font-poppins font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <FileDown className="w-4 h-4 text-[#FACC15] shrink-0" />
                <span>Télécharger mon certificat (PDF paysage)</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-3 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-xl text-sm font-poppins font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Continuer la révision
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
