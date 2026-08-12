import { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { hashPassword } from './authService.js';
import { escapeRegex } from '../repositories/companyRepository.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { SUPERADMIN_ROLE } from '../config/permissions.js';

export interface UserListQuery {
  page: number;
  limit: number;
  search?: string;
  role?: string;
  status?: string;
  includeDeleted?: boolean;
}

export async function list(query: UserListQuery) {
  const filter: Record<string, unknown> = {};
  if (!query.includeDeleted) filter.deletedAt = null;
  if (query.status) filter.status = query.status;
  if (query.role) {
    filter.role = Types.ObjectId.isValid(query.role)
      ? new Types.ObjectId(query.role)
      : (await Role.findOne({ name: query.role }).select('_id').lean())?._id;
  }
  if (query.search) {
    const term = escapeRegex(query.search.trim());
    filter.$or = [
      { name: { $regex: term, $options: 'i' } },
      { surname: { $regex: term, $options: 'i' } },
      { email: { $regex: term, $options: 'i' } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    User.find(filter).populate('role', 'name').sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    User.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page: query.page, limit: query.limit, total, totalPages: Math.max(1, Math.ceil(total / query.limit)) },
  };
}

export async function getById(id: string) {
  const user = await User.findOne({ _id: id }).populate('role', 'name permissions').lean();
  if (!user) throw notFound('User');
  return user;
}

export async function create(input: {
  name: string;
  surname?: string;
  email: string;
  password: string;
  role: string;
  status?: 'active' | 'disabled' | 'invited';
}) {
  const existing = await User.findOne({ email: input.email.toLowerCase() }).lean();
  if (existing) throw conflict('An account with this email already exists', { field: 'email' });

  const role = Types.ObjectId.isValid(input.role)
    ? await Role.findById(input.role).lean()
    : await Role.findOne({ name: input.role }).lean();
  if (!role) throw notFound('Role');

  const user = await User.create({
    name: input.name,
    surname: input.surname ?? null,
    email: input.email.toLowerCase(),
    passwordHash: await hashPassword(input.password),
    role: role._id,
    status: input.status ?? 'active',
    // An administrator-chosen password is a temporary credential (§69).
    mustChangePassword: true,
  });

  const created = user.toObject() as Record<string, unknown>;
  delete created.passwordHash;
  return created;
}

export async function update(
  id: string,
  input: Record<string, unknown>,
  actingUserId: string,
) {
  const user = await User.findById(id);
  if (!user || user.deletedAt) throw notFound('User');

  if (input.role) {
    const role = Types.ObjectId.isValid(String(input.role))
      ? await Role.findById(String(input.role)).lean()
      : await Role.findOne({ name: String(input.role) }).lean();
    if (!role) throw notFound('Role');

    // Guard against an administrator demoting themselves out of the last
    // SuperAdmin seat and leaving the platform unadministerable.
    if (String(user._id) === actingUserId && role.name !== SUPERADMIN_ROLE) {
      await assertNotLastSuperAdmin(user);
    }
    user.role = role._id;
  }

  if (input.status === 'disabled') {
    if (String(user._id) === actingUserId) throw forbidden('You cannot disable your own account');
    await assertNotLastSuperAdmin(user);
    // Disabling must also end any live session immediately.
    user.tokenVersion += 1;
  }

  for (const field of ['name', 'surname', 'phone', 'profession', 'position', 'bio', 'status'] as const) {
    if (input[field] !== undefined) (user as never as Record<string, unknown>)[field] = input[field];
  }

  await user.save();
  const plain = user.toObject() as Record<string, unknown>;
  delete plain.passwordHash;
  return plain;
}

export async function resetPassword(id: string, newPassword: string) {
  const user = await User.findById(id);
  if (!user || user.deletedAt) throw notFound('User');

  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = true;
  user.tokenVersion += 1; // revoke existing sessions
  await user.save();
  return { id };
}

export async function softDelete(id: string, actingUserId: string) {
  if (id === actingUserId) throw forbidden('You cannot delete your own account');
  const user = await User.findById(id);
  if (!user || user.deletedAt) throw notFound('User');

  await assertNotLastSuperAdmin(user);

  user.deletedAt = new Date();
  user.status = 'disabled';
  user.tokenVersion += 1;
  await user.save();
  return { id };
}

async function assertNotLastSuperAdmin(user: { role: Types.ObjectId }): Promise<void> {
  const superAdminRole = await Role.findOne({ name: SUPERADMIN_ROLE }).select('_id').lean();
  if (!superAdminRole || String(user.role) !== String(superAdminRole._id)) return;

  const remaining = await User.countDocuments({
    role: superAdminRole._id,
    deletedAt: null,
    status: 'active',
  });
  if (remaining <= 1) {
    throw forbidden('This is the last active SuperAdmin. Promote another user first.');
  }
}

export async function completeProfile(id: string, input: Record<string, unknown>) {
  const user = await User.findByIdAndUpdate(
    id,
    { $set: { ...input, profileCompleted: true } },
    { new: true },
  ).lean();
  if (!user) throw notFound('User');
  return user;
}
