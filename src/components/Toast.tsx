import type { ToastMessage } from '../types';
import { Icon } from './Icon';

interface ToastStackProps {
  messages: ToastMessage[];
  onDismiss: (id: string) => void;
}

const TONE_STYLE: Record<
  ToastMessage['tone'],
  { wrap: string; icon: 'checkCircle' | 'cancelCircle' | 'activity'; iconColor: string }
> = {
  success: {
    wrap: 'border-emerald-200 bg-white text-slate-900 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-slate-100',
    icon: 'checkCircle',
    iconColor: 'text-emerald-700 dark:text-emerald-400'
  },
  error: {
    wrap: 'border-rose-200 bg-white text-slate-900 dark:border-rose-500/40 dark:bg-slate-900 dark:text-slate-100',
    icon: 'cancelCircle',
    iconColor: 'text-rose-700 dark:text-rose-400'
  },
  info: {
    wrap: 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
    icon: 'activity',
    iconColor: 'text-blue-700 dark:text-blue-400'
  }
};

export function ToastStack({ messages, onDismiss }: ToastStackProps) {
  if (messages.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-[140] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 md:bottom-4"
    >
      {messages.map((msg) => {
        const style = TONE_STYLE[msg.tone];
        return (
          <div
            key={msg.id}
            className={`animate-fade-in pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3 shadow-lg ${style.wrap}`}
          >
            <Icon name={style.icon} size={18} className={`mt-0.5 shrink-0 ${style.iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{msg.title}</p>
              {msg.detail ? (
                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{msg.detail}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(msg.id)}
              aria-label="Tutup notifikasi"
              className="cursor-pointer rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
