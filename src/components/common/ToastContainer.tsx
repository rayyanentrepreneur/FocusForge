import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-5 right-4 sm:right-6 z-[70] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        const isSuccess = toast.variant === 'success';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-ff-toast flex items-start gap-3 px-4 py-3 rounded-lg border shadow-sm transition-colors ${
              isError
                ? 'bg-white dark:bg-[#111111] border-neutral-900 dark:border-neutral-200 text-neutral-950 dark:text-white'
                : 'bg-neutral-950 dark:bg-white border-neutral-900 dark:border-neutral-200 text-white dark:text-neutral-950'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {isError ? (
                <AlertCircle className="w-4 h-4 text-neutral-950 dark:text-white" />
              ) : isSuccess ? (
                <CheckCircle2 className="w-4 h-4 text-white dark:text-neutral-950" />
              ) : (
                <Info className="w-4 h-4 text-neutral-300 dark:text-neutral-600" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold leading-snug">{toast.title}</div>
              {toast.description && (
                <div
                  className={`text-[11px] mt-0.5 leading-snug ${
                    isError
                      ? 'text-neutral-600 dark:text-neutral-400'
                      : 'text-neutral-300 dark:text-neutral-600'
                  }`}
                >
                  {toast.description}
                </div>
              )}
              {toast.action && (
                <button
                  onClick={() => {
                    toast.action?.onClick();
                    dismissToast(toast.id);
                  }}
                  className={`mt-1.5 text-[11px] font-semibold underline underline-offset-4 ${
                    isError
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-white dark:text-neutral-950'
                  }`}
                >
                  {toast.action.label}
                </button>
              )}
            </div>

            <button
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className={`p-1 rounded transition-opacity opacity-70 hover:opacity-100 shrink-0 ${
                isError
                  ? 'text-neutral-600 dark:text-neutral-400'
                  : 'text-neutral-300 dark:text-neutral-600'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
