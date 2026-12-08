import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

interface ToastRibbonProps {
  message: string | null;
  kind?: 'info' | 'success' | 'error';
  onDismiss?: () => void;
}

export const ToastRibbon: React.FC<ToastRibbonProps> = ({
  message,
  kind = 'info',
  onDismiss,
}) => {
  if (!message) return null;

  const Icon = kind === 'error' ? AlertCircle : kind === 'success' ? CheckCircle2 : Info;
  const styles =
    kind === 'error'
      ? 'bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100'
      : kind === 'success'
        ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
        : 'bg-sky-50 dark:bg-slate-900 border-sky-200 dark:border-slate-700 text-sky-950 dark:text-sky-100';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 top-3 sm:inset-x-auto sm:right-5 sm:top-20 sm:w-[390px] max-w-[calc(100vw-1.5rem)] z-50 pointer-events-none"
    >
      <div
        className={`pointer-events-auto w-full max-w-full overflow-hidden rounded-xl border shadow-lg px-3.5 py-2.5 flex items-start gap-2.5 text-xs leading-relaxed ${styles}`}
      >
        <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="min-w-0 flex-1 break-words font-medium">{message}</p>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fermer la notification"
            className="shrink-0 -mr-1 -mt-0.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
