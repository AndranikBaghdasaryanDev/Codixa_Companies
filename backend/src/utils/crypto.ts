import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';

/**
 * AES-256-GCM for OAuth refresh tokens at rest (§44: "encrypted credentials
 * where required").
 *
 * A refresh token is a long-lived key to someone's mailbox. Storing it in plain
 * text would mean a database dump equals mailbox access for every connected
 * user, so it is encrypted with a key that lives only in the environment.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function key(): Buffer {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error(
      'ENCRYPTION_KEY must be set to at least 32 characters before encrypted credentials can be stored.',
    );
  }
  // Hashed to exactly 32 bytes so any sufficiently long secret works.
  return createHash('sha256').update(secret).digest();
}

export function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // iv | authTag | ciphertext, base64 — self-contained, no side table needed.
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

export function decrypt(payload: string): string {
  const raw = Buffer.from(payload, 'base64');
  const iv = raw.subarray(0, IV_LENGTH);
  const authTag = raw.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = raw.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key(), iv);
  decipher.setAuthTag(authTag);

  // Throws if the payload was tampered with — GCM authenticates as well as
  // encrypts, so a modified token is rejected rather than silently used.
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export const isEncryptionConfigured = (): boolean =>
  Boolean(process.env.ENCRYPTION_KEY && process.env.ENCRYPTION_KEY.length >= 32);
