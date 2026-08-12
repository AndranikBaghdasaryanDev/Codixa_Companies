/**
 * The single source of truth for authorisation (§18, §79).
 *
 * Permissions are plain strings so roles are ordinary database documents and an
 * administrator can compose a new role without a code change. Wildcards are
 * supported at two levels: `*` (everything) and `companies.*` (a whole
 * resource).
 */

export const RESOURCES = [
  'companies',
  'categories',
  'users',
  'roles',
  'jobs',
  'applications',
  'cv',
  'favorites',
  'notifications',
  'leaderboard',
  'ai',
  'settings',
  'audit',
] as const;

export type Resource = (typeof RESOURCES)[number];

export const PERMISSIONS = [
  'companies.read', 'companies.create', 'companies.update', 'companies.delete',
  'categories.read', 'categories.manage',
  'users.read', 'users.create', 'users.update', 'users.delete',
  'roles.read', 'roles.create', 'roles.update', 'roles.delete',
  'jobs.read', 'jobs.create', 'jobs.update', 'jobs.delete',
  'applications.read', 'applications.create', 'applications.update',
  'cv.read', 'cv.create', 'cv.delete',
  'favorites.read', 'favorites.manage',
  'notifications.read',
  'leaderboard.read',
  'ai.use', 'ai.manage',
  'settings.read', 'settings.update',
  'audit.read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_SET = new Set<string>(PERMISSIONS);

/**
 * Does `granted` satisfy `required`?
 * `*` matches everything; `companies.*` matches every companies.* permission.
 */
export function hasPermission(granted: readonly string[], required: string): boolean {
  if (granted.includes('*')) return true;
  if (granted.includes(required)) return true;
  const resource = required.split('.')[0];
  return resource !== undefined && granted.includes(`${resource}.*`);
}

export function hasAnyPermission(granted: readonly string[], required: readonly string[]): boolean {
  return required.some((permission) => hasPermission(granted, permission));
}

export function hasAllPermissions(granted: readonly string[], required: readonly string[]): boolean {
  return required.every((permission) => hasPermission(granted, permission));
}

/** Expand wildcards into the concrete permission list, for UI display. */
export function expandPermissions(granted: readonly string[]): string[] {
  if (granted.includes('*')) return [...PERMISSIONS];
  const expanded = new Set<string>();
  for (const entry of granted) {
    if (entry.endsWith('.*')) {
      const prefix = entry.slice(0, -1);
      PERMISSIONS.filter((p) => p.startsWith(prefix)).forEach((p) => expanded.add(p));
    } else if (PERMISSION_SET.has(entry)) {
      expanded.add(entry);
    }
  }
  return [...expanded];
}

export interface RolePreset {
  name: string;
  description: string;
  permissions: string[];
  isSystem: true;
}

/** Seeded roles (§69). Administrators may add more; these five cannot be deleted. */
export const ROLE_PRESETS: RolePreset[] = [
  {
    name: 'SuperAdmin',
    description: 'Unrestricted access to every part of Codixa Companies.',
    permissions: ['*'],
    isSystem: true,
  },
  {
    name: 'Admin',
    description: 'Manages companies, jobs and categories; can view users and applications.',
    permissions: [
      'companies.*', 'categories.*', 'jobs.*',
      'applications.read', 'applications.update',
      'users.read', 'leaderboard.read', 'notifications.read',
      'ai.use', 'settings.read', 'audit.read',
    ],
    isSystem: true,
  },
  {
    name: 'Recruiter',
    description: 'Works with vacancies and incoming applications.',
    permissions: [
      'companies.read', 'categories.read', 'jobs.*',
      'applications.read', 'applications.update',
      'cv.read', 'leaderboard.read', 'notifications.read', 'ai.use',
    ],
    isSystem: true,
  },
  {
    name: 'Viewer',
    description: 'Read-only access to companies and vacancies.',
    permissions: ['companies.read', 'categories.read', 'jobs.read', 'leaderboard.read', 'notifications.read'],
    isSystem: true,
  },
  {
    name: 'User',
    description: 'Default role for a job seeker: own CVs, favorites and applications.',
    permissions: [
      'companies.read', 'categories.read', 'jobs.read', 'leaderboard.read',
      'cv.read', 'cv.create', 'cv.delete',
      'favorites.read', 'favorites.manage',
      'applications.read', 'applications.create',
      'notifications.read', 'settings.read', 'settings.update', 'ai.use',
    ],
    isSystem: true,
  },
];

export const DEFAULT_USER_ROLE = 'User';
export const SUPERADMIN_ROLE = 'SuperAdmin';
