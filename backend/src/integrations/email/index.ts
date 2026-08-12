import { EmailAccount } from '../../models/EmailAccount.js';
import { decrypt } from '../../utils/crypto.js';
import { GmailProvider } from './GmailProvider.js';
import type { EmailProvider } from './EmailProvider.js';

/**
 * Resolves the provider for one user.
 *
 * There is deliberately no platform-wide fallback sender: an application must
 * come from the applicant's own address, or not be sent by Codixa at all. A
 * user with no connected mailbox gets `null` here, and the caller tells them to
 * connect one rather than quietly sending as somebody else.
 */
export async function getEmailProviderForUser(userId: string): Promise<EmailProvider | null> {
  const account = await EmailAccount.findOne({ user: userId, status: 'connected' })
    .select('+refreshTokenEncrypted')
    .lean();

  if (!account?.refreshTokenEncrypted) return null;

  switch (account.provider) {
    case 'gmail':
      return new GmailProvider(decrypt(account.refreshTokenEncrypted), account.email);
    default:
      // Outlook and generic SMTP adapters plug in here.
      return null;
  }
}

export * from './EmailProvider.js';
export { GmailProvider } from './GmailProvider.js';
