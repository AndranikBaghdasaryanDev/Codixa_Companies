import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError, unauthenticated } from '../utils/errors.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: string;
  roleName: string;
  permissions: string[];
}

export interface RefreshTokenPayload {
  sub: string;
  version: number;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: 'codixa-companies',
  } as SignOptions);
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    issuer: 'codixa-companies',
  } as SignOptions);
}

function verify<T>(token: string, secret: string): T {
  try {
    return jwt.verify(token, secret, { issuer: 'codixa-companies' }) as T;
  } catch (error) {
    if ((error as Error).name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Token has expired');
    }
    throw unauthenticated('Invalid token');
  }
}

export const verifyAccessToken = (token: string): AccessTokenPayload =>
  verify<AccessTokenPayload>(token, env.JWT_SECRET);

export const verifyRefreshToken = (token: string): RefreshTokenPayload =>
  verify<RefreshTokenPayload>(token, env.JWT_REFRESH_SECRET);

export const REFRESH_COOKIE = 'codixa_refresh';

export function refreshCookieOptions(): {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax' | 'none';
  path: string;
  maxAge: number;
} {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    // The frontend is deployed to a different origin than the API, so a
    // production cookie must be SameSite=None to survive the cross-site XHR.
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/v1/auth',
    maxAge: parseDuration(env.JWT_REFRESH_EXPIRES_IN),
  };
}

/** `7d` / `15m` / `3600` → milliseconds. */
export function parseDuration(value: string): number {
  const match = /^(\d+)\s*([smhd])?$/.exec(value.trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2] ?? 's';
  const multipliers: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * (multipliers[unit] ?? 1000);
}
