import clsx, { type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cx(...args: ClassValue[]): string {
  return twMerge(clsx(...args));
}

export const focusInput = [
  'focus:ring-2',
  'focus:ring-blue-200 dark:focus:ring-blue-700/40',
  'focus:border-blue-500 dark:focus:border-blue-500'
];

export const focusRing = [
  'outline outline-offset-2 outline-0 focus-visible:outline-2',
  'outline-blue-500 dark:outline-blue-500'
];

export const hasErrorInput = [
  'ring-2',
  'border-rose-500 dark:border-rose-600',
  'ring-rose-200 dark:ring-rose-700/30'
];
