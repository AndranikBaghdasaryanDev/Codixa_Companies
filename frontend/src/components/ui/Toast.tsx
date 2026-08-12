'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

/**
 * §47 — confirmation of a completed action, and nothing else. Toasts are short,
 * they never carry the only copy of an error a form could show inline, and they
 * live in an `aria-live` region so the confirmation is not sighted-only.
 */
type ToastTone = 'success' | 'error' | 'info';

interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE_STYLES: Record<ToastTone, { frame: string; icon: ReactNode }> = {
  success: {
    frame: 'border-success-border bg-success-surface text-primary-800',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
        <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  error: {
    frame: 'border-error-border bg-error-surface text-error',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5M12 16v.3" strokeLinecap="round" />
      </svg>
    ),
  },
  info: {
    frame: 'border-info-border bg-info-surface text-secondary-800',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5.5M12 7.7v.3" strokeLinecap="round" />
      </svg>
    ),
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-2), { id, tone, message }]);
      // Errors stay a little longer: they are more likely to be worth reading.
      window.setTimeout(() => dismiss(id), tone === 'error' ? 6_000 : 4_000);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'animate-slide-in-right pointer-events-auto flex items-start gap-2.5 rounded-[var(--radius-md)] border px-3.5 py-3',
              'text-sm font-medium shadow-[var(--shadow-raised)]',
              TONE_STYLES[toast.tone].frame,
            )}
          >
            <span aria-hidden className="mt-0.5 shrink-0">
              {TONE_STYLES[toast.tone].icon}
            </span>
            <p className="min-w-0 flex-1 leading-5">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="-mr-1 shrink-0 rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="size-3.5">
                <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Returns a no-op API outside the provider rather than throwing: a missing
 * toast must never be the reason a mutation handler crashes.
 */
export function useToast(): ToastApi {
  return (
    useContext(ToastContext) ?? {
      success: () => {},
      error: () => {},
      info: () => {},
    }
  );
}
