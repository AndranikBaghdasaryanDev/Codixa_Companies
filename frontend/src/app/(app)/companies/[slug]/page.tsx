'use client';

import Link from 'next/link';
import { use } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Card,
  CardHeader,
  CategoryBadge,
  CompanyAvatar,
  Empty,
  ErrorState,
  SectionHeader,
  Skeleton,
  StatusBadge,
} from '@/components/ui/primitives';
import { companyService } from '@/services/companyService';
import { CompanyActions } from '@/features/companies/CompanyActions';
import { CompanyJobs } from '@/features/companies/CompanyJobs';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

export default function CompanyDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const t = useT();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['company', slug],
    queryFn: () => companyService.get(slug).then((response) => response.data),
  });

  // §44 — the skeleton mirrors the real layout, so the page does not jump when
  // the data lands.
  if (isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-32" />
        <Card className="p-6">
          <div className="flex gap-5">
            <Skeleton className="size-16 shrink-0 rounded-[var(--radius-lg)]" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-6 w-64" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-6 w-56" />
            </div>
          </div>
        </Card>
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <ErrorState
          message={error instanceof ApiError ? error.message : t('common.somethingWentWrong')}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  const company = data;
  const domain = company.website?.replace(/^https?:\/\//, '').replace(/\/$/, '');

  return (
    <>
      {/* The company name is the page's h1 and lives in the hero below, so the
          back link stands alone rather than sitting under an empty heading. */}
      <Link
        href="/companies"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-text-muted transition-colors hover:text-text"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4">
          <path d="M19 12H5m0 0 6-6m-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {t('companies.backToAll')}
      </Link>

      {/* §20 — one hero that answers "what is this company" before any of the
          detail panels below it. It is the only place on the page with a tinted
          surface, which is what makes it read as the top of the hierarchy. */}
      <Card className="overflow-hidden">
        <div className="border-b border-border bg-linear-to-br from-surface-brand to-surface px-6 py-6">
          <div className="flex flex-wrap items-start gap-5">
            <CompanyAvatar
              name={company.name}
              logo={company.logo}
              size={64}
              className="shadow-[var(--shadow-xs)] ring-1 ring-border"
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-page font-semibold text-text">{company.name}</h1>
                <StatusBadge status={company.status} />
              </div>

              {company.aliases.length > 0 && (
                <p className="mt-1 text-sm text-text-faint">
                  {t('companies.alsoKnownAs', { names: company.aliases.join(', ') })}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-muted">
                {company.cities.length > 0 && (
                  <MetaItem
                    icon={
                      <>
                        <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </>
                    }
                  >
                    {company.cities.join(', ')}
                  </MetaItem>
                )}
                {company.rawSector && (
                  <MetaItem
                    icon={
                      <>
                        <rect x="3" y="7" width="18" height="13" rx="2" />
                        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </>
                    }
                  >
                    {company.rawSector}
                  </MetaItem>
                )}
                {domain && (
                  <MetaItem
                    icon={
                      <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18" />
                      </>
                    }
                  >
                    <a
                      href={company.website!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-secondary-600 hover:underline"
                    >
                      {domain}
                    </a>
                  </MetaItem>
                )}
              </div>

              {company.categories.length > 0 && (
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {company.categories.map((category) => (
                    <CategoryBadge key={category._id} name={category.name} />
                  ))}
                </div>
              )}
            </div>

            {company.website && (
              <a
                href={company.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9.5 shrink-0 items-center gap-2 rounded-[var(--radius-control)] border border-border bg-surface px-4 text-sm font-medium text-text shadow-[var(--shadow-xs)] transition-colors hover:border-border-strong hover:bg-surface-muted"
              >
                {t('companies.visitWebsite')}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-3.5">
                  <path d="M14 5h5v5M19 5l-8 8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" strokeLinecap="round" />
                </svg>
              </a>
            )}
          </div>
        </div>

        {/* §24 — an honest provenance warning, never styled as decoration. */}
        {company.status === 'candidate' && (
          <p className="flex items-start gap-2.5 border-b border-warning-border bg-warning-surface px-6 py-3 text-sm text-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 size-4 shrink-0">
              <path d="M12 4 2.5 20h19L12 4Z" strokeLinejoin="round" />
              <path d="M12 10v4M12 17v.3" strokeLinecap="round" />
            </svg>
            {t('companies.candidateWarning')}
          </p>
        )}

        {/* Codixa's own counters live in the hero as a metric strip, because
            they describe this company rather than being a separate topic. */}
        <dl className="grid grid-cols-3 divide-x divide-border">
          <Metric label={t('companies.views')} value={company.metrics.views} />
          <Metric label={t('companies.favoritesCount')} value={company.metrics.favorites} />
          <Metric label={t('companies.applicationsCount')} value={company.metrics.applications} />
        </dl>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {company.about && (
            <section>
              <SectionHeader title={t('companies.about')} />
              <Card className="p-5">
                <p className="whitespace-pre-line text-sm leading-relaxed text-text-muted">
                  {company.about}
                </p>
              </Card>
            </section>
          )}

          <CompanyJobs companyId={company._id} />
        </div>

        <div className="space-y-6">
          <CompanyActions companyId={company._id} companyName={company.name} />

          <Card>
            <CardHeader title={t('companies.details')} />
            <dl className="divide-y divide-border text-sm">
              <Row label={t('companies.colSector')} value={company.rawSector} />
              <Row label={t('companies.colLocation')} value={company.cities.join(', ')} />
              <Row
                label={t('companies.website')}
                value={domain ? <ExternalLink href={company.website!}>{domain}</ExternalLink> : null}
              />
              <Row
                label={t('companies.email')}
                value={
                  company.emails.length > 0 ? (
                    <div className="space-y-0.5">
                      {company.emails.map((email) => (
                        <a
                          key={email}
                          href={`mailto:${email}`}
                          className="block break-all text-secondary-600 hover:underline"
                        >
                          {email}
                        </a>
                      ))}
                    </div>
                  ) : null
                }
              />
              <Row label={t('companies.phone')} value={company.phones.join(' · ')} />
              <Row
                label={t('companies.careersPage')}
                value={
                  company.careersUrl ? (
                    <ExternalLink href={company.careersUrl}>{t('common.open')}</ExternalLink>
                  ) : null
                }
              />
              {/* Employee count and rating are deliberately absent: the source
                  dataset does not contain them and inventing them is forbidden. */}
            </dl>
          </Card>

          <Card>
            <CardHeader title={t('companies.sources')} description={t('companies.codixaMetricsNote')} />
            <ul className="divide-y divide-border">
              {company.sourceRefs.map((ref, index) => (
                <li key={index} className="px-5 py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="outline">{ref.source}</Badge>
                    {ref.url && <ExternalLink href={ref.url}>link</ExternalLink>}
                  </div>
                  {ref.note && <p className="mt-1 text-xs text-text-faint">{ref.note}</p>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

function MetaItem({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        className="size-4 shrink-0 text-text-faint"
      >
        {icon}
      </svg>
      {children}
    </span>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-6 py-4">
      <dt className="text-label font-semibold uppercase text-text-faint">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tnum text-text">{value.toLocaleString()}</dd>
    </div>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-secondary-600 hover:underline"
    >
      {children}
    </a>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-4 px-5 py-3">
      <dt className="w-24 shrink-0 text-text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-text">{value || <Empty />}</dd>
    </div>
  );
}
