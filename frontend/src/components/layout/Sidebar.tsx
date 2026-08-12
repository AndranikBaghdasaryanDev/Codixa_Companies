'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/features/auth/AuthProvider';
import { useT } from '@/i18n/I18nProvider';
import { cn } from '@/lib/cn';
import { UserAvatar } from '@/components/ui/primitives';
import { NAV } from './navigation';

/**
 * §11/§12 — navigation is grouped by *intent* (find things, my own work,
 * administration) rather than by the order the features were built. The active
 * item is marked three ways at once — surface, weight, and a left rail — so it
 * survives both colour-blindness and a dim screen (§55).
 */
function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can, user } = useAuth();
  const t = useT();

  // Navigation is role-aware: an item the user cannot reach is not rendered at
  // all, rather than rendered and then rejected by the API (§49).
  const groups = NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || can(item.permission)),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      <div className="flex h-(--header-height) shrink-0 items-center gap-2.5 border-b border-border px-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5"
          aria-label={t('brand')}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-ink text-sm font-bold text-primary">
            C
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-semibold tracking-tight text-text">
              {t('brand')}
            </span>
            <span className="truncate text-[11px] text-text-faint">Company intelligence</span>
          </span>
        </Link>
      </div>

      <nav aria-label="Main" className="scroll-slim flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.labelKey ?? 'root'} className="mb-6 last:mb-0">
            {group.labelKey && (
              <p className="mb-1.5 px-3 text-label font-semibold uppercase text-text-faint">
                {t(group.labelKey)}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center gap-2.5 rounded-[var(--radius-control)] py-2 pl-3 pr-2.5 text-sm',
                        'transition-colors duration-(--duration-fast) ease-out-soft',
                        active
                          ? 'bg-surface-brand font-semibold text-text'
                          : 'font-medium text-text-muted hover:bg-surface-muted hover:text-text',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary transition-opacity duration-(--duration-fast)',
                          active ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                      <span className={active ? 'text-primary-700' : 'text-text-faint group-hover:text-text-muted'}>
                        {item.icon}
                      </span>
                      <span className="truncate">{t(item.labelKey)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {user && (
        <div className="flex items-center gap-2.5 border-t border-border px-4 py-3">
          <UserAvatar name={`${user.name} ${user.surname ?? ''}`.trim() || user.email} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-text">
              {user.name} {user.surname ?? ''}
            </p>
            <p className="truncate text-xs text-text-faint">{user.role.name}</p>
          </div>
        </div>
      )}
    </>
  );
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      {/* Desktop: a permanent rail. Its surface is lighter than the canvas, so
          the boundary between navigation and content is a surface change
          rather than a heavy border (§35). */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-(--sidebar-width) flex-col border-r border-border bg-surface lg:flex">
        <SidebarContent />
      </aside>

      {/* Mobile: a drawer, never a squeezed desktop rail (§52). */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div aria-hidden onClick={onClose} className="absolute inset-0 bg-ink/40 animate-fade-in" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-y-0 left-0 flex w-(--sidebar-width) max-w-[85vw] flex-col bg-surface shadow-[var(--shadow-overlay)] animate-slide-in-left"
          >
            <SidebarContent onNavigate={onClose} />
          </div>
        </div>
      )}
    </>
  );
}
