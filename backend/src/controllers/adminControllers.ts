import * as roleService from '../services/roleService.js';
import * as userService from '../services/userService.js';
import * as audit from '../services/auditService.js';
import { Category } from '../models/Category.js';
import { PERMISSIONS, RESOURCES } from '../config/permissions.js';
import { validatedQuery } from '../middleware/validate.js';
import { asyncHandler, sendCreated, sendOk } from '../utils/http.js';
import { notFound } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';

// ── Roles ────────────────────────────────────────────────────────────────────

export const listRoles = asyncHandler(async (_req, res) => {
  sendOk(res, await roleService.list(), 'Roles retrieved');
});

export const getRole = asyncHandler(async (req, res) => {
  sendOk(res, await roleService.getById(String(req.params.id)), 'Role retrieved');
});

/** Feeds the permission matrix UI of §19 so the frontend never hardcodes it. */
export const getPermissionCatalog = asyncHandler(async (_req, res) => {
  const matrix = RESOURCES.map((resource) => ({
    resource,
    permissions: PERMISSIONS.filter((permission) => permission.startsWith(`${resource}.`)),
  })).filter((entry) => entry.permissions.length > 0);

  sendOk(res, { resources: matrix, all: PERMISSIONS }, 'Permission catalog');
});

export const createRole = asyncHandler(async (req, res) => {
  const role = await roleService.create(req.body);
  await audit.record(req, {
    action: 'role.create',
    entityType: 'Role',
    entityId: String(role._id),
    metadata: { name: role.name, permissions: role.permissions },
  });
  sendCreated(res, role, 'Role created');
});

export const updateRole = asyncHandler(async (req, res) => {
  const role = await roleService.update(String(req.params.id), req.body);
  await audit.record(req, {
    action: 'role.update',
    entityType: 'Role',
    entityId: String(req.params.id),
    metadata: { fields: Object.keys(req.body ?? {}) },
  });
  sendOk(res, role, 'Role updated');
});

export const deleteRole = asyncHandler(async (req, res) => {
  const result = await roleService.remove(String(req.params.id));
  await audit.record(req, { action: 'role.delete', entityType: 'Role', entityId: String(req.params.id) });
  sendOk(res, result, 'Role deleted');
});

// ── Users ────────────────────────────────────────────────────────────────────

export const listUsers = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.list(validatedQuery(req));
  sendOk(res, items, 'Users retrieved', meta);
});

export const getUser = asyncHandler(async (req, res) => {
  sendOk(res, await userService.getById(String(req.params.id)), 'User retrieved');
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.create(req.body);
  await audit.record(req, {
    action: 'user.create',
    entityType: 'User',
    entityId: String(user._id),
    metadata: { email: req.body.email, role: req.body.role },
  });
  sendCreated(res, user, 'User created');
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.update(String(req.params.id), req.body, req.auth!.sub);
  await audit.record(req, {
    action: 'user.update',
    entityType: 'User',
    entityId: String(req.params.id),
    metadata: { fields: Object.keys(req.body ?? {}) },
  });
  sendOk(res, user, 'User updated');
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const result = await userService.resetPassword(String(req.params.id), req.body.newPassword);
  await audit.record(req, {
    action: 'user.reset_password',
    entityType: 'User',
    entityId: String(req.params.id),
  });
  sendOk(res, result, 'Password reset. The user must change it at next sign-in.');
});

export const deleteUser = asyncHandler(async (req, res) => {
  const result = await userService.softDelete(String(req.params.id), req.auth!.sub);
  await audit.record(req, { action: 'user.delete', entityType: 'User', entityId: String(req.params.id) });
  sendOk(res, result, 'User deleted');
});

export const completeOwnProfile = asyncHandler(async (req, res) => {
  const user = await userService.completeProfile(req.auth!.sub, req.body);
  sendOk(res, user, 'Profile completed');
});

// ── Categories ───────────────────────────────────────────────────────────────

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ deletedAt: null })
    .sort({ companyCount: -1, name: 1 })
    .lean();
  sendOk(res, categories, 'Categories retrieved');
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create({
    name: req.body.name,
    slug: req.body.slug ?? slugify(req.body.name),
    description: req.body.description ?? null,
    isSystem: false,
  });
  await audit.record(req, {
    action: 'category.create',
    entityType: 'Category',
    entityId: String(category._id),
    metadata: { name: category.name },
  });
  sendCreated(res, category.toObject(), 'Category created');
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOneAndUpdate(
    { _id: req.params.id, deletedAt: null },
    { $set: req.body },
    { new: true },
  ).lean();
  if (!category) throw notFound('Category');
  await audit.record(req, {
    action: 'category.update',
    entityType: 'Category',
    entityId: String(req.params.id),
  });
  sendOk(res, category, 'Category updated');
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ _id: req.params.id, deletedAt: null });
  if (!category) throw notFound('Category');
  // System categories were derived from the source dataset; removing one would
  // orphan the companies that reference it.
  if (category.isSystem) {
    sendOk(res, { id: req.params.id }, 'System categories cannot be deleted');
    return;
  }
  category.deletedAt = new Date();
  await category.save();
  await audit.record(req, {
    action: 'category.delete',
    entityType: 'Category',
    entityId: String(req.params.id),
  });
  sendOk(res, { id: req.params.id }, 'Category deleted');
});
