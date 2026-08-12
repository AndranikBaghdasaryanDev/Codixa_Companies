'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sidebar } from './Sidebar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NAV } from './navigation';
import { Button, IconButton } from '@/components/ui/Button';
import { UserAvatar } from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthProvider';
import { ProfileCompletionModal } from '@/features/auth/ProfileCompletionModal';
import { notificationService } from '@/services/platformService';
import { useT } from '@/i18n/I18nProvider';
import { cn } from '@/lib/cn';

/**
 * §13 — the header supports the sidebar instead of competing with it. It
 * carries only what is true on every page: where you are, a way to search, the
 * unread count, and the account. Page-specific actions live in `PageHeader`.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, status, logout } = useAuth();
  const t = useT();
  const searchRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K focuses search from anywhere (§26).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-[var(--radius-control)] focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-[var(--shadow-raised)]"
      >
        Skip to content
      </a>

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="lg:pl-(--sidebar-width)">
        <header className="sticky top-0 z-20 flex h-(--header-height) items-center gap-2 border-b border-border bg-surface/85 px-4 backdrop-blur-md sm:px-6">
          <IconButton
            label="Open navigation"
            size="icon-sm"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden"
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            }
          />

          <Breadcrumbs />

          <div className="flex-1" />

          <GlobalSearch inputRef={searchRef} />

          {status === 'authenticated' && <NotificationBell />}

          <LanguageSwitcher />

          {status === 'authenticated' && user ? (
            <AccountMenu
              name={`${user.name ?? ''} ${user.surname ?? ''}`.trim() || user.email}
              email={user.email}
              role={user.role?.name}
              onSignOut={() => void logout()}
              labels={{
                signOut: t('common.signOut'),
                email: t('nav.emailSettings'),
                password: t('auth.changePassword'),
                cvs: t('nav.cvs'),
              }}
            />
          ) : status === 'anonymous' ? (
            <Link href="/login">
              <Button size="sm">{t('common.signIn')}</Button>
            </Link>
          ) : (
            <div className="skeleton size-8 rounded-full" />
          )}
        </header>

        <main id="main" className="mx-auto w-full max-w-(--content-max) px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <ProfileCompletionModal />
    </div>
  );
}

// ── Breadcrumbs (§13) ────────────────────────────────────────────────────────

/**
 * Derived from the route rather than passed down, so a new page cannot forget
 * to say where it is. Only the first segment is resolved against the nav
 * (which is already translated); deeper segments are humanised slugs.
 */
function Breadcrumbs() {
  const pathname = usePathname();
  const t = useT();

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const navItem = NAV.flatMap((group) => group.items).find(
    (item) => item.href === `/${segments[0]}`,
  );
  const rootLabel = navItem ? t(navItem.labelKey) : humanise(segments[0]!);

  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
      <Link
        href={`/${segments[0]}`}
        className={cn(
          'truncate transition-colors',
          segments.length > 1 ? 'text-text-muted hover:text-text' : 'font-medium text-text',
        )}
      >
        {rootLabel}
      </Link>

      {segments.slice(1).map((segment, index) => (
        <span key={index} className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="text-ink-300">
            /
          </span>
          <span className="truncate font-medium text-text">{humanise(segment)}</span>
        </span>
      ))}
    </nav>
  );
}

function humanise(segment: string) {
  return segment.replace(/-/g, ' ').replace(/^\p{Ll}/u, (char) => char.toUpperCase());
}

// ── Global search (§26) ──────────────────────────────────────────────────────

function GlobalSearch({ inputRef }: { inputRef: React.RefObject<HTMLInputElement | null> }) {
  const router = useRouter();
  const [value, setValue] = useState('');

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) router.push(`/companies?q=${encodeURIComponent(value.trim())}`);
      }}
      className="relative hidden md:block"
    >
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-faint">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </span>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search companies…"
        aria-label="Search companies"
        className="h-8.5 w-52 rounded-[var(--radius-control)] border border-border bg-surface-muted pl-8 pr-11 text-sm transition-[width,border-color] duration-(--duration-normal) ease-out-soft placeholder:text-text-faint focus:w-64 focus:border-secondary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-secondary-100 lg:w-64 lg:focus:w-72"
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-text-faint">
        ⌘K
      </kbd>
    </form>
  );
}

// ── Notification bell (§40) ──────────────────────────────────────────────────

function NotificationBell() {
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationService.list({ page: 1, limit: 50 }).then((response) => response.data),
    staleTime: 60_000,
  });

  const unread = data?.unread ?? 0;

  return (
    <Link
      href="/notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      className="relative flex size-8.5 items-center justify-center rounded-[var(--radius-control)] text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-4.5">
        <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
        <path d="M10.5 20a1.8 1.8 0 0 0 3 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold tnum text-white ring-2 ring-surface">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}

// ── Account menu ─────────────────────────────────────────────────────────────

function AccountMenu({
  name,
  email,
  role,
  onSignOut,
  labels,
}: {
  name: string;
  email: string;
  role?: string;
  onSignOut: () => void;
  labels: { signOut: string; email: string; password: string; cvs: string };
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-surface-muted"
      >
        <UserAvatar name={name} size={32} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-60 origin-top-right overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface shadow-[var(--shadow-overlay)] animate-scale-in"
        >
          <div className="border-b border-border px-4 py-3">
            <p className="truncate text-sm font-medium text-text">{name}</p>
            <p className="truncate text-xs text-text-faint">{email}</p>
            {role && (
              <span className="mt-2 inline-flex rounded-md bg-secondary-50 px-2 py-0.5 text-xs font-medium text-secondary-800 ring-1 ring-inset ring-secondary-200">
                {role}
              </span>
            )}
          </div>

          <div className="p-1.5">
            <MenuLink href="/settings/email" onSelect={() => setOpen(false)}>
              {labels.email}
            </MenuLink>
            <MenuLink href="/settings/password" onSelect={() => setOpen(false)}>
              {labels.password}
            </MenuLink>
            <MenuLink href="/cvs" onSelect={() => setOpen(false)}>
              {labels.cvs}
            </MenuLink>
          </div>

          <div className="border-t border-border p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full rounded-[var(--radius-control)] px-3 py-2 text-left text-sm font-medium text-error transition-colors hover:bg-error-surface"
            >
              {labels.signOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuLink({
  href,
  children,
  onSelect,
}: {
  href: string;
  children: ReactNode;
  onSelect: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onSelect}
      className="block rounded-[var(--radius-control)] px-3 py-2 text-sm text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
    >
      {children}
    </Link>
  );
}

// ── Page header (§7) ─────────────────────────────────────────────────────────

/**
 * Every page opens the same way: what this is, what it is for, and the one
 * action that matters (§30). Anything secondary goes in `meta`, not next to
 * the primary button.
 */
export function PageHeader({
  title,
  description,
  action,
  meta,
  back,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  meta?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-text-muted transition-colors hover:text-text"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4">
            <path d="M19 12H5m0 0 6-6m-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {back.label}
        </Link>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-text">{title}</h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">{description}</p>
          )}
          {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
        {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}
