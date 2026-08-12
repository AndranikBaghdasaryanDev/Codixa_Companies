'use client';

import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

// ── Surfaces (§32) ───────────────────────────────────────────────────────────

/**
 * A card is a container for *grouped* information. Sections that are simply
 * "the next thing on the page" use `SectionHeader` on the bare canvas instead —
 * wrapping everything in a card is what made the old layout read as one slab.
 */
export function Card({
  className,
  children,
  as: Tag = 'div',
  interactive,
}: {
  className?: string;
  children: ReactNode;
  as?: 'div' | 'section' | 'article' | 'li';
  interactive?: boolean;
}) {
  return (
    <Tag
      className={cn(
        'rounded-[var(--radius-card)] border border-border bg-surface shadow-[var(--shadow-card)]',
        interactive &&
          'transition-[box-shadow,border-color,transform] duration-[var(--duration-normal)] [transition-timing-function:var(--ease-out-soft)] hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-raised)]',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-label font-semibold uppercase text-text-faint">{eyebrow}</p>
        )}
        <h2 className="truncate text-section font-semibold text-text">{title}</h2>
        {description && <p className="mt-1 text-sm leading-5 text-text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/**
 * A plain page section: a heading that sits on the canvas with its content
 * below it. No border, no shadow — hierarchy comes from type and space (§34).
 */
export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-3 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-section font-semibold text-text">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// ── Badge (§18, §42) ─────────────────────────────────────────────────────────

export type Tone =
  | 'neutral'
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'warning'
  | 'error'
  | 'success'
  | 'info'
  | 'outline';

const TONES: Record<Tone, string> = {
  neutral: 'bg-ink-100 text-ink-700 ring-ink-200',
  primary: 'bg-primary-50 text-primary-800 ring-primary-200',
  success: 'bg-success-surface text-primary-800 ring-success-border',
  secondary: 'bg-secondary-50 text-secondary-800 ring-secondary-200',
  info: 'bg-info-surface text-secondary-800 ring-info-border',
  accent: 'bg-accent-50 text-accent-700 ring-accent-200',
  warning: 'bg-warning-surface text-warning ring-warning-border',
  error: 'bg-error-surface text-error ring-error-border',
  outline: 'bg-surface text-text-muted ring-border-strong',
};

export function Badge({
  tone = 'neutral',
  children,
  title,
  dot,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
  /** A shape cue, so status is never carried by colour alone (§55). */
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        'ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

/**
 * Category badges exist to make a long table scannable, so two different
 * categories must not share a tint. The tone is derived from the name, which
 * keeps it stable across pages and pagination without a hand-kept mapping.
 */
const CATEGORY_TONES: Tone[] = ['secondary', 'primary', 'accent', 'neutral', 'info'];

export function categoryTone(name: string): Tone {
  const hash = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return CATEGORY_TONES[hash % CATEGORY_TONES.length]!;
}

export function CategoryBadge({ name, title }: { name: string; title?: string }) {
  return (
    <Badge tone={categoryTone(name)} title={title}>
      {name}
    </Badge>
  );
}

/** Status uses a fixed semantic mapping plus a dot, never colour alone. */
export function StatusBadge({ status }: { status: string }) {
  const tone: Tone =
    status === 'active' || status === 'verified' || status === 'complete'
      ? 'success'
      : status === 'candidate' || status === 'invited' || status === 'pending'
        ? 'warning'
        : status === 'archived' || status === 'disabled'
          ? 'neutral'
          : 'info';

  return (
    <Badge tone={tone} dot>
      {status.replace(/_/g, ' ')}
    </Badge>
  );
}

// ── Metrics (§15) ────────────────────────────────────────────────────────────

type StatAccent = 'primary' | 'secondary' | 'accent' | 'neutral';

const STAT_ACCENTS: Record<StatAccent, string> = {
  primary: 'bg-primary-50 text-primary-700',
  secondary: 'bg-secondary-50 text-secondary-700',
  accent: 'bg-accent-50 text-accent-700',
  neutral: 'bg-ink-100 text-ink-700',
};

/**
 * One number, one label, one icon. The accent differentiates the *category* of
 * the metric — it is not decoration, and it is why four stat cards in a row no
 * longer read as one green block.
 */
export function StatCard({
  label,
  value,
  icon,
  accent = 'primary',
  hint,
  pending,
  footer,
}: {
  label: string;
  value?: number | string;
  icon?: ReactNode;
  accent?: StatAccent;
  hint?: string;
  /** The subsystem does not exist yet — a zero here would be a lie (§24). */
  pending?: boolean;
  footer?: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-[box-shadow,border-color] duration-[var(--duration-normal)] group-hover:border-border-strong group-hover:shadow-[var(--shadow-raised)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-text-muted">{label}</p>
        {icon && (
          <span
            aria-hidden
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
              STAT_ACCENTS[accent],
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <div>
        {pending ? (
          <p className="text-sm text-text-faint">{hint ?? 'Not available yet'}</p>
        ) : value === undefined ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <p className="text-metric font-semibold tnum text-text">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
        )}
        {footer && !pending && <div className="mt-1.5 text-xs text-text-faint">{footer}</div>}
      </div>
    </div>
  );
}

// ── States (§44, §45, §46) ───────────────────────────────────────────────────

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton h-4 w-full', className)} />;
}

export function TableSkeleton({ rows = 8, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y divide-border" aria-hidden>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="size-9 shrink-0 rounded-[var(--radius-md)]" />
          {Array.from({ length: columns - 1 }).map((__, colIndex) => (
            <Skeleton key={colIndex} className={colIndex === 0 ? 'w-1/4' : 'w-1/6'} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-3 p-5', className)} aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-9 shrink-0 rounded-[var(--radius-md)]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

const SEARCH_ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-6">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
  </svg>
);

/** Every empty state says what is missing, why, and what to do next (§45). */
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-surface-brand text-secondary ring-1 ring-secondary-100">
        {icon ?? SEARCH_ICON}
      </div>
      <h3 className="text-section font-semibold text-text">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-text-muted">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Users see what failed and how to recover — never a status code (§46). */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-error-surface text-error ring-1 ring-error-border">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-6">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7.5v5.5M12 16.2v.3" strokeLinecap="round" />
        </svg>
      </div>
      <h3 className="text-section font-semibold text-text">Something went wrong</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-text-muted">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-5 inline-flex h-9 items-center rounded-[var(--radius-control)] border border-border bg-surface px-4 text-sm font-medium transition-colors hover:bg-surface-muted"
        >
          Try again
        </button>
      )}
    </div>
  );
}

// ── Company identity ─────────────────────────────────────────────────────────

/**
 * Renders the company's real logo when one was discovered, and a deterministic
 * monogram otherwise. Roughly a fifth of the dataset has a reachable website,
 * so the fallback is the common case, not an edge case — the same company
 * always gets the same tint, which keeps long lists scannable.
 *
 * `onError` covers logos that stop resolving later: a broken image icon would
 * look worse than the monogram it replaced.
 */
const MONOGRAM_TINTS = [
  'bg-primary-50 text-primary-800',
  'bg-secondary-50 text-secondary-800',
  'bg-accent-50 text-accent-700',
  'bg-mint-200 text-primary-800',
  'bg-ink-100 text-ink-700',
];

export function CompanyAvatar({
  name,
  logo,
  size = 36,
  className,
}: {
  name: string;
  logo?: string | null;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  const hash = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);

  if (logo && !failed) {
    return (
      <span
        style={{ width: size, height: size }}
        className={cn(
          'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-border bg-white',
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logo}
          alt={`${name} logo`}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-contain p-0.5"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.34) }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] font-semibold',
        MONOGRAM_TINTS[hash % MONOGRAM_TINTS.length],
        className,
      )}
    >
      {initials || '—'}
    </span>
  );
}

/** The same treatment for people, so users and companies stay distinguishable. */
export function UserAvatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  const hash = [...name].reduce((acc, char) => acc + char.charCodeAt(0), 0);

  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        MONOGRAM_TINTS[hash % MONOGRAM_TINTS.length],
      )}
    >
      {initials || '?'}
    </span>
  );
}

// ── Data table shell (§16, §36) ──────────────────────────────────────────────

/**
 * The table sits on its own surface with a muted header strip, so it separates
 * from the page background without needing a grid of borders.
 */
export function TableShell({ children }: { children: ReactNode }) {
  return (
    <div className="scroll-slim overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}

export function Th({
  children,
  className,
  align = 'left',
}: {
  children?: ReactNode;
  className?: string;
  align?: 'left' | 'right';
}) {
  return (
    <th
      scope="col"
      className={cn(
        'bg-surface-muted px-5 py-2.5 text-label font-semibold uppercase text-text-faint',
        align === 'right' ? 'text-right' : 'text-left',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Tr({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <tr
      className={cn(
        'transition-colors duration-[var(--duration-fast)] hover:bg-surface-muted',
        className,
      )}
    >
      {children}
    </tr>
  );
}

export function Td({
  children,
  className,
  align = 'left',
}: {
  children?: ReactNode;
  className?: string;
  align?: 'left' | 'right';
}) {
  return (
    <td className={cn('px-5 py-3', align === 'right' && 'text-right', className)}>{children}</td>
  );
}

/** The neutral dash used everywhere a value is genuinely absent. */
export function Empty() {
  return <span className="text-text-faint">—</span>;
}
