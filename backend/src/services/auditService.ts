import type { Request } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { clientIp } from '../utils/http.js';

export interface AuditInput {
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  outcome?: 'success' | 'failure';
}

const REDACTED_KEYS = /password|token|secret|authorization|cookie|apikey|api_key/i;

/** Strips anything that looks like a credential before it reaches storage (§55, §63). */
function redact(input: Record<string, unknown> | undefined): Record<string, unknown> | null {
  if (!input) return null;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    output[key] = REDACTED_KEYS.test(key) ? '[redacted]' : value;
  }
  return output;
}

export async function record(req: Request, input: AuditInput): Promise<void> {
  try {
    await AuditLog.create({
      actor: req.auth?.sub ?? null,
      actorEmail: req.auth?.email ?? null,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      ip: clientIp(req),
      userAgent: req.headers['user-agent'] ?? null,
      metadata: redact(input.metadata),
      outcome: input.outcome ?? 'success',
    });
  } catch (error) {
    // Auditing must never break the operation it is recording.
    console.error('[audit] failed to write log entry', error);
  }
}
