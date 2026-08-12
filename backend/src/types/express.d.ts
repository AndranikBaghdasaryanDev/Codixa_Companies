import type { AccessTokenPayload } from '../services/tokenService.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by `requireAuth`. Absent on public routes. */
      auth?: AccessTokenPayload;
    }
  }
}

export {};
