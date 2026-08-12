import { buildRawMessage, type EmailProvider, type OutgoingMessage, type SendResult } from './EmailProvider.js';
import { refreshAccessToken } from './googleOAuth.js';
import { AppError } from '../../utils/errors.js';

/**
 * Sends from the user's own connected mailbox.
 *
 * The access token is derived from the stored refresh token at send time and
 * never persisted — a short-lived token in memory is a much smaller blast
 * radius than one written to the database.
 */
export class GmailProvider implements EmailProvider {
  readonly name = 'gmail';
  readonly deliveryPath = 'user_mailbox' as const;

  constructor(
    private readonly refreshToken: string,
    private readonly mailboxAddress: string,
  ) {}

  async send(message: OutgoingMessage): Promise<SendResult> {
    const accessToken = await refreshAccessToken(this.refreshToken);

    // Gmail sets the From header from the authenticated account itself, so the
    // message genuinely originates from the user — SPF and DKIM pass, and the
    // company sees the applicant's real address.
    const raw = buildRawMessage({ ...message, from: this.mailboxAddress });

    const response = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: Buffer.from(raw, 'utf8').toString('base64url') }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    const body = (await response.json().catch(() => ({}))) as Record<string, any>;

    if (!response.ok) {
      throw new AppError(
        response.status === 403 ? 403 : 502,
        response.status === 403 ? 'FORBIDDEN' : 'INTERNAL_ERROR',
        `Gmail refused to send the message: ${body.error?.message ?? response.status}`,
      );
    }

    // Without an id from Gmail we cannot claim the message was sent (§65.10).
    if (!body.id) {
      throw new AppError(502, 'INTERNAL_ERROR', 'Gmail returned no message id — delivery is unconfirmed');
    }

    return {
      messageId: body.id as string,
      provider: this.name,
      deliveryPath: this.deliveryPath,
      fromEmail: this.mailboxAddress,
    };
  }
}
