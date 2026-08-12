import type { ReactNode } from 'react';

export interface NavItem {
  /** Dictionary path, resolved at render time so it follows the language switch. */
  labelKey: string;
  href: string;
  /** Omitted for items every signed-in user may see. */
  permission?: string;
  icon: ReactNode;
}

export interface NavGroup {
  labelKey: string | null;
  items: NavItem[];
}

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-[18px]">
    {path}
  </svg>
);

export const NAV: NavGroup[] = [
  {
    labelKey: null,
    items: [
      {
        labelKey: 'nav.dashboard',
        href: '/dashboard',
        icon: icon(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>),
      },
    ],
  },
  {
    labelKey: 'nav.discover',
    items: [
      {
        labelKey: 'nav.companies',
        href: '/companies',
        permission: 'companies.read',
        icon: icon(<><path d="M3 21h18M5 21V7l7-4 7 4v14" /><path d="M9 21v-5h6v5" /></>),
      },
      {
        labelKey: 'nav.jobs',
        href: '/jobs',
        permission: 'jobs.read',
        icon: icon(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>),
      },
      {
        labelKey: 'nav.leaderboard',
        href: '/leaderboard',
        permission: 'leaderboard.read',
        icon: icon(<><path d="M4 20h16" /><rect x="5" y="12" width="4" height="8" /><rect x="10" y="8" width="4" height="12" /><rect x="15" y="14" width="4" height="6" /></>),
      },
    ],
  },
  {
    labelKey: 'nav.myActivity',
    items: [
      {
        labelKey: 'nav.favorites',
        href: '/favorites',
        permission: 'favorites.read',
        icon: icon(<path d="m12 20-1.4-1.3C5.4 14 2 11 2 7.5A4.5 4.5 0 0 1 6.5 3c1.7 0 3.2.8 4 2 .8-1.2 2.3-2 4-2A4.5 4.5 0 0 1 19 7.5c0 3.5-3.4 6.5-8.6 11.2z" />),
      },
      {
        labelKey: 'nav.cvs',
        href: '/cvs',
        permission: 'cv.read',
        icon: icon(<><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 13h6M9 17h4" /></>),
      },
      {
        labelKey: 'nav.applications',
        href: '/applications',
        icon: icon(<><path d="M4 5h16v14H4z" /><path d="m4 6 8 6 8-6" /></>),
      },
      {
        labelKey: 'nav.notifications',
        href: '/notifications',
        permission: 'notifications.read',
        icon: icon(<><path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" /><path d="M10.5 20a1.8 1.8 0 0 0 3 0" /></>),
      },
      {
        labelKey: 'nav.emailSettings',
        href: '/settings/email',
        icon: icon(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
      },
    ],
  },
  {
    labelKey: 'nav.administration',
    items: [
      {
        labelKey: 'nav.users',
        href: '/users',
        permission: 'users.read',
        icon: icon(<><circle cx="9" cy="8" r="3.2" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0" /><path d="M16 5.5a3.2 3.2 0 0 1 0 6.4M17.5 20a5.5 5.5 0 0 0-2-4.2" /></>),
      },
      {
        labelKey: 'nav.roles',
        href: '/roles',
        permission: 'roles.read',
        icon: icon(<><path d="M12 3 5 6v5.5c0 4 3 7.6 7 9.5 4-1.9 7-5.5 7-9.5V6z" /><path d="m9.5 12 1.8 1.8 3.4-3.6" /></>),
      },
      {
        labelKey: 'nav.categories',
        href: '/categories',
        permission: 'categories.read',
        icon: icon(<><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></>),
      },
      {
        labelKey: 'nav.audit',
        href: '/audit',
        permission: 'audit.read',
        icon: icon(<><path d="M5 4h11l4 4v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" /><path d="M8 12h8M8 16h5" /></>),
      },
    ],
  },
];
