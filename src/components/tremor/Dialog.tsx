import * as DialogPrimitives from '@radix-ui/react-dialog';
import type { ComponentPropsWithoutRef } from 'react';
import { cx } from '../../lib/utils';

export const Dialog = DialogPrimitives.Root;
export const DialogTrigger = DialogPrimitives.Trigger;
export const DialogClose = DialogPrimitives.Close;
export const DialogTitle = DialogPrimitives.Title;
export const DialogDescription = DialogPrimitives.Description;

export function DialogOverlay({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitives.Overlay>) {
  return (
    <DialogPrimitives.Overlay
      className={cx(
        'fixed inset-0 z-[100] overscroll-contain bg-black/50 backdrop-blur-[2px]',
        className
      )}
      {...props}
    />
  );
}

export function DialogContent({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitives.Content>) {
  return (
    <DialogPrimitives.Portal>
      <DialogOverlay />
      <DialogPrimitives.Content
        className={cx(
          'fixed left-1/2 top-1/2 z-[101] flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none',
          'dark:border-slate-800 dark:bg-slate-900',
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitives.Content>
    </DialogPrimitives.Portal>
  );
}
