'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Card, CompanyAvatar, EmptyState, ListSkeleton } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/Toast';
import { favoriteService } from '@/services/platformService';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';

export default function FavoritesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useT();

  const { data, isPending } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoriteService.list().then((response) => response.data),
  });

  const remove = useMutation({
    mutationFn: (companyId: string) => favoriteService.remove(companyId),
    onSuccess: () => {
      toast.success(t('companies.removedFromFavorites'));
      return queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
    onError: (error) => toast.error((error as ApiError).message),
  });

  return (
    <>
      <PageHeader
        title={t('favorites.title')}
        description={t('favorites.subtitle')}
        meta={data ? <Badge tone="outline">{data.length}</Badge> : undefined}
      />

      <Card>
        {isPending ? (
          <ListSkeleton rows={4} />
        ) : (data ?? []).length === 0 ? (
          // §45 — what is missing, why, and the one thing to do about it.
          <EmptyState
            title={t('favorites.emptyTitle')}
            description={t('favorites.emptyDescription')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-6">
                <path d="m12 20-1.4-1.3C5.4 14 2 11 2 7.5A4.5 4.5 0 0 1 6.5 3c1.7 0 3.2.8 4 2 .8-1.2 2.3-2 4-2A4.5 4.5 0 0 1 19 7.5c0 3.5-3.4 6.5-8.6 11.2z" />
              </svg>
            }
            action={
              <Link href="/companies">
                <Button>{t('favorites.browse')}</Button>
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {data!.map((favorite: any) => {
              const company = favorite.company;
              if (!company) return null;
              return (
                <li
                  key={favorite._id}
                  className="flex flex-wrap items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-muted"
                >
                  <CompanyAvatar name={company.name} logo={company.logo} />

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/companies/${company.slug}`}
                      className="block truncate font-medium text-text transition-colors hover:text-secondary-600"
                    >
                      {company.name}
                    </Link>
                    <p className="truncate text-xs text-text-faint">
                      {company.rawSector ?? '—'}
                      {company.city ? ` · ${company.city}` : ''}
                    </p>
                  </div>

                  <Badge tone="secondary">
                    {t('favorites.vacancies', { count: company.metrics?.jobsCount ?? 0 })}
                  </Badge>

                  <IconButton
                    label={t('common.remove')}
                    size="icon-sm"
                    loading={remove.isPending && remove.variables === company._id}
                    onClick={() => remove.mutate(company._id)}
                    className="text-text-faint hover:bg-error-surface hover:text-error"
                    icon={
                      <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.7">
                        <path d="m12 20-1.4-1.3C5.4 14 2 11 2 7.5A4.5 4.5 0 0 1 6.5 3c1.7 0 3.2.8 4 2 .8-1.2 2.3-2 4-2A4.5 4.5 0 0 1 19 7.5c0 3.5-3.4 6.5-8.6 11.2z" />
                      </svg>
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
