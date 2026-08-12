import * as authService from '../services/authService.js';
import * as audit from '../services/auditService.js';
import { REFRESH_COOKIE, refreshCookieOptions } from '../services/tokenService.js';
import { asyncHandler, sendCreated, sendOk } from '../utils/http.js';
import { unauthenticated } from '../utils/errors.js';

export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(req.body);
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
  await audit.record(req, { action: 'auth.register', entityType: 'User', entityId: user.id });
  sendCreated(res, { user, accessToken }, 'Account created');
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  try {
    const { user, accessToken, refreshToken } = await authService.login(email, password);
    res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
    await audit.record(req, { action: 'auth.login', entityType: 'User', entityId: user.id });
    sendOk(res, { user, accessToken }, 'Signed in');
  } catch (error) {
    // Failed attempts are worth recording, but never with the password.
    await audit.record(req, {
      action: 'auth.login',
      outcome: 'failure',
      metadata: { email },
    });
    throw error;
  }
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw unauthenticated('No refresh token');
  const { user, accessToken, refreshToken } = await authService.refresh(token);
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
  sendOk(res, { user, accessToken }, 'Session refreshed');
});

export const logout = asyncHandler(async (req, res) => {
  if (req.auth) await authService.logout(req.auth.sub);
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined } as never);
  await audit.record(req, { action: 'auth.logout' });
  sendOk(res, null, 'Signed out');
});

export const me = asyncHandler(async (req, res) => {
  sendOk(res, await authService.getCurrentUser(req.auth!.sub), 'Current user');
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.auth!.sub, req.body.currentPassword, req.body.newPassword);
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined } as never);
  await audit.record(req, { action: 'auth.change_password', entityType: 'User', entityId: req.auth!.sub });
  sendOk(res, null, 'Password changed. Please sign in again.');
});
