import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { PERMISSION_SET, expandPermissions } from '../config/permissions.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';

function assertKnownPermissions(permissions: string[]): void {
  const unknown = permissions.filter(
    (permission) =>
      permission !== '*' && !permission.endsWith('.*') && !PERMISSION_SET.has(permission),
  );
  if (unknown.length > 0) {
    throw badRequest('Unknown permission(s)', { permissions: unknown });
  }
}

export async function list() {
  const roles = await Role.find({ deletedAt: null }).sort({ isSystem: -1, name: 1 }).lean();
  const counts = await User.aggregate<{ _id: unknown; count: number }>([
    { $match: { deletedAt: null } },
    { $group: { _id: '$role', count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((entry) => [String(entry._id), entry.count]));

  return roles.map((role) => ({
    ...role,
    userCount: countById.get(String(role._id)) ?? 0,
    effectivePermissions: expandPermissions(role.permissions),
  }));
}

export async function getById(id: string) {
  const role = await Role.findOne({ _id: id, deletedAt: null }).lean();
  if (!role) throw notFound('Role');
  return { ...role, effectivePermissions: expandPermissions(role.permissions) };
}

export async function create(input: { name: string; description?: string; permissions: string[] }) {
  assertKnownPermissions(input.permissions);
  const existing = await Role.findOne({ name: input.name, deletedAt: null }).lean();
  if (existing) throw conflict('A role with this name already exists', { field: 'name' });

  return (
    await Role.create({
      name: input.name,
      description: input.description ?? null,
      permissions: input.permissions,
      isSystem: false,
    })
  ).toObject();
}

export async function update(
  id: string,
  input: { name?: string; description?: string; permissions?: string[] },
) {
  const role = await Role.findById(id);
  if (!role || role.deletedAt) throw notFound('Role');

  // System roles keep their identity and their power. Renaming SuperAdmin or
  // stripping its `*` would lock every administrator out of the platform.
  if (role.isSystem) {
    if (input.name && input.name !== role.name) {
      throw forbidden('System roles cannot be renamed');
    }
    if (input.permissions && role.name === 'SuperAdmin') {
      throw forbidden('SuperAdmin permissions cannot be modified');
    }
  }

  if (input.permissions) assertKnownPermissions(input.permissions);
  if (input.name) role.name = input.name;
  if (input.description !== undefined) role.description = input.description;
  if (input.permissions) role.permissions = input.permissions;

  await role.save();
  return role.toObject();
}

export async function remove(id: string) {
  const role = await Role.findById(id);
  if (!role || role.deletedAt) throw notFound('Role');
  if (role.isSystem) throw forbidden('System roles cannot be deleted');

  const inUse = await User.countDocuments({ role: role._id, deletedAt: null });
  if (inUse > 0) {
    throw conflict(`${inUse} user(s) still hold this role. Reassign them first.`, { userCount: inUse });
  }

  role.deletedAt = new Date();
  await role.save();
  return { id };
}
