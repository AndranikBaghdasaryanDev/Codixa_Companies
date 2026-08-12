'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Badge, Card, CompanyAvatar, EmptyState, ListSkeleton } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import { leaderboardService } from '@/services/platformService';
import { useT } from '@/i18n/I18nProvider';

/**
 * §41 — a ranking is a measurement, so it is presented as data: a plain rank
 * column, a value column, and a provenance badge saying where the number came
 * from. The top three get a slightly stronger rank chip and nothing more; no
 * medals, no confetti.
 */
function rankStyle(rank: number) {
  if (rank === 1) return 'bg-primary text-ink';
  if (rank === 2) return 'bg-primary-100 text-primary-800';
  if (rank === 3) return 'bg-mint-200 text-primary-800';
  return 'bg-surface-inset text-text-muted';
}

export default function LeaderboardPage() {
  const [active, setActive] = useState('most_popular');
  const t = useT();

  const { data: boards } = useQuery({
    queryKey: ['boards'],
    queryFn: () => leaderboardService.boards().then((response) => response.data),
    staleTime: 60 * 60_000,
  });

  const { data, isPending } = useQuery({
    queryKey: ['leaderboard', active],
    queryFn: () => leaderboardService.get(active, { limit: 20 }).then((response) => response.data),
  });

  return (
    <>
      <PageHeader title={t('leaderboard.title')} description={t('leaderboard.subtitle')} />

      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label={t('leaderboard.title')}>
        {(boards ?? []).map((board) => {
          const isActive = active === board.key;
          return (
            <button
              key={board.key}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActive(board.key)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-(--duration-fast)',
                isActive
                  ? 'bg-ink text-white'
                  : 'border border-border bg-surface text-text-muted hover:border-border-strong hover:text-text',
              )}
            >
              {board.label}
            </button>
          );
        })}
      </div>

      <Card>
        {isPending ? (
          <ListSkeleton rows={8} />
        ) : !data?.available ? (
          // A board with no honest data says so, rather than showing a ranking
          // of zeroes that would read as a real measurement.
          <EmptyState title={t('leaderboard.unavailableTitle')} description={data?.reason} />
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-surface-muted px-5 py-4">
              <div className="min-w-0">
                <h2 className="text-section font-semibold text-text">{data.board.label}</h2>
                <p className="mt-1 text-sm text-text-muted">{data.board.description}</p>
              </div>
              <Badge tone={data.board.provenance === 'internal' ? 'accent' : 'info'} dot>
                {data.board.provenance === 'internal'
                  ? t('leaderboard.internalMetric')
                  : t('leaderboard.publicData')}
              </Badge>
            </div>

            <ol className="divide-y divide-border">
              {data.entries.map((entry: any) => (
                <li
                  key={entry._id}
                  className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-muted"
                >
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-xs font-semibold tnum',
                      rankStyle(entry.rank),
                    )}
                  >
                    {entry.rank}
                  </span>

                  <CompanyAvatar name={entry.name} logo={entry.logo} size={32} />

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/companies/${entry.slug}`}
                      className="block truncate font-medium text-text transition-colors hover:text-secondary-600"
                    >
                      {entry.name}
                    </Link>
                    <p className="truncate text-xs text-text-faint">
                      {entry.rawSector ?? '—'}
                      {entry.city ? ` · ${entry.city}` : ''}
                    </p>
                  </div>

                  <span className="shrink-0 text-sm font-semibold tnum text-text">
                    {typeof entry.value === 'number' ? entry.value.toLocaleString() : '—'}
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
      </Card>
    </>
  );
}
