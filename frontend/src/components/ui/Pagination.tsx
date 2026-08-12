'use client';

import { cn } from '@/lib/cn';

interface Props {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}

/**
 * Renders at most 7 slots regardless of page count, so 758 pages of companies
 * do not produce 758 buttons.
 */
function pageWindow(page: number, totalPages: number): Array<number | '…'> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, '…', totalPages];
  if (page >= totalPages - 3) {
    return [1, '…', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, '…', page - 1, page, page + 1, '…', totalPages];
}

export function Pagination({ page, totalPages, total, limit, onPageChange }: Props) {
  if (total === 0) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted px-5 py-3"
    >
      <p className="text-sm text-text-muted">
        <span className="font-medium text-text">{from.toLocaleString()}</span>–
        <span className="font-medium text-text">{to.toLocaleString()}</span> of{' '}
        <span className="font-medium text-text">{total.toLocaleString()}</span>
      </p>

      <div className="flex items-center gap-1">
        <PageButton disabled={page <= 1} onClick={() => onPageChange(page - 1)} label="Previous page">
          ‹
        </PageButton>

        {pageWindow(page, totalPages).map((slot, index) =>
          slot === '…' ? (
            <span key={`gap-${index}`} className="px-2 text-sm text-text-faint">
              …
            </span>
          ) : (
            <PageButton
              key={slot}
              active={slot === page}
              onClick={() => onPageChange(slot)}
              label={`Page ${slot}`}
            >
              {slot}
            </PageButton>
          ),
        )}

        <PageButton
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          label="Next page"
        >
          ›
        </PageButton>
      </div>
    </nav>
  );
}

function PageButton({ children, onClick, disabled, active, label }: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'min-w-8 rounded-[var(--radius-control)] px-2.5 py-1.5 text-sm font-medium transition-colors duration-(--duration-fast)',
        active
          ? 'bg-surface text-text shadow-[var(--shadow-xs)] ring-1 ring-border-strong'
          : 'text-text-muted hover:bg-surface hover:text-text disabled:pointer-events-none disabled:opacity-40',
      )}
    >
      {children}
    </button>
  );
}
