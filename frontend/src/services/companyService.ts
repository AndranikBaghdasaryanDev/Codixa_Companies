import { api, type ApiEnvelope } from '@/lib/apiClient';
import type { Category, Company, FilterOptions } from '@/types';

export interface CompanyQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string[];
  city?: string[];
  status?: string;
  verified?: boolean;
  hasWebsite?: boolean;
  hasEmail?: boolean;
  includeCandidates?: boolean;
  sort?: string;
}

export const companyService = {
  list: (query: CompanyQuery): Promise<ApiEnvelope<Company[]>> =>
    api.get<Company[]>('/companies', query as Record<string, unknown>),

  get: (idOrSlug: string) => api.get<Company>(`/companies/${encodeURIComponent(idOrSlug)}`),

  filters: () => api.get<FilterOptions>('/companies/filters'),

  create: (input: Record<string, unknown>) => api.post<Company>('/companies', input),

  update: (id: string, input: Record<string, unknown>) => api.patch<Company>(`/companies/${id}`, input),

  remove: (id: string) => api.delete<{ id: string }>(`/companies/${id}`),

  restore: (id: string) => api.post<Company>(`/companies/${id}/restore`),
};

export const categoryService = {
  list: () => api.get<Category[]>('/categories'),
};
