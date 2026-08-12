import { api } from '@/lib/apiClient';
import type { AuthUser, Role } from '@/types';

// ── Users & roles ────────────────────────────────────────────────────────────

export const userService = {
  list: (query: Record<string, unknown>) => api.get<any[]>('/users', query),
  get: (id: string) => api.get<any>(`/users/${id}`),
  create: (input: Record<string, unknown>) => api.post<any>('/users', input),
  update: (id: string, input: Record<string, unknown>) => api.patch<any>(`/users/${id}`, input),
  remove: (id: string) => api.delete<{ id: string }>(`/users/${id}`),
  resetPassword: (id: string, newPassword: string) =>
    api.post(`/users/${id}/reset-password`, { newPassword }),
  completeProfile: (input: Record<string, unknown>) =>
    api.post<AuthUser>('/users/me/complete-profile', input),
};

export interface PermissionCatalog {
  resources: Array<{ resource: string; permissions: string[] }>;
  all: string[];
}

export const roleService = {
  list: () => api.get<Role[]>('/roles'),
  permissions: () => api.get<PermissionCatalog>('/roles/permissions'),
  create: (input: Record<string, unknown>) => api.post<Role>('/roles', input),
  update: (id: string, input: Record<string, unknown>) => api.patch<Role>(`/roles/${id}`, input),
  remove: (id: string) => api.delete<{ id: string }>(`/roles/${id}`),
};

// ── Jobs ─────────────────────────────────────────────────────────────────────

export interface Job {
  _id: string;
  title: string;
  companyName: string;
  company: { _id: string; name: string; slug: string } | null;
  location: string | null;
  remote: boolean;
  employmentType: string;
  description: string | null;
  source: string;
  sourceUrl: string | null;
  applicationUrl: string | null;
  postedAt: string | null;
  verified: boolean;
  discoveredBy: string;
}

export const jobService = {
  list: (query: Record<string, unknown>) => api.get<Job[]>('/jobs', query),
  get: (id: string) => api.get<Job>(`/jobs/${id}`),
  sync: (companyId: string) => api.post<any>(`/jobs/sync/${companyId}`),
};

// ── CVs ──────────────────────────────────────────────────────────────────────

export interface Cv {
  _id: string;
  title: string;
  targetPosition: string | null;
  originalName: string;
  mimeType: string;
  fileSize: number;
  isDefault: boolean;
  createdAt: string;
}

export const cvService = {
  list: () => api.get<Cv[]>('/cvs'),
  rename: (id: string, title: string) => api.patch<Cv>(`/cvs/${id}`, { title }),
  setDefault: (id: string) => api.post<Cv>(`/cvs/${id}/default`),
  remove: (id: string) => api.delete<{ id: string }>(`/cvs/${id}`),
  fileUrl: (id: string) => `${process.env.NEXT_PUBLIC_API_URL}/cvs/${id}/file`,
};

// ── Favorites, applications, notifications ───────────────────────────────────

export const favoriteService = {
  list: () => api.get<any[]>('/favorites'),
  add: (companyId: string) => api.post(`/favorites/${companyId}`),
  remove: (companyId: string) => api.delete(`/favorites/${companyId}`),
};

export const applicationService = {
  list: (query: Record<string, unknown>) => api.get<any[]>('/applications', query),
  create: (input: Record<string, unknown>) => api.post<any>('/applications', input),
  get: (id: string) => api.get<any>(`/applications/${id}`),
  updateStatus: (id: string, status: string, note?: string) =>
    api.patch<any>(`/applications/${id}/status`, { status, note }),
  requestedCompanies: () => api.get<any[]>('/applications/requested-companies'),
};

export const notificationService = {
  list: (query: Record<string, unknown>) =>
    api.get<{ items: any[]; unread: number }>('/notifications', query),
  markRead: (id: string) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

// ── Leaderboard & AI ─────────────────────────────────────────────────────────

export interface Board {
  key: string;
  label: string;
  provenance: 'internal' | 'public';
  description: string;
}

export const leaderboardService = {
  boards: () => api.get<Board[]>('/leaderboard'),
  get: (key: string, query: Record<string, unknown>) => api.get<any>(`/leaderboard/${key}`, query),
};

export const aiService = {
  searchJobs: (companyId: string, force = false) =>
    api.post<any>(`/ai/companies/${companyId}/search-jobs`, { force }),
  history: (query: Record<string, unknown>) => api.get<any[]>('/ai/searches', query),
};

export const auditService = {
  list: (query: Record<string, unknown>) => api.get<any[]>('/audit', query),
};
