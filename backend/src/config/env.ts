import 'dotenv/config';
import { z } from 'zod';

/**
 * Boot-time environment validation. The process refuses to start on a missing
 * required value rather than letting `undefined` reach a driver (spec §70).
 * Optional integrations degrade explicitly — see `isAiConfigured` etc.
 */

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  AI_ENABLED: z.coerce.boolean().default(false),
  GEMINI_API_KEY: z.string().optional(),
  /** Comma-separated fallback chain: the free tier caps requests per day PER MODEL. */
  GEMINI_MODEL: z.string().default('gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3-flash-preview'),

  STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3', 'r2']).default('local'),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),

  /**
   * Email is per-user only: every application is sent from the applicant's own
   * connected mailbox. There is no platform-wide sender, so there are no
   * platform SMTP credentials — only the OAuth app that lets users connect.
   */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().optional(),

  /** Encrypts stored OAuth refresh tokens (AES-256-GCM). */
  ENCRYPTION_KEY: z.string().min(32).optional(),

  SEED_SUPERADMIN_EMAIL: z.string().email().optional(),
  // Only read by `scripts/seed.ts`; the length floor is enforced there against
  // the same policy the API uses, so no second (and divergent) rule here.
  SEED_SUPERADMIN_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
  console.error('\nInvalid environment configuration:\n' + issues.join('\n') + '\n');
  console.error('Copy backend/.env.example to backend/.env and fill in the values.\n');
  process.exit(1);
}

export const env = parsed.data;

export const isProduction = env.NODE_ENV === 'production';
export const isAiConfigured = env.AI_ENABLED && Boolean(env.GEMINI_API_KEY);
export const isEmailConfigured =
  Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI) &&
  Boolean(env.ENCRYPTION_KEY);
