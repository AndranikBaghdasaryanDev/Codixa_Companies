'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CompanyAvatar,
  ListSkeleton,
  SectionHeader,
  Skeleton,
  StatCard,
} from '@/components/ui/primitives';
import { companyService, categoryService } from '@/services/companyService';
import { useAuth } from '@/features/auth/AuthProvider';
import { useT } from '@/i18n/I18nProvider';

const ICONS = {
  company: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
      <path d="M3 21h18M5 21V7l7-4 7 4v14" />
      <path d="M9 21v-5h6v5" />
    </svg>
  ),
  category: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="8" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" />
    </svg>
  ),
  job: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  ),
  application: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
      <path d="M4 5h16v14H4z" />
      <path d="m4 6 8 6 8-6" />
    </svg>
  ),
};

export default function DashboardPage() {
  const t = useT();
  const { user } = useAuth();

  const { data: companies } = useQuery({
    queryKey: ['companies', { limit: 1 }],
    queryFn: () => companyService.list({ limit: 1 }),
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryService.list().then((response) => response.data),
  });

  const { data: recent } = useQuery({
    queryKey: ['companies', { limit: 6, sort: '-createdAt' }],
    queryFn: () => companyService.list({ limit: 6, sort: '-createdAt' }),
  });

  const topCategories = (categories ?? [])
    .filter((category) => category.companyCount > 0)
    .slice(0, 8);
  const maxCount = topCategories[0]?.companyCount ?? 1;

  return (
    <>
      <PageHeader
        title={user?.name ? `${t('dashboard.title')}, ${user.name}` : t('dashboard.title')}
        description={t('dashboard.subtitle')}
        action={
          <Link href="/companies">
            <Button
              trailingIcon={
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M5 12h14m0 0-6-6m6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            >
              {t('dashboard.browseCompanies')}
            </Button>
          </Link>
        }
      />

      {/* §15 — each metric carries its own icon and accent, so four tiles in a
          row read as four different things rather than one green band. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/companies" className="group block">
          <StatCard
            label={t('dashboard.companies')}
            value={companies?.meta?.total}
            icon={ICONS.company}
            accent="primary"
            footer={t('dashboard.inDirectory')}
          />
        </Link>
        <Link href="/categories" className="group block">
          <StatCard
            label={t('dashboard.categories')}
            value={categories?.length}
            icon={ICONS.category}
            accent="secondary"
          />
        </Link>
        {/* Jobs and applications are shown only once those subsystems exist —
            a zero here would read as "no jobs", not "not built yet". */}
        <StatCard label={t('dashboard.vacancies')} icon={ICONS.job} accent="accent" pending />
        <StatCard
          label={t('dashboard.applications')}
          icon={ICONS.application}
          accent="neutral"
          pending
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        {/* §14 — the distribution is a chart section on the canvas, not another
            identical card competing with the metrics above it. */}
        <section className="lg:col-span-3">
          <SectionHeader
            title={t('dashboard.byCategory')}
            description={t('dashboard.byCategoryNote')}
            action={
              <Link
                href="/categories"
                className="text-sm font-medium text-secondary-600 transition-colors hover:text-secondary-800"
              >
                {t('common.viewAll')}
              </Link>
            }
          />

          <Card className="p-5">
            <div className="space-y-3.5">
              {topCategories.length === 0
                ? Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-6" />)
                : topCategories.map((category, index) => (
                    <div key={category._id} className="group flex items-center gap-3">
                      <span className="w-40 shrink-0 truncate text-sm text-text-muted" title={category.name}>
                        {category.name}
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-inset">
                        <div
                          className="h-full rounded-full transition-[width] duration-(--duration-slow) ease-out-soft"
                          style={{
                            width: `${(category.companyCount / maxCount) * 100}%`,
                            // The top three are the finding; the rest is context.
                            background:
                              index < 3 ? 'var(--color-primary)' : 'var(--color-secondary-300)',
                          }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-right text-sm font-medium tnum text-text">
                        {category.companyCount}
                      </span>
                    </div>
                  ))}
            </div>
          </Card>
        </section>

        <section className="lg:col-span-2">
          <SectionHeader title={t('dashboard.recentlyAdded')} />

          <Card>
            {!recent ? (
              <ListSkeleton rows={5} />
            ) : (
              <ul className="divide-y divide-border">
                {(recent.data ?? []).map((company) => (
                  <li key={company._id}>
                    <Link
                      href={`/companies/${company.slug}`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-muted"
                    >
                      <CompanyAvatar name={company.name} logo={company.logo} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-text">{company.name}</p>
                        <p className="truncate text-xs text-text-faint">
                          {company.categories[0]?.name ?? company.rawSector ?? '—'}
                        </p>
                      </div>
                      <svg
                        aria-hidden
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="size-4 shrink-0 text-ink-300"
                      >
                        <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </>
  );
}
