'use client';

import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { FilterBar, FilterChip, SearchInput, Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Card, EmptyState, ErrorState, TableSkeleton } from '@/components/ui/primitives';
import { CompaniesTable } from '@/features/companies/CompaniesTable';
import { useDebounced } from '@/hooks/useDebounced';
import { useAuth } from '@/features/auth/AuthProvider';
import { companyService } from '@/services/companyService';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

const SORT_OPTIONS = [
  { value: 'order', key: 'companies.sortStaffOrder' },
  { value: 'name', key: 'companies.sortName' },
  { value: '-name', key: 'companies.sortNameDesc' },
  { value: '-popularity', key: 'companies.sortPopular' },
  { value: '-views', key: 'companies.sortViewed' },
  { value: '-createdAt', key: 'companies.sortNewest' },
];

export default function CompaniesPage() {
  const { can } = useAuth();
  const t = useT();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [sort, setSort] = useState('order');
  const [page, setPage] = useState(1);

  // The header's global search lands here with `?q=`, so one search box in the
  // shell can serve every list page without duplicating the query state.
  // It is read from the URL after mount rather than through useSearchParams,
  // which would push the whole route under a Suspense boundary for the sake of
  // one optional parameter.
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('q');
    if (initial) {
      setSearch(initial);
      setPage(1);
    }
  }, []);

  const debouncedSearch = useDebounced(search);

  const { data: filterOptions } = useQuery({
    queryKey: ['company-filters'],
    queryFn: () => companyService.filters().then((response) => response.data),
    staleTime: 10 * 60_000,
  });

  const query = useMemo(
    () => ({
      page,
      limit: 20,
      search: debouncedSearch || undefined,
      category: category ? [category] : undefined,
      city: city ? [city] : undefined,
      sort,
    }),
    [page, debouncedSearch, category, city, sort],
  );

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['companies', query],
    queryFn: () => companyService.list(query),
    // Keeps the previous page on screen while the next one loads, so paging
    // does not flash an empty table.
    placeholderData: keepPreviousData,
  });

  // Any filter change invalidates the current page number.
  function updateFilter(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  function clearAll() {
    setSearch('');
    setCategory('');
    setCity('');
    setPage(1);
  }

  const companies = data?.data ?? [];
  const meta = data?.meta;
  const hasActiveFilters = Boolean(debouncedSearch || category || city);
  const categoryLabel =
    filterOptions?.categories.find((option) => option.slug === category)?.name ?? category;

  return (
    <>
      <PageHeader
        title={t('companies.title')}
        description={
          meta
            ? t('companies.subtitleCount', { count: meta.total.toLocaleString() })
            : t('companies.subtitle')
        }
        action={
          can('companies.create') ? (
            <Button
              leadingIcon={
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              }
            >
              {t('companies.addCompany')}
            </Button>
          ) : undefined
        }
      />

      <Card>
        {/* §25 — search plus the two filters that matter, on the muted toolbar
            surface. Applied filters are then restated as removable chips, so
            "why am I seeing 12 rows" is always answerable at a glance. */}
        <FilterBar>
          <SearchInput
            value={search}
            onValueChange={updateFilter(setSearch)}
            placeholder={t('companies.searchPlaceholder')}
            className="min-w-[220px] flex-1"
          />

          <Select
            aria-label={t('companies.category')}
            value={category}
            onChange={(event) => updateFilter(setCategory)(event.target.value)}
            className="w-full sm:w-52"
          >
            <option value="">{t('companies.allCategories')}</option>
            {filterOptions?.categories.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.name} ({option.companyCount})
              </option>
            ))}
          </Select>

          <Select
            aria-label={t('companies.city')}
            value={city}
            onChange={(event) => updateFilter(setCity)(event.target.value)}
            className="w-full sm:w-44"
          >
            <option value="">{t('companies.allCities')}</option>
            {filterOptions?.cities.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>

          <Select
            aria-label={t('companies.sort')}
            value={sort}
            onChange={(event) => updateFilter(setSort)(event.target.value)}
            className="w-full sm:w-48"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.key)}
              </option>
            ))}
          </Select>
        </FilterBar>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-4 pb-3">
            {debouncedSearch && (
              <FilterChip label={t('common.search')} value={debouncedSearch} onRemove={() => updateFilter(setSearch)('')} />
            )}
            {category && (
              <FilterChip
                label={t('companies.category')}
                value={categoryLabel}
                onRemove={() => updateFilter(setCategory)('')}
              />
            )}
            {city && (
              <FilterChip label={t('companies.city')} value={city} onRemove={() => updateFilter(setCity)('')} />
            )}
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-medium text-text-muted underline-offset-2 transition-colors hover:text-text hover:underline"
            >
              {t('common.clear')}
            </button>
          </div>
        )}

        {isPending ? (
          <TableSkeleton />
        ) : isError ? (
          <ErrorState
            message={error instanceof ApiError ? error.message : t('companies.loadError')}
            onRetry={() => void refetch()}
          />
        ) : companies.length === 0 ? (
          <EmptyState
            title={t('companies.emptyTitle')}
            description={hasActiveFilters ? t('companies.emptyWithFilters') : t('companies.emptyNoData')}
            action={
              hasActiveFilters ? (
                <Button variant="outline" onClick={clearAll}>
                  {t('common.clear')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          // Refetching dims the rows rather than replacing them, so the page
          // never collapses under the pointer mid-filter.
          <div
            className={
              isFetching
                ? 'opacity-55 transition-opacity duration-(--duration-fast)'
                : 'transition-opacity duration-(--duration-fast)'
            }
            aria-busy={isFetching || undefined}
          >
            <CompaniesTable companies={companies} />
          </div>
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
