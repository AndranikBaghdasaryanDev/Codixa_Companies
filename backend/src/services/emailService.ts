import { EmailAccount } from '../models/EmailAccount.js';
import { EmailMessage } from '../models/EmailMessage.js';
import { Application } from '../models/Application.js';
import { Company } from '../models/Company.js';
import { User } from '../models/User.js';
import { getEmailProviderForUser } from '../integrations/email/index.js';
import {
  buildAuthUrl,
  exchangeCode,
  fetchUserEmail,
  isGoogleOAuthConfigured,
  verifyState,
  GMAIL_SEND_SCOPE,
} from '../integrations/email/googleOAuth.js';
import { encrypt, isEncryptionConfigured } from '../utils/crypto.js';
import * as cvService from './cvService.js';
import * as notificationService from './notificationService.js';
import { AppError, badRequest, notConfigured, notFound } from '../utils/errors.js';

// ── Connecting a mailbox ─────────────────────────────────────────────────────

export function startGoogleConnect(userId: string): { url: string } {
  if (!isEncryptionConfigured()) {
    throw notConfigured(
      'EMAIL_NOT_CONFIGURED',
      'ENCRYPTION_KEY is not set. Refresh tokens cannot be stored securely, so mailbox connection is disabled.',
    );
  }
  return { url: buildAuthUrl(userId) };
}

export async function completeGoogleConnect(code: string, state: string) {
  const userId = verifyState(state);

  const tokens = await exchangeCode(code);
  if (!tokens.refreshToken) {
    throw badRequest(
      'Google did not return a refresh token. Remove Codixa from your Google account permissions and connect again.',
    );
  }
  if (!tokens.scopes.includes(GMAIL_SEND_SCOPE)) {
    throw badRequest('The send-email permission was not granted, so Codixa cannot send on your behalf.');
  }

  const email = await fetchUserEmail(tokens.accessToken);
  const user = await User.findById(userId).lean();
  if (!user) throw notFound('User');

  await EmailAccount.findOneAndUpdate(
    { user: userId },
    {
      $set: {
        provider: 'gmail',
        email,
        displayName: [user.name, user.surname].filter(Boolean).join(' ') || null,
        refreshTokenEncrypted: encrypt(tokens.refreshToken),
        scopes: tokens.scopes,
        status: 'connected',
        lastError: null,
        connectedAt: new Date(),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  return { email, userId };
}

export async function getAccount(userId: string) {
  const account = await EmailAccount.findOne({ user: userId }).lean();
  return {
    configured: isGoogleOAuthConfigured() && isEncryptionConfigured(),
    // The refresh token is never part of this shape (§46: never expose tokens).
    account: account
      ? {
          provider: account.provider,
          email: account.email,
          status: account.status,
          scopes: account.scopes,
          connectedAt: account.connectedAt,
          lastUsedAt: account.lastUsedAt,
          lastError: account.lastError,
          signature: account.signature,
          defaultSubject: account.defaultSubject,
          defaultMessage: account.defaultMessage,
        }
      : null,
  };
}

export async function disconnect(userId: string) {
  await EmailAccount.deleteOne({ user: userId });
  return { disconnected: true };
}

export async function updatePreferences(userId: string, input: {
  signature?: string | null;
  defaultSubject?: string | null;
  defaultMessage?: string | null;
}) {
  const account = await EmailAccount.findOneAndUpdate(
    { user: userId },
    { $set: input },
    { new: true },
  ).lean();
  if (!account) throw notFound('Connected mailbox');
  return {
    signature: account.signature,
    defaultSubject: account.defaultSubject,
    defaultMessage: account.defaultMessage,
  };
}

// ── Sending an application ───────────────────────────────────────────────────

export async function sendApplication(userId: string, applicationId: string, input: {
  recipient?: string;
  subject: string;
  message: string;
  attachCv?: boolean;
}) {
  const application = await Application.findOne({ _id: applicationId, deletedAt: null });
  if (!application) throw notFound('Application');
  if (String(application.user) !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'This application belongs to another user');
  }

  const provider = await getEmailProviderForUser(userId);
  if (!provider) {
    throw new AppError(
      409,
      'EMAIL_NOT_CONFIGURED',
      'Connect your own mailbox in Settings → Email first. Codixa never sends an application from anyone else’s address.',
    );
  }

  const company = await Company.findById(application.company).lean();
  const recipient = input.recipient ?? application.recipientEmail ?? company?.emails?.[0];
  if (!recipient) {
    // Guessing an address from the company's domain would be fabricating a
    // contact (Rule 5), so the user is asked for it instead.
    throw badRequest(
      'No recipient address is known for this company. Enter the address you want to write to.',
    );
  }

  const account = await EmailAccount.findOne({ user: userId }).lean();
  const user = await User.findById(userId).lean();

  const attachments = [];
  let attachmentName: string | null = null;
  if (input.attachCv && application.cv) {
    const file = await cvService.download(String(application.cv), userId);
    attachments.push({
      filename: file.filename,
      content: file.buffer,
      contentType: file.mimeType,
    });
    attachmentName = file.filename;
  }

  const body = account?.signature ? `${input.message}\n\n${account.signature}` : input.message;

  try {
    const result = await provider.send({
      from: account!.email,
      fromName: [user?.name, user?.surname].filter(Boolean).join(' ') || undefined,
      to: recipient,
      subject: input.subject,
      text: body,
      attachments,
    });

    await EmailMessage.create({
      user: userId,
      application: application._id,
      company: application.company,
      fromEmail: result.fromEmail,
      recipient,
      subject: input.subject,
      message: body,
      cv: application.cv,
      attachmentName,
      deliveryPath: result.deliveryPath,
      provider: result.provider,
      providerMessageId: result.messageId,
      status: 'sent',
    });

    // The status only moves to `sent` because a provider returned an id (§41).
    application.status = 'sent';
    application.sentAt = new Date();
    application.deliveryConfirmed = true;
    application.recipientEmail = recipient;
    application.history.push({
      status: 'sent',
      note: `Sent from ${result.fromEmail} via ${result.provider}`,
      changedBy: userId,
      at: new Date(),
    } as never);
    await application.save();

    await EmailAccount.updateOne({ user: userId }, { $set: { lastUsedAt: new Date() } });

    await notificationService.create({
      userId,
      type: 'application_status',
      title: 'Application sent',
      message: `Your application was sent to ${recipient} from ${result.fromEmail}.`,
      entityType: 'Application',
      entityId: String(application._id),
    });

    return {
      sent: true,
      from: result.fromEmail,
      recipient,
      messageId: result.messageId,
      attachedCv: attachmentName,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Send failed';

    await EmailMessage.create({
      user: userId,
      application: application._id,
      company: application.company,
      fromEmail: account?.email ?? 'unknown',
      recipient,
      subject: input.subject,
      message: body,
      cv: application.cv,
      attachmentName,
      deliveryPath: 'user_mailbox',
      provider: provider.name,
      status: 'failed',
      error: message,
    });

    // A revoked grant is permanent: mark the account so the UI prompts a
    // reconnect instead of failing the same way on every attempt.
    if (error instanceof AppError && error.code === 'UNAUTHENTICATED') {
      await EmailAccount.updateOne(
        { user: userId },
        { $set: { status: 'revoked', lastError: message } },
      );
    }

    throw error;
  }
}

export async function sentMessages(userId: string, options: { page: number; limit: number }) {
  const skip = (options.page - 1) * options.limit;
  const [items, total] = await Promise.all([
    EmailMessage.find({ user: userId })
      .populate('company', 'name slug')
      .populate('cv', 'title')
      .sort({ sentAt: -1 })
      .skip(skip)
      .limit(options.limit)
      .lean(),
    EmailMessage.countDocuments({ user: userId }),
  ]);

  return {
    items,
    meta: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
  };
}
