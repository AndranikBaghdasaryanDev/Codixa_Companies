import type { Request, RequestHandler, Response } from 'express';

/** Uniform success envelope (§57). */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendOk<T>(
  res: Response,
  data: T,
  message = 'Success',
  meta?: PaginationMeta,
  statusCode = 200,
): void {
  res.status(statusCode).json(meta ? { success: true, data, message, meta } : { success: true, data, message });
}

export function sendCreated<T>(res: Response, data: T, message = 'Created'): void {
  sendOk(res, data, message, undefined, 201);
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}

/**
 * Wraps an async handler so a rejected promise reaches the error middleware
 * instead of hanging the request. Express 4 does not do this itself.
 */
export function asyncHandler(
  handler: (req: Request, res: Response) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res).catch(next);
  };
}

export function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0]!.trim();
  return req.ip ?? 'unknown';
}
