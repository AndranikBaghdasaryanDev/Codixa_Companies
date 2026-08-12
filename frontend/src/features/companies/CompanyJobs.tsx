'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge, Card, CardHeader, ListSkeleton } from '@/components/ui/primitives';
import { jobService } from '@/services/platformService';
import { useT } from '@/i18n/I18nProvider';

export function CompanyJobs({ companyId }: { companyId: string }) {
  const t = useT();
  const { data, isPending } = useQuery({
    queryKey: ['jobs', { company: companyId }],
    queryFn: () => jobService.list({ company: companyId, limit: 20 }),
  });

  const jobs = data?.data ?? [];

  return (
    <Card>
      <CardHeader
        title={t('jobs.companyVacancies')}
        description={t('jobs.companyVacanciesNote')}
        action={jobs.length > 0 ? <Badge tone="outline">{jobs.length}</Badge> : undefined}
      />

      {isPending ? (
        <ListSkeleton rows={3} />
      ) : jobs.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm font-medium text-text">{t('jobs.noVacancies')}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-text-muted">{t('jobs.emptyDescription')}</p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {jobs.map((job) => (
            <li
              key={job._id}
              className="flex flex-wrap items-start gap-3 px-5 py-4 transition-colors hover:bg-surface-muted"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium text-text">{job.title}</p>
                  {/* §24 — verification status is never implied by styling alone. */}
                  {job.verified ? (
                    <Badge tone="success" dot>
                      {t('jobs.verifiedBadge')}
                    </Badge>
                  ) : (
                    <Badge tone="warning" dot>
                      {t('jobs.unverifiedBadge')}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-text-faint">
                  {job.location ?? 'Location not stated'} · via {job.source}
                </p>
              </div>

              {job.applicationUrl && (
                <a
                  href={job.applicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-muted"
                >
                  {t('common.open')}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-3.5">
                    <path d="M14 5h5v5M19 5l-8 8" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" strokeLinecap="round" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
