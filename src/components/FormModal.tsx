import type { ReactNode } from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { Icon } from './Icon';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './tremor/Dialog';

interface FormModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Standard Blueprint V2 FormModal wrapper backed by Tremor Raw Radix Dialog + useBodyScrollLock.
 */
export function FormModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-lg'
}: FormModalProps) {
  useBodyScrollLock(open);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className={maxWidthClass}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <DialogTitle className="text-sm font-semibold text-slate-900 dark:text-white">
              {title}
            </DialogTitle>
            {subtitle ? (
              <DialogDescription className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-300">
                {subtitle}
              </DialogDescription>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Tutup dialog"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="thin-scroll flex-1 overflow-y-auto overscroll-contain p-5">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
