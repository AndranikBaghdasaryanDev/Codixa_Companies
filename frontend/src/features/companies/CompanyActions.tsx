'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { aiService, favoriteService } from '@/services/platformService';
import { ApiError } from '@/lib/apiClient';
import { useT } from '@/i18n/I18nProvider';
import { cn } from '@/lib/cn';

/**
 * §23/§44 — the AI search must not be a frozen spinner. The backend performs
 * the whole agent loop in one request, so the UI shows the real, ordered stages
 * it is waiting on rather than a fake progress bar with invented percentages.
 */
const STAGE_KEYS = [
  'companies.aiStage1',
  'companies.aiStage2',
  'companies.aiStage3',
  'companies.aiStage4',
];

export function CompanyActions({ companyId, companyName }: { companyId: string; companyName: string }) {
  const queryClient = useQueryClient();
  const { status, can } = useAuth();
  const toast = useToast();
  const t = useT();
  const [stage, setStage] = useState(0);

  const { data: favorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoriteService.list().then((response) => response.data),
    enabled: status === 'authenticated',
  });

  const isFavorite = (favorites ?? []).some((entry: any) => entry.company?._id === companyId);

  const toggleFavorite = useMutation({
    mutationFn: () => (isFavorite ? favoriteService.remove(companyId) : favoriteService.add(companyId)),
    onSuccess: () => {
      toast.success(isFavorite ? t('companies.removedFromFavorites') : t('companies.addedToFavorites'));
      return queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
    onError: (error) => toast.error((error as ApiError).message),
  });

  const aiSearch = useMutation({
    mutationFn: async () => {
      // The stage ticker reflects the fixed order the agent works in; it is a
      // description of the pipeline, not a measurement of it.
      setStage(1);
      const timers = [
        setTimeout(() => setStage(2), 4_000),
        setTimeout(() => setStage(3), 12_000),
      ];
      try {
        return await aiService.searchJobs(companyId).then((response) => response.data);
      } finally {
        timers.forEach(clearTimeout);
        setStage(0);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  if (status !== 'authenticated') return null;

  const result = aiSearch.data;

  return (
    <Card>
      {/* The AI section is marked by a restrained accent header rather than a
          gradient: it should read as a distinct capability, not a toy (§23). */}
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-50 text-accent-700"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-5">
            <path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" strokeLinejoin="round" />
            <path d="M18 16.5 18.8 18.7 21 19.5l-2.2.8L18 22.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" strokeLinejoin="round" />
          </svg>
        </span>
        <div className="min-w-0">
          <h2 className="text-section font-semibold text-text">{t('companies.aiTitle')}</h2>
          <p className="mt-1 text-sm leading-5 text-text-muted">{t('companies.aiSubtitle')}</p>
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          {can('ai.use') && (
            <Button
              loading={aiSearch.isPending}
              onClick={() => aiSearch.mutate()}
              leadingIcon={
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
              }
            >
              {t('companies.findJobsAi')}
            </Button>
          )}

          {/* §48 — the favourite is the one control that animates on change,
              because the state it toggles is otherwise invisible. */}
          <Button
            variant="outline"
            loading={toggleFavorite.isPending}
            onClick={() => toggleFavorite.mutate()}
            aria-pressed={isFavorite}
            leadingIcon={
              <svg
                viewBox="0 0 24 24"
                fill={isFavorite ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="1.7"
                className={cn(isFavorite && 'animate-pop text-error')}
              >
                <path d="m12 20-1.4-1.3C5.4 14 2 11 2 7.5A4.5 4.5 0 0 1 6.5 3c1.7 0 3.2.8 4 2 .8-1.2 2.3-2 4-2A4.5 4.5 0 0 1 19 7.5c0 3.5-3.4 6.5-8.6 11.2z" />
              </svg>
            }
          >
            {isFavorite ? t('companies.savedLabel') : t('companies.save')}
          </Button>
        </div>

        {aiSearch.isPending && (
          <ol className="mt-4 space-y-2 rounded-[var(--radius-md)] bg-surface-muted p-3.5 text-sm">
            {STAGE_KEYS.map((key, index) => (
              <li key={key} className="flex items-center gap-2.5">
                <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
                  {index < stage ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="size-3.5 text-primary-700">
                      <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : index === stage ? (
                    <span className="size-3.5 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-ink-300" />
                  )}
                </span>
                <span className={index <= stage ? 'text-text' : 'text-text-faint'}>{t(key)}</span>
              </li>
            ))}
          </ol>
        )}

        {aiSearch.isError && (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-[var(--radius-md)] border border-error-border bg-error-surface px-3 py-2.5 text-sm text-error"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 size-4 shrink-0">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5M12 16v.3" strokeLinecap="round" />
            </svg>
            {(aiSearch.error as ApiError).message}
          </p>
        )}

        {result && !aiSearch.isPending && (
          <div className="mt-4 space-y-4 text-sm">
            <p className="rounded-[var(--radius-md)] border border-border bg-surface-muted px-3.5 py-3 leading-relaxed text-text">
              {result.summary || `Search finished for ${companyName}.`}
            </p>

            {result.stored && (
              <p className="text-text-muted">
                {t('companies.aiStored', { created: result.stored.created, updated: result.stored.updated })}
                {result.discarded > 0 && ` · ${t('companies.aiDiscarded', { count: result.discarded })}`}
              </p>
            )}

            {result.sourcesChecked?.length > 0 && (
              <div>
                <p className="mb-1.5 text-label font-semibold uppercase text-text-faint">
                  {t('companies.sourcesChecked')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {result.sourcesChecked.map((source: string) => (
                    <Badge key={source} tone="info" dot>
                      {source}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* §24 — a source that could not be read is stated plainly, so the
                result is never presented as more complete than it is. */}
            {result.sourcesUnavailable?.length > 0 && (
              <div>
                <p className="mb-1.5 text-label font-semibold uppercase text-text-faint">
                  {t('companies.sourcesUnavailable')}
                </p>
                <ul className="space-y-1 text-text-muted">
                  {result.sourcesUnavailable.map((entry: any, index: number) => (
                    <li key={index}>
                      <span className="font-medium text-text">{entry.source}</span> — {entry.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
