import { z } from 'zod';
import { passwordSchema } from './authValidators.js';

// ── Roles ────────────────────────────────────────────────────────────────────

const permissionString = z
  .string()
  .trim()
  .regex(/^(\*|[a-z]+\.(\*|[a-z_]+))$/, 'Permissions look like `companies.read`, `companies.*` or `*`');

export const roleCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(permissionString).min(1, 'A role needs at least one permission').max(100),
});

export const roleUpdateSchema = roleCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'At least one field must be provided' },
);

// ── Users ────────────────────────────────────────────────────────────────────

export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  role: z.string().trim().max(60).optional(),
  status: z.enum(['active', 'disabled', 'invited']).optional(),
  includeDeleted: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  surname: z.string().trim().max(60).optional(),
  email: z.string().trim().toLowerCase().email(),
  password: passwordSchema,
  role: z.string().trim().min(1),
  status: z.enum(['active', 'disabled', 'invited']).optional(),
});

export const userUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    surname: z.string().trim().max(60).nullish(),
    phone: z.string().trim().max(40).nullish(),
    profession: z.string().trim().max(120).nullish(),
    position: z.string().trim().max(120).nullish(),
    bio: z.string().trim().max(1000).nullish(),
    role: z.string().trim().min(1).optional(),
    status: z.enum(['active', 'disabled', 'invited']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'At least one field must be provided' });

export const resetPasswordSchema = z.object({ newPassword: passwordSchema });

/** §21 — the mandatory first-login profile modal. */
export const completeProfileSchema = z.object({
  name: z.string().trim().min(2, 'First name is required').max(60),
  surname: z.string().trim().min(2, 'Last name is required').max(60),
  profession: z.string().trim().min(2, 'Profession or position is required').max(120),
  profileImage: z.string().trim().max(500).nullish(),
  phone: z.string().trim().max(40).nullish(),
  skills: z.array(z.string().trim().max(60)).max(50).optional(),
  interests: z.array(z.string().trim().max(60)).max(50).optional(),
});

// ── Categories ───────────────────────────────────────────────────────────────

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug may contain lowercase letters, digits and dashes only')
    .max(80)
    .optional(),
  description: z.string().trim().max(300).optional(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'At least one field must be provided' },
);
