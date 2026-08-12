'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/I18nProvider';

/**
 * §37 — settings is more than one page, so it gets a tab strip rather than two
 * unrelated screens the user has to find through the sidebar each time.
 */
const TABS = [
  { href: '/settings/email', labelKey: 'nav.emailSettings' },
  { href: '/settings/password', labelKey: 'auth.changePassword' },
];

export function SettingsNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <div className="mb-6 flex flex-wrap gap-1 border-b border-border">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors duration-(--duration-fast)',
              active
                ? 'border-primary text-text'
                : 'border-transparent text-text-muted hover:border-border-strong hover:text-text',
            )}
          >
            {t(tab.labelKey)}
          </Link>
        );
      })}
    </div>
  );
}
