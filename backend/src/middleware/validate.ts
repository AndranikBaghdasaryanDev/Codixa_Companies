import type { RequestHandler } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';
import { badRequest } from '../utils/errors.js';

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/**
 * The injection boundary (§54). A repository only ever receives values that
 * came out of a zod schema, so a raw `req.query` object — the vector for
 * MongoDB operator injection — can never reach a query.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) {
        // `req.query` is a getter in Express 5 and read-only in some setups, so
        // the parsed result is stashed rather than assigned back.
        Object.defineProperty(req, 'validatedQuery', {
          value: schemas.query.parse(req.query),
          configurable: true,
          enumerable: false,
        });
      }
      if (schemas.body) req.body = schemas.body.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return next(
          badRequest(
            'Request validation failed',
            error.issues.map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
            })),
          ),
        );
      }
      next(error);
    }
  };
}

/** Typed accessor for whatever `validate({ query })` produced. */
export function validatedQuery<T>(req: { validatedQuery?: unknown; query: unknown }): T {
  return (req.validatedQuery ?? req.query) as T;
}
