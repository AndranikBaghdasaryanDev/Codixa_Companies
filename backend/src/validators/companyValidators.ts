import { z } from 'zod';

/** Accepts `?category=a&category=b` and `?category=a,b` alike. */
const stringArray = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    const list = Array.isArray(value) ? value : value.split(',');
    const cleaned = list.map((item) => item.trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : undefined;
  });

const boolish = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === 'true' || value === '1'));

export const companyListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  category: stringArray,
  city: stringArray,
  status: z.enum(['active', 'candidate', 'archived']).optional(),
  visibility: z.enum(['public', 'hidden']).optional(),
  verified: boolish,
  minEmployees: z.coerce.number().int().min(0).optional(),
  maxEmployees: z.coerce.number().int().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  hasWebsite: boolish,
  hasEmail: boolish,
  includeCandidates: boolish,
  includeDeleted: boolish,
  // 'order' is the curated dataset order: staff.am's view-count ranking first,
  // then the companies staff.am does not list.
  sort: z.string().default('order'),
});

export type CompanyListQueryInput = z.infer<typeof companyListQuerySchema>;

const url = z.string().trim().url('Must be a valid URL starting with http:// or https://');

export const companyCreateSchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(200),
  website: url.nullish(),
  careersUrl: url.nullish(),
  description: z.string().trim().max(2000).nullish(),
  about: z.string().trim().max(20000).nullish(),
  categories: z.array(z.string()).max(10).optional(),
  industry: z.string().trim().max(120).nullish(),
  city: z.string().trim().max(120).nullish(),
  cities: z.array(z.string().trim().max(120)).max(20).optional(),
  address: z.string().trim().max(300).nullish(),
  emails: z.array(z.string().trim().email()).max(10).optional(),
  phones: z.array(z.string().trim().max(40)).max(10).optional(),
  socialLinks: z
    .object({
      linkedin: url.nullish(),
      facebook: url.nullish(),
      instagram: url.nullish(),
      x: url.nullish(),
      other: z.array(url).max(5).optional(),
    })
    .optional(),
  employeeCount: z.coerce.number().int().min(0).max(1_000_000).nullish(),
  companySize: z.string().trim().max(40).nullish(),
  foundedYear: z.coerce.number().int().min(1800).max(new Date().getFullYear()).nullish(),
  logo: z.string().trim().max(500).nullish(),
  images: z.array(z.string().trim().max(500)).max(20).optional(),
  visibility: z.enum(['public', 'hidden']).optional(),
  status: z.enum(['active', 'candidate', 'archived']).optional(),
});

export const companyUpdateSchema = companyCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'At least one field must be provided' },
);

export const objectIdParamSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id'),
});

export const idOrSlugParamSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(200),
});
