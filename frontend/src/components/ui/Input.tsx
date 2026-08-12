'use client';

import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

const FIELD_BASE =
  'w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-text ' +
  'placeholder:text-text-faint shadow-[var(--shadow-xs)] ' +
  'transition-[border-color,box-shadow] duration-(--duration-fast) ease-out-soft ' +
  'hover:border-border-strong ' +
  'focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary-100 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-inset disabled:text-text-faint';

function FieldFrame({
  label,
  hint,
  error,
  fieldId,
  required,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  error?: string | null;
  fieldId: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 flex items-center gap-1 text-sm font-medium text-text">
          {label}
          {required && (
            <span className="text-error" aria-hidden>
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="mt-1.5 flex items-center gap-1 text-sm text-error">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-3.5 shrink-0">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5M12 16v.3" strokeLinecap="round" />
          </svg>
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="mt-1.5 text-xs leading-4 text-text-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  hint?: string;
  leadingIcon?: ReactNode;
  trailingSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, leadingIcon, trailingSlot, className, id, required, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldFrame label={label} hint={hint} error={error} fieldId={fieldId} required={required}>
      <div className="relative">
        {leadingIcon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint [&>svg]:size-4">
            {leadingIcon}
          </span>
        )}
        <input
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            FIELD_BASE,
            'h-9.5',
            leadingIcon && 'pl-9',
            trailingSlot && 'pr-16',
            error && 'border-error focus:border-error focus:ring-error-surface',
            className,
          )}
          {...props}
        />
        {trailingSlot && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailingSlot}</span>
        )}
      </div>
    </FieldFrame>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string | null;
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, className, id, children, required, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldFrame label={label} hint={hint} error={error} fieldId={fieldId} required={required}>
      <div className="relative">
        <select
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          className={cn(
            FIELD_BASE,
            'h-9.5 cursor-pointer appearance-none pr-9',
            error && 'border-error',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-text-faint"
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </FieldFrame>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string | null;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className, id, required, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldFrame label={label} hint={hint} error={error} fieldId={fieldId} required={required}>
      <textarea
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={error ? true : undefined}
        className={cn(FIELD_BASE, 'min-h-24 py-2 leading-6', error && 'border-error', className)}
        {...props}
      />
    </FieldFrame>
  );
});

/**
 * §26 — search is the entry point on every list page, so it gets its own
 * component: icon, clear affordance, and no floating label eating vertical
 * space in a filter bar.
 */
export function SearchInput({
  value,
  onValueChange,
  placeholder,
  shortcut,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  /** Rendered as a hint only; the shortcut itself is owned by the caller. */
  shortcut?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-faint">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </span>
      <input
        type="search"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(FIELD_BASE, 'h-9.5 pl-9', (value || shortcut) && 'pr-9')}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onValueChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-text-faint transition-colors hover:bg-ink-100 hover:text-text"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-3.5">
            <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      ) : shortcut ? (
        <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-text-faint sm:block">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  );
}

/**
 * §25 — the toolbar above a table. Controls sit on the muted surface so the
 * data below them is the brightest thing on the page.
 */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-4 py-3',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** An applied filter, always removable in one click (§25). */
export function FilterChip({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-secondary-200 bg-secondary-50 py-1 pl-2.5 pr-1 text-xs font-medium text-secondary-800">
      <span className="text-secondary-600">{label}:</span>
      {value}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="flex size-4 items-center justify-center rounded-full text-secondary-600 transition-colors hover:bg-secondary-200 hover:text-secondary-800"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="size-2.5">
          <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
        </svg>
      </button>
    </span>
  );
}
