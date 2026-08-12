import { z } from 'zod';
import { APPLICATION_STATUSES } from '../models/Application.js';

const boolish = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === 'true' || value === '1'));

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const jobListQuerySchema = z.object({
  ...pagination,
  search: z.string().trim().max(120).optional(),
  company: z.string().trim().max(200).optional(),
  city: z.string().trim().max(120).optional(),
  employmentType: z
    .enum(['full_time', 'part_time', 'contract', 'internship', 'temporary', 'unknown'])
    .optional(),
  source: z.string().trim().max(60).optional(),
  remote: boolish,
  verifiedOnly: boolish,
  sort: z.string().trim().max(30).optional(),
});

export const cvRenameSchema = z.object({
  title: z.string().trim().min(1, 'A title is required').max(120),
});

export const applicationListQuerySchema = z.object({
  ...pagination,
  status: z.enum(APPLICATION_STATUSES).optional(),
  companyId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  allUsers: boolish,
});

export const applicationCreateSchema = z.object({
  companyId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid company id'),
  jobId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  cvId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  vacancyTitle: z.string().trim().max(200).optional(),
  message: z.string().trim().max(5000).optional(),
  recipientEmail: z.string().trim().email().optional(),
});

export const applicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const notificationListQuerySchema = z.object({
  ...pagination,
  unreadOnly: boolish,
});

export const leaderboardQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  category: z.string().trim().max(80).optional(),
});

export const aiHistoryQuerySchema = z.object({
  ...pagination,
  all: boolish,
});

export const auditQuerySchema = z.object({
  ...pagination,
  action: z.string().trim().max(60).optional(),
});

export const aiSearchBodySchema = z.object({
  /** Bypasses the 6-hour result cache. Costs a real API call, so it is opt-in. */
  force: z.boolean().optional(),
});

export const companyIdParamSchema = z.object({
  companyId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid company id'),
});

export const boardKeyParamSchema = z.object({
  key: z.enum([
    'most_popular',
    'most_viewed',
    'most_favorited',
    'most_applied',
    'most_vacancies',
    'largest',
    'highest_rated',
    'most_reviewed',
  ]),
});
