import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { hasAllPermissions, hasAnyPermission } from '../config/permissions.js';
import { forbidden, unauthenticated } from '../utils/errors.js';
import { verifyAccessToken } from '../services/tokenService.js';

function readBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/** Rejects the request unless a valid access token is present. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = readBearer(req);
  if (!token) return next(unauthenticated());
  try {
    req.auth = verifyAccessToken(token);
    next();
  } catch (error) {
    next(error);
  }
};

/** Attaches `req.auth` when a token is present but never rejects. */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const token = readBearer(req);
  if (!token) return next();
  try {
    req.auth = verifyAccessToken(token);
  } catch {
    // An invalid token on a public route is simply an anonymous request.
  }
  next();
};

/**
 * The backend is always authoritative (§79/§80) — the frontend's permission
 * list is only ever used to hide navigation.
 */
export function requirePermission(...required: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthenticated());
    if (!hasAllPermissions(req.auth.permissions, required)) {
      return next(forbidden(`Missing permission: ${required.join(', ')}`));
    }
    next();
  };
}

export function requireAnyPermission(...required: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthenticated());
    if (!hasAnyPermission(req.auth.permissions, required)) {
      return next(forbidden(`Missing one of: ${required.join(', ')}`));
    }
    next();
  };
}

/**
 * Allows access when the caller owns the resource, or holds the given
 * permission. Used for private resources such as CVs and applications (§92).
 */
export function requireSelfOrPermission(
  getOwnerId: (req: Request) => string | undefined,
  permission: string,
): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(unauthenticated());
    const ownerId = getOwnerId(req);
    if (ownerId && ownerId === req.auth.sub) return next();
    if (hasAnyPermission(req.auth.permissions, [permission])) return next();
    next(forbidden());
  };
}
