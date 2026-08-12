import { Router } from 'express';
import { z } from 'zod';
import * as emailService from '../../services/emailService.js';
import * as audit from '../../services/auditService.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../validators/companyValidators.js';
import { asyncHandler, sendOk } from '../../utils/http.js';
import { env } from '../../config/env.js';

export const emailRouter = Router();

const preferencesSchema = z.object({
  signature: z.string().trim().max(1000).nullish(),
  defaultSubject: z.string().trim().max(200).nullish(),
  defaultMessage: z.string().trim().max(5000).nullish(),
});

const sendSchema = z.object({
  recipient: z.string().trim().email().optional(),
  subject: z.string().trim().min(1, 'A subject is required').max(200),
  message: z.string().trim().min(1, 'A message is required').max(10_000),
  attachCv: z.boolean().optional(),
});

const callbackSchema = z.object({
  code: z.string().min(1).optional(),
  state: z.string().min(1).optional(),
  error: z.string().optional(),
});

/**
 * The OAuth callback is the one route Google itself redirects the browser to,
 * so it cannot require a Bearer token. Its authenticity comes from the signed
 * `state` parameter instead.
 */
emailRouter.get(
  '/google/callback',
  validate({ query: callbackSchema }),
  asyncHandler(async (req, res) => {
    const { code, state, error } = req.query as { code?: string; state?: string; error?: string };
    const settingsUrl = `${env.CORS_ORIGIN.split(',')[0]!.trim()}/settings/email`;

    if (error || !code || !state) {
      res.redirect(`${settingsUrl}?connected=0&reason=${encodeURIComponent(error ?? 'missing_code')}`);
      return null;
    }

    try {
      const { email } = await emailService.completeGoogleConnect(code, state);
      res.redirect(`${settingsUrl}?connected=1&email=${encodeURIComponent(email)}`);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'connection_failed';
      res.redirect(`${settingsUrl}?connected=0&reason=${encodeURIComponent(message)}`);
    }
    return null;
  }),
);

emailRouter.use(requireAuth);

emailRouter.get(
  '/account',
  asyncHandler(async (req, res) => {
    sendOk(res, await emailService.getAccount(req.auth!.sub), 'Email account');
  }),
);

emailRouter.post(
  '/google/connect',
  asyncHandler(async (req, res) => {
    sendOk(res, emailService.startGoogleConnect(req.auth!.sub), 'Authorisation URL created');
  }),
);

emailRouter.delete(
  '/account',
  asyncHandler(async (req, res) => {
    const result = await emailService.disconnect(req.auth!.sub);
    await audit.record(req, { action: 'email.disconnect', entityType: 'EmailAccount' });
    sendOk(res, result, 'Mailbox disconnected');
  }),
);

emailRouter.patch(
  '/preferences',
  validate({ body: preferencesSchema }),
  asyncHandler(async (req, res) => {
    sendOk(res, await emailService.updatePreferences(req.auth!.sub, req.body), 'Preferences saved');
  }),
);

emailRouter.get(
  '/sent',
  asyncHandler(async (req, res) => {
    const { items, meta } = await emailService.sentMessages(req.auth!.sub, { page: 1, limit: 50 });
    sendOk(res, items, 'Sent applications', meta);
  }),
);

emailRouter.post(
  '/applications/:id/send',
  validate({ params: objectIdParamSchema, body: sendSchema }),
  asyncHandler(async (req, res) => {
    const result = await emailService.sendApplication(req.auth!.sub, String(req.params.id), req.body);
    await audit.record(req, {
      action: 'application.send',
      entityType: 'Application',
      entityId: String(req.params.id),
      // The recipient is recorded; the message body is not (§63).
      metadata: { recipient: result.recipient, from: result.from },
    });
    sendOk(res, result, 'Application sent');
  }),
);
