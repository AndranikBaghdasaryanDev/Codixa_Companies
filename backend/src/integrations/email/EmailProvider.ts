/**
 * §45 — the email provider abstraction.
 *
 * Two fundamentally different delivery paths exist and the difference matters
 * to the user, so it is modelled explicitly rather than hidden:
 *
 *   user_mailbox    the message is sent FROM the user's own connected mailbox.
 *                   The company sees the applicant's real address, and the
 *                   message lands in the applicant's own Sent folder.
 *
 *   platform_sender the message is sent from the Codixa mailbox with the
 *                   applicant's address in Reply-To. Honest, but the company
 *                   sees Codixa as the sender.
 *
 * A provider never claims success it cannot prove: `send` resolves only when
 * the transport returned a message id.
 */

export interface OutgoingAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface OutgoingMessage {
  from: string;
  fromName?: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: OutgoingAttachment[];
}

export interface SendResult {
  messageId: string;
  provider: string;
  deliveryPath: 'user_mailbox' | 'platform_sender';
  fromEmail: string;
}

export interface EmailProvider {
  readonly name: string;
  readonly deliveryPath: 'user_mailbox' | 'platform_sender';
  send(message: OutgoingMessage): Promise<SendResult>;
}

/** Builds a raw RFC 5322 message — needed by API-based transports like Gmail. */
export function buildRawMessage(message: OutgoingMessage): string {
  const boundary = `codixa_${Date.now().toString(36)}`;
  const headers = [
    `From: ${message.fromName ? `${encodeHeader(message.fromName)} <${message.from}>` : message.from}`,
    `To: ${message.to}`,
    message.replyTo ? `Reply-To: ${message.replyTo}` : null,
    `Subject: ${encodeHeader(message.subject)}`,
    'MIME-Version: 1.0',
  ].filter(Boolean);

  const attachments = message.attachments ?? [];

  if (attachments.length === 0) {
    headers.push('Content-Type: text/plain; charset="UTF-8"');
    return `${headers.join('\r\n')}\r\n\r\n${message.text}`;
  }

  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);

  const parts = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    message.text,
  ];

  for (const attachment of attachments) {
    parts.push(
      `--${boundary}`,
      `Content-Type: ${attachment.contentType}; name="${attachment.filename}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${attachment.filename}"`,
      '',
      // 76-char lines per RFC 2045; some servers reject longer ones.
      attachment.content.toString('base64').replace(/(.{76})/g, '$1\r\n'),
    );
  }

  parts.push(`--${boundary}--`);

  return `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`;
}

/** RFC 2047 encoding so Armenian subjects and names survive transit. */
function encodeHeader(value: string): string {
  // eslint-disable-next-line no-control-regex
  return /^[\x20-\x7E]*$/.test(value)
    ? value
    : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}
