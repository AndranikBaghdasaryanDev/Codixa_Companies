import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError, badRequest, notConfigured } from '../../utils/errors.js';

/**
 * Google OAuth for per-user mailbox access (§44).
 *
 * Scope is `gmail.send` only — the narrowest scope that exists for sending.
 * Codixa can therefore never read, list or delete a user's mail, which is the
 * "minimal permissions" requirement of §44 taken literally.
 */
export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const USERINFO_SCOPE = 'https://www.googleapis.com/auth/userinfo.email';

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI);
}

function requireConfig() {
  if (!isGoogleOAuthConfigured()) {
    throw notConfigured(
      'EMAIL_NOT_CONFIGURED',
      'Gmail connection is not configured on this server. GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI must be set.',
    );
  }
  return {
    clientId: env.GOOGLE_CLIENT_ID!,
    clientSecret: env.GOOGLE_CLIENT_SECRET!,
    redirectUri: env.GOOGLE_REDIRECT_URI!,
  };
}

/**
 * The `state` parameter carries the user id and is HMAC-signed. Without a
 * signature an attacker could hand a victim a callback URL that attaches the
 * attacker's mailbox to the victim's account (OAuth CSRF).
 */
export function createState(userId: string): string {
  const issuedAt = Date.now();
  const payload = `${userId}.${issuedAt}`;
  const signature = createHmac('sha256', env.JWT_SECRET).update(payload).digest('base64url');
  return Buffer.from(`${payload}.${signature}`).toString('base64url');
}

const STATE_TTL_MS = 10 * 60 * 1000;

export function verifyState(state: string): string {
  let decoded: string;
  try {
    decoded = Buffer.from(state, 'base64url').toString('utf8');
  } catch {
    throw badRequest('Malformed OAuth state');
  }

  const [userId, issuedAt, signature] = decoded.split('.');
  if (!userId || !issuedAt || !signature) throw badRequest('Malformed OAuth state');

  const expected = createHmac('sha256', env.JWT_SECRET).update(`${userId}.${issuedAt}`).digest('base64url');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw badRequest('OAuth state signature is invalid');
  }
  if (Date.now() - Number(issuedAt) > STATE_TTL_MS) {
    throw badRequest('This connection link has expired. Start again.');
  }

  return userId;
}

export function buildAuthUrl(userId: string): string {
  const { clientId, redirectUri } = requireConfig();

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: `${GMAIL_SEND_SCOPE} ${USERINFO_SCOPE}`,
    // `offline` + `consent` is what actually returns a refresh token. Without
    // `prompt=consent` Google omits it on every reconnection after the first,
    // leaving the account unusable once the access token expires.
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: createState(userId),
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
  scopes: string[];
}

export async function exchangeCode(code: string): Promise<TokenResponse> {
  const { clientId, clientSecret, redirectUri } = requireConfig();

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const body = (await response.json()) as Record<string, any>;
  if (!response.ok) {
    throw new AppError(400, 'VALIDATION_ERROR', `Google rejected the authorisation: ${body.error_description ?? body.error ?? response.status}`);
  }

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? null,
    expiresIn: body.expires_in ?? 3600,
    scopes: String(body.scope ?? '').split(' ').filter(Boolean),
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const { clientId, clientSecret } = requireConfig();

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const body = (await response.json()) as Record<string, any>;
  if (!response.ok) {
    // `invalid_grant` means the user revoked access or changed their password.
    // That is a permanent state, not a transient failure, and the caller marks
    // the account revoked rather than retrying.
    throw new AppError(
      401,
      'UNAUTHENTICATED',
      body.error === 'invalid_grant'
        ? 'Gmail access was revoked. Reconnect the mailbox in Settings → Email.'
        : `Could not refresh Gmail access: ${body.error_description ?? body.error}`,
    );
  }

  return body.access_token as string;
}

/** Reads the address of the mailbox that was just connected. */
export async function fetchUserEmail(accessToken: string): Promise<string> {
  const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) throw badRequest('Could not read the connected Google account');
  const body = (await response.json()) as { email?: string };
  if (!body.email) throw badRequest('Google did not return an email address');
  return body.email.toLowerCase();
}
