import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { DEFAULT_USER_ROLE, expandPermissions } from '../config/permissions.js';
import { conflict, invalidCredentials, forbidden, notFound } from '../utils/errors.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  type AccessTokenPayload,
} from './tokenService.js';

const BCRYPT_ROUNDS = 12;

export interface PublicUser {
  id: string;
  name: string;
  surname: string | null;
  email: string;
  role: { id: string; name: string };
  permissions: string[];
  status: string;
  profileImage: string | null;
  profession: string | null;
  profileCompleted: boolean;
  mustChangePassword: boolean;
}

interface RoleLike {
  _id: Types.ObjectId;
  name: string;
  permissions: string[];
}

function toPublicUser(user: Record<string, any>, role: RoleLike): PublicUser {
  return {
    id: String(user._id),
    name: user.name,
    surname: user.surname ?? null,
    email: user.email,
    role: { id: String(role._id), name: role.name },
    permissions: expandPermissions(role.permissions),
    status: user.status,
    profileImage: user.profileImage ?? null,
    profession: user.profession ?? null,
    profileCompleted: Boolean(user.profileCompleted),
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

function buildTokens(user: Record<string, any>, role: RoleLike) {
  const payload: AccessTokenPayload = {
    sub: String(user._id),
    email: user.email,
    role: String(role._id),
    roleName: role.name,
    // The raw list, wildcards included — `hasPermission` understands them and
    // the token stays small even for SuperAdmin.
    permissions: role.permissions,
  };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken({ sub: String(user._id), version: user.tokenVersion ?? 0 }),
  };
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function register(input: {
  name: string;
  surname?: string;
  email: string;
  password: string;
}): Promise<{ user: PublicUser; accessToken: string; refreshToken: string }> {
  const existing = await User.findOne({ email: input.email.toLowerCase() }).lean();
  if (existing) throw conflict('An account with this email already exists', { field: 'email' });

  const role = await Role.findOne({ name: DEFAULT_USER_ROLE }).lean();
  if (!role) throw notFound('Default role — run `npm run seed` first');

  const user = await User.create({
    name: input.name,
    surname: input.surname ?? null,
    email: input.email.toLowerCase(),
    passwordHash: await hashPassword(input.password),
    role: role._id,
    status: 'active',
  });

  const plain = user.toObject();
  return { user: toPublicUser(plain, role as RoleLike), ...buildTokens(plain, role as RoleLike) };
}

export async function login(
  email: string,
  password: string,
): Promise<{ user: PublicUser; accessToken: string; refreshToken: string }> {
  // `passwordHash` is `select: false`, so it must be asked for explicitly.
  const user = await User.findOne({ email: email.toLowerCase(), deletedAt: null })
    .select('+passwordHash')
    .lean();

  // Compare against a dummy hash when the user is absent so a missing account
  // and a wrong password take the same time — no user enumeration by timing.
  const hash = user?.passwordHash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';
  const matches = await bcrypt.compare(password, hash);
  if (!user || !matches) throw invalidCredentials();

  if (user.status === 'disabled') throw forbidden('This account has been disabled');

  const role = await Role.findById(user.role).lean();
  if (!role) throw notFound('Role');

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  return { user: toPublicUser(user, role as RoleLike), ...buildTokens(user, role as RoleLike) };
}

export async function refresh(
  token: string,
): Promise<{ user: PublicUser; accessToken: string; refreshToken: string }> {
  const payload = verifyRefreshToken(token);
  const user = await User.findOne({ _id: payload.sub, deletedAt: null }).lean();
  if (!user) throw invalidCredentials('Session is no longer valid');

  // A logout or password change bumps `tokenVersion`, invalidating every
  // refresh token issued before it (§54 refresh rotation).
  if ((user.tokenVersion ?? 0) !== payload.version) {
    throw invalidCredentials('Session has been revoked');
  }
  if (user.status === 'disabled') throw forbidden('This account has been disabled');

  const role = await Role.findById(user.role).lean();
  if (!role) throw notFound('Role');

  return { user: toPublicUser(user, role as RoleLike), ...buildTokens(user, role as RoleLike) };
}

/** Revokes every outstanding session for the user. */
export async function logout(userId: string): Promise<void> {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash').lean();
  if (!user) throw notFound('User');

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) throw invalidCredentials('Current password is incorrect');

  await User.updateOne(
    { _id: userId },
    {
      $set: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
      $inc: { tokenVersion: 1 },
    },
  );
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await User.findOne({ _id: userId, deletedAt: null }).lean();
  if (!user) throw notFound('User');
  const role = await Role.findById(user.role).lean();
  if (!role) throw notFound('Role');
  return toPublicUser(user, role as RoleLike);
}

export { toPublicUser };
