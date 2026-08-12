import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/errors.js';
import { AiUpstreamError } from '../integrations/ai/GeminiProvider.js';
import { isProduction } from '../config/env.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} does not exist` },
  });
};

/**
 * Central error middleware (§62). Only `AppError` is trusted to be
 * client-safe; everything else is reduced to a generic 500 and logged
 * server-side, and stack traces never cross the wire in production (§54).
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  // An upstream model failure is not our bug: report it as a 503 the client can
  // act on, with the SDK's stack left out of the response.
  if (error instanceof AiUpstreamError) {
    res.status(503).json({
      success: false,
      error: { code: 'AI_UPSTREAM_ERROR', message: error.message, details: { providerStatus: error.status } },
    });
    return;
  }

  // Duplicate key — surfaced as a 409 with the offending field, no driver text.
  if (typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000) {
    const keyPattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
    const field = Object.keys(keyPattern)[0] ?? 'field';
    res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: `A record with this ${field} already exists`, details: { field } },
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Document validation failed',
        details: Object.entries(error.errors).map(([path, err]) => ({ path, message: err.message })),
      },
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: `Invalid value for ${error.path}`, details: { path: error.path } },
    });
    return;
  }

  console.error('[unhandled]', error);
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      ...(isProduction ? {} : { details: { message: (error as Error)?.message, stack: (error as Error)?.stack } }),
    },
  });
};
