'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Badge, Card, EmptyState, Skeleton, categoryTone } from '@/components/ui/primitives';
import { categoryService } from '@/services/companyService';
import { useT } from '@/i18n/I18nProvider';

export default function CategoriesPage() {
  const t = useT();
  const { data, isPending } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryService.list().then((response) => response.data),
  });

  // An empty category is a real state, but it is not what anyone came for.
  const populated = (data ?? []).filter((category) => category.companyCount > 0);
  const empty = (data ?? []).filter((category) => category.companyCount === 0);

  return (
    <>
      <PageHeader
        title={t('categories.title')}
        description={t('categories.subtitle')}
        meta={data ? <Badge tone="outline">{data.length}</Badge> : undefined}
      />

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-[var(--radius-card)]" />
          ))}
        </div>
      ) : (data ?? []).length === 0 ? (
        <Card>
          <EmptyState title={t('categories.title')} description={t('categories.subtitle')} />
        </Card>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {populated.map((category) => (
              <Link key={category._id} href={`/companies?category=${category.slug}`} className="group block h-full">
                <Card interactive className="flex h-full flex-col p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-medium text-text">{category.name}</h2>
                    <Badge tone={categoryTone(category.name)}>{category.companyCount}</Badge>
                  </div>
                  {category.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-text-muted">{category.description}</p>
                  )}
                </Card>
              </Link>
            ))}
          </div>

          {empty.length > 0 && (
            <section>
              <h2 className="mb-2 text-label font-semibold uppercase text-text-faint">
                {t('categories.emptyGroup')}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {empty.map((category) => (
                  <Badge key={category._id} tone="outline">
                    {category.name}
                  </Badge>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
