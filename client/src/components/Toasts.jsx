import { CheckCircle2, AlertCircle, AlertTriangle, X } from 'lucide-react';

export function Toasts({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';

        const containerColors = isError
          ? 'bg-red-950/95 border-red-700/60 text-red-100'
          : isWarning
            ? 'bg-amber-950/95 border-amber-700/60 text-amber-100'
            : 'bg-zinc-800 dark:bg-zinc-800 border-emerald-500/40 text-zinc-100';

        const Icon = isError
          ? AlertCircle
          : isWarning
            ? AlertTriangle
            : CheckCircle2;

        const iconColor = isError
          ? 'text-red-400'
          : isWarning
            ? 'text-amber-400'
            : 'text-emerald-400';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg backdrop-blur-sm transition-all duration-200 ${containerColors}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <p className="text-sm font-medium leading-snug flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-zinc-400 hover:text-white transition-colors shrink-0 p-0.5 rounded"
              aria-label="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
