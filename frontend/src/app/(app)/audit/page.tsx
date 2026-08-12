'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Pagination } from '@/components/ui/Pagination';
import {
  Badge,
  Card,
  Empty,
  EmptyState,
  TableShell,
  TableSkeleton,
  Td,
  Th,
  Tr,
} from '@/components/ui/primitives';
import { auditService } from '@/services/platformService';
import { useT } from '@/i18n/I18nProvider';

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const t = useT();

  const { data, isPending } = useQuery({
    queryKey: ['audit', page],
    queryFn: () => auditService.list({ page, limit: 30 }),
    placeholderData: keepPreviousData,
  });

  const entries = data?.data ?? [];
  const meta = data?.meta;

  return (
    <>
      <PageHeader title={t('audit.title')} description={t('audit.subtitle')} />

      <Card>
        {isPending ? (
          <TableSkeleton columns={5} />
        ) : entries.length === 0 ? (
          <EmptyState title={t('audit.emptyTitle')} />
        ) : (
          <TableShell>
            <thead>
              <tr>
                <Th>{t('audit.colWhen')}</Th>
                <Th>{t('audit.colActor')}</Th>
                <Th>{t('audit.colAction')}</Th>
                <Th>{t('audit.colEntity')}</Th>
                <Th align="right">{t('audit.colResult')}</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((entry: any) => (
                <Tr key={entry._id}>
                  <Td className="whitespace-nowrap tnum text-text-muted">
                    {new Date(entry.createdAt).toLocaleString()}
                  </Td>
                  <Td className="text-text">{entry.actorEmail ?? <Empty />}</Td>
                  <Td>
                    {/* The action is a machine identifier, so it is set in a
                        mono face rather than dressed up as prose. */}
                    <code className="rounded bg-surface-inset px-1.5 py-0.5 font-mono text-xs text-ink-700">
                      {entry.action}
                    </code>
                  </Td>
                  <Td className="text-text-muted">{entry.entityType ?? <Empty />}</Td>
                  <Td align="right">
                    <Badge tone={entry.outcome === 'success' ? 'success' : 'error'} dot>
                      {entry.outcome}
                    </Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableShell>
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
