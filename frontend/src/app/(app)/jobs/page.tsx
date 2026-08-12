'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { FilterBar, FilterChip, SearchInput, Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Badge, Card, CompanyAvatar, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/primitives';
import { useDebounced } from '@/hooks/useDebounced';
import { jobService } from '@/services/platformService';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

export default function JobsPage() {
  const t = useT();
  const [search, setSearch] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const query = useMemo(
    () => ({
      page,
      limit: 20,
      search: debounced || undefined,
      employmentType: employmentType || undefined,
      verifiedOnly: verifiedOnly || undefined,
    }),
    [page, debounced, employmentType, verifiedOnly],
  );

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['jobs', query],
    queryFn: () => jobService.list(query),
    placeholderData: keepPreviousData,
  });

  const jobs = data?.data ?? [];
  const meta = data?.meta;
  const hasFilters = Boolean(debounced || employmentType || verifiedOnly);

  function update(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <>
      <PageHeader
        title={t('jobs.title')}
        description={t('jobs.subtitle')}
        meta={
          meta ? (
            <Badge tone="outline">
              {meta.total.toLocaleString()} {t('common.results').toLowerCase()}
            </Badge>
          ) : undefined
        }
      />

      <Card>
        <FilterBar>
          <SearchInput
            value={search}
            onValueChange={update(setSearch)}
            placeholder={t('jobs.searchPlaceholder')}
            className="min-w-[220px] flex-1"
          />
          <Select
            aria-label={t('jobs.employmentType')}
            value={employmentType}
            onChange={(event) => update(setEmploymentType)(event.target.value)}
            className="w-full sm:w-48"
          >
            <option value="">{t('jobs.anyType')}</option>
            <option value="full_time">{t('jobs.fullTime')}</option>
            <option value="part_time">{t('jobs.partTime')}</option>
            <option value="contract">{t('jobs.contract')}</option>
            <option value="internship">{t('jobs.internship')}</option>
          </Select>
          <Select
            aria-label={t('jobs.verification')}
            value={verifiedOnly}
            onChange={(event) => update(setVerifiedOnly)(event.target.value)}
            className="w-full sm:w-48"
          >
            <option value="">{t('jobs.allVacancies')}</option>
            <option value="true">{t('jobs.verifiedOnly')}</option>
          </Select>
        </FilterBar>

        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-4 pb-3">
            {debounced && (
              <FilterChip label={t('common.search')} value={debounced} onRemove={() => update(setSearch)('')} />
            )}
            {employmentType && (
              <FilterChip
                label={t('jobs.employmentType')}
                value={t(`jobs.${camel(employmentType)}`)}
                onRemove={() => update(setEmploymentType)('')}
              />
            )}
            {verifiedOnly && (
              <FilterChip
                label={t('jobs.verification')}
                value={t('jobs.verifiedOnly')}
                onRemove={() => update(setVerifiedOnly)('')}
              />
            )}
          </div>
        )}

        {isPending ? (
          <ListSkeleton rows={6} />
        ) : isError ? (
          <ErrorState
            message={error instanceof ApiError ? error.message : t('common.somethingWentWrong')}
            onRetry={() => void refetch()}
          />
        ) : jobs.length === 0 ? (
          <EmptyState title={t('jobs.emptyTitle')} description={t('jobs.emptyDescription')} />
        ) : (
          // §22 — compact rows, not oversized cards: a vacancy is scanned, and
          // the decision it supports is "is this worth opening".
          <ul className="divide-y divide-border">
            {jobs.map((job) => (
              <li
                key={job._id}
                className="flex flex-wrap items-start gap-3 px-5 py-4 transition-colors hover:bg-surface-muted"
              >
                <CompanyAvatar name={job.companyName ?? '—'} size={36} />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-medium text-text">{job.title}</h3>
                    {job.verified ? (
                      <Badge tone="success" dot>
                        {t('jobs.verifiedBadge')}
                      </Badge>
                    ) : (
                      <Badge tone="warning" dot>
                        {t('jobs.unverifiedBadge')}
                      </Badge>
                    )}
                    {job.remote && <Badge tone="secondary">{t('jobs.remote')}</Badge>}
                  </div>
                  <p className="mt-1 truncate text-sm text-text-muted">
                    {job.company?.slug ? (
                      <Link
                        href={`/companies/${job.company.slug}`}
                        className="font-medium text-text transition-colors hover:text-secondary-600"
                      >
                        {job.companyName}
                      </Link>
                    ) : (
                      <span className="font-medium text-text">{job.companyName}</span>
                    )}
                    {job.location ? ` · ${job.location}` : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-text-faint">via {job.source}</p>
                </div>

                {job.applicationUrl && (
                  <a
                    href={job.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm font-medium transition-colors hover:border-border-strong hover:bg-surface-muted"
                  >
                    {t('jobs.openAtSource')}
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

        {meta && (
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={meta.limit}
            onPageChange={setPage}
          />
        )}
      </Card>
    </>
  );
}

function camel(value: string) {
  return value.replace(/_(\w)/g, (_, char: string) => char.toUpperCase());
}
