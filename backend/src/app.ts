import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { join } from 'node:path';

import { PUBLIC_PREFIX, UPLOADS_ROOT } from './integrations/storage/LocalStorageProvider.js';

import { env, isProduction } from './config/env.js';
import { v1Router } from './routes/v1/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { generalLimiter } from './middleware/rateLimit.js';

export function createApp() {
  const app = express();

  // Behind Vercel/Render/Fly the client IP arrives in X-Forwarded-For; without
  // this the rate limiter would bucket every request under the proxy's address.
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim());
  app.use(
    cors({
      origin(origin, callback) {
        // No Origin header: same-origin, curl, or a server-to-server call.
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        // Reject by omitting the CORS headers, not by throwing: an exception
        // here surfaces as a confusing 500, whereas this lets the browser block
        // the response for the correct reason.
        callback(null, false);
      },
      credentials: true, // required for the refresh-token cookie
    }),
  );

  // Public assets only — the `public/` prefix inside the uploads root. Private
  // files (CVs) live outside it and are never reachable this way.
  app.use(
    '/static',
    express.static(join(UPLOADS_ROOT, PUBLIC_PREFIX), {
      maxAge: '7d',
      index: false,
      dotfiles: 'deny',
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(morgan(isProduction ? 'combined' : 'dev'));
  app.use(generalLimiter);

  app.get('/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok', service: 'Codixa Companies API' }, message: 'OK' });
  });

  app.use('/api/v1', v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
