'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import {
  Badge,
  Card,
  CardHeader,
  CompanyAvatar,
  EmptyState,
  ListSkeleton,
  SectionHeader,
  TableShell,
  Td,
  Th,
  Tr,
  type Tone,
} from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { applicationService } from '@/services/platformService';
import { cn } from '@/lib/cn';

const STATUS_TONE: Record<string, Tone> = {
  draft: 'neutral',
  sent: 'secondary',
  viewed: 'info',
  in_review: 'warning',
  interview: 'accent',
  accepted: 'success',
  rejected: 'error',
  withdrawn: 'neutral',
};

/**
 * §39 — the pipeline an application moves through, in order. Rendering it as a
 * track rather than a single badge answers "where is this now, and what comes
 * next" without the user having to know the vocabulary.
 */
const PIPELINE = ['sent', 'viewed', 'in_review', 'interview', 'accepted'] as const;

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  sent: 'Sent',
  viewed: 'Viewed',
  in_review: 'In review',
  interview: 'Interview',
  accepted: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

function ProgressTrack({ status }: { status: string }) {
  // A closed application has left the pipeline; showing it as "stuck at step 2"
  // would misrepresent what happened.
  if (status === 'rejected' || status === 'withdrawn' || status === 'draft') return null;

  const reached = PIPELINE.indexOf(status as (typeof PIPELINE)[number]);

  return (
    <ol className="mt-3 flex items-center gap-1" aria-label={`Progress: ${STATUS_LABEL[status] ?? status}`}>
      {PIPELINE.map((step, index) => {
        const done = index <= reached;
        return (
          <li key={step} className="flex flex-1 items-center gap-1">
            <span
              className={cn(
                'h-1 flex-1 rounded-full transition-colors',
                done ? 'bg-primary' : 'bg-surface-inset',
              )}
            />
            <span
              className={cn(
                'hidden text-[11px] font-medium whitespace-nowrap sm:inline',
                index === reached ? 'text-text' : done ? 'text-text-muted' : 'text-text-faint',
              )}
            >
              {STATUS_LABEL[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function ApplicationsPage() {
  const { data: applications, isPending } = useQuery({
    queryKey: ['applications'],
    queryFn: () => applicationService.list({ page: 1, limit: 50 }).then((response) => response.data),
  });

  const { data: requested } = useQuery({
    queryKey: ['requested-companies'],
    queryFn: () => applicationService.requestedCompanies().then((response) => response.data),
  });

  return (
    <>
      <PageHeader
        title="Applications"
        description="Every company you applied to, and what happened next."
        meta={
          applications ? (
            <Badge tone="outline">{applications.length} tracked</Badge>
          ) : undefined
        }
      />

      <div className="space-y-8">
        {/* One row per company with the attempt count — the summary view. */}
        <section>
          <SectionHeader
            title="Requested companies"
            description="Grouped by company, with how many times you applied"
          />
          <Card>
            {(requested ?? []).length === 0 ? (
              <EmptyState
                title="You have not applied anywhere yet"
                description="Open a company and create an application to start tracking it here."
                action={
                  <Link href="/companies">
                    <Button variant="outline">Browse companies</Button>
                  </Link>
                }
              />
            ) : (
              <TableShell>
                <thead>
                  <tr>
                    <Th>Company</Th>
                    <Th align="right">Applications</Th>
                    <Th>Last status</Th>
                    <Th align="right">Last activity</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {requested!.map((row: any) => (
                    <Tr key={row.companyId}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <CompanyAvatar name={row.name} logo={row.logo} size={32} />
                          <Link
                            href={`/companies/${row.slug}`}
                            className="truncate font-medium text-text transition-colors hover:text-secondary-600"
                          >
                            {row.name}
                          </Link>
                        </div>
                      </Td>
                      <Td align="right" className="font-medium tnum text-text">
                        {row.applicationCount}
                      </Td>
                      <Td>
                        <Badge tone={STATUS_TONE[row.lastStatus] ?? 'neutral'} dot>
                          {STATUS_LABEL[row.lastStatus] ?? row.lastStatus}
                        </Badge>
                      </Td>
                      <Td align="right" className="text-text-muted">
                        {new Date(row.lastActivity).toLocaleDateString()}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </TableShell>
            )}
          </Card>
        </section>

        <section>
          <SectionHeader title="All applications" description="Full history, newest first" />
          <Card>
            {isPending ? (
              <ListSkeleton rows={4} />
            ) : (applications ?? []).length === 0 ? (
              <EmptyState
                title="No applications yet"
                description="Applications you send appear here with their delivery status and progress."
              />
            ) : (
              <ul className="divide-y divide-border">
                {applications!.map((application: any) => (
                  <li key={application._id} className="px-5 py-4 transition-colors hover:bg-surface-muted">
                    <div className="flex flex-wrap items-start gap-3">
                      <CompanyAvatar
                        name={application.company?.name ?? 'Unknown'}
                        logo={application.company?.logo}
                        size={36}
                      />

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-text">
                          {application.company?.name ?? 'Unknown company'}
                          {application.vacancyTitle && (
                            <span className="font-normal text-text-muted"> — {application.vacancyTitle}</span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-text-faint">
                          {new Date(application.createdAt).toLocaleDateString()}
                          {application.cv ? ` · CV: ${application.cv.title}` : ' · no CV attached'}
                          {` · ${application.history?.length ?? 0} status change(s)`}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={STATUS_TONE[application.status] ?? 'neutral'} dot>
                          {STATUS_LABEL[application.status] ?? application.status}
                        </Badge>
                        {/* Delivery is only claimed when a provider confirmed it (§41). */}
                        {application.status !== 'draft' && !application.deliveryConfirmed && (
                          <Badge
                            tone="warning"
                            title="Codixa has not confirmed delivery with an email provider"
                          >
                            Delivery unconfirmed
                          </Badge>
                        )}
                      </div>
                    </div>

                    <ProgressTrack status={application.status} />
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
