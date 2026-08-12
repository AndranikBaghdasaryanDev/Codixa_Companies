'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState, ListSkeleton, type Tone } from '@/components/ui/primitives';
import { notificationService } from '@/services/platformService';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/I18nProvider';

/**
 * §40 — a notification's *type* decides its icon and tint, so a run of twenty
 * of them is still scannable. Grouping by day answers "is this new" before the
 * user reads a single line.
 */
const TYPE_STYLES: Record<string, { tone: Tone; surface: string; icon: React.ReactNode }> = {
  job: {
    tone: 'secondary',
    surface: 'bg-secondary-50 text-secondary-700',
    icon: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </>
    ),
  },
  application: {
    tone: 'accent',
    surface: 'bg-accent-50 text-accent-700',
    icon: (
      <>
        <path d="M4 5h16v14H4z" />
        <path d="m4 6 8 6 8-6" />
      </>
    ),
  },
  system: {
    tone: 'neutral',
    surface: 'bg-ink-100 text-ink-700',
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5.5M12 7.7v.3" strokeLinecap="round" />
      </>
    ),
  },
};

function styleFor(type: string) {
  const key = Object.keys(TYPE_STYLES).find((candidate) => type.includes(candidate));
  return TYPE_STYLES[key ?? 'system']!;
}

/** Today / Yesterday / a date — the three answers that actually matter. */
function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const t = useT();

  const { data, isPending } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationService.list({ page: 1, limit: 50 }).then((response) => response.data),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });

  const markAll = useMutation({ mutationFn: () => notificationService.markAllRead(), onSuccess: invalidate });
  const markOne = useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: invalidate,
  });

  const items = data?.items ?? [];

  const groups = items.reduce<Record<string, any[]>>((accumulator, notification: any) => {
    const label = dayLabel(notification.createdAt);
    (accumulator[label] ??= []).push(notification);
    return accumulator;
  }, {});

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        description={t('notifications.subtitle')}
        meta={
          data && data.unread > 0 ? (
            <Badge tone="error" dot>
              {t('notifications.unreadCount', { count: data.unread })}
            </Badge>
          ) : undefined
        }
        action={
          data && data.unread > 0 ? (
            <Button variant="outline" loading={markAll.isPending} onClick={() => markAll.mutate()}>
              {t('notifications.markAllRead')}
            </Button>
          ) : undefined
        }
      />

      {isPending ? (
        <Card>
          <ListSkeleton rows={4} />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title={t('notifications.emptyTitle')}
            description={t('notifications.emptyDescription')}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-6">
                <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
                <path d="M10.5 20a1.8 1.8 0 0 0 3 0" />
              </svg>
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groups).map(([label, group]) => (
            <section key={label}>
              <h2 className="mb-2 px-1 text-label font-semibold uppercase text-text-faint">{label}</h2>
              <Card>
                <ul className="divide-y divide-border">
                  {group.map((notification: any) => {
                    const style = styleFor(notification.type);
                    return (
                      <li
                        key={notification._id}
                        className={cn(
                          'flex gap-3 px-5 py-4 transition-colors',
                          !notification.read && 'bg-surface-brand/60',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)]',
                            style.surface,
                          )}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4.5">
                            {style.icon}
                          </svg>
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-text">{notification.title}</p>
                            {!notification.read && (
                              <span className="sr-only">{t('notifications.unreadLabel')}</span>
                            )}
                            {!notification.read && (
                              <span aria-hidden className="size-1.5 rounded-full bg-primary-600" />
                            )}
                          </div>
                          {notification.message && (
                            <p className="mt-0.5 text-sm leading-relaxed text-text-muted">
                              {notification.message}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="text-xs text-text-faint">
                              {new Date(notification.createdAt).toLocaleTimeString(undefined, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <Badge tone={style.tone}>{notification.type.replace(/_/g, ' ')}</Badge>
                          </div>
                        </div>

                        {!notification.read && (
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={markOne.isPending && markOne.variables === notification._id}
                            onClick={() => markOne.mutate(notification._id)}
                          >
                            {t('notifications.markRead')}
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
