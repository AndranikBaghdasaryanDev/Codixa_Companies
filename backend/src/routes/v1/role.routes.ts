import { Router } from 'express';
import * as controller from '../../controllers/adminControllers.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../validators/companyValidators.js';
import { roleCreateSchema, roleUpdateSchema } from '../../validators/adminValidators.js';

export const roleRouter = Router();

roleRouter.use(requireAuth);

roleRouter.get('/', requirePermission('roles.read'), controller.listRoles);
roleRouter.get('/permissions', requirePermission('roles.read'), controller.getPermissionCatalog);
roleRouter.get(
  '/:id',
  requirePermission('roles.read'),
  validate({ params: objectIdParamSchema }),
  controller.getRole,
);

roleRouter.post(
  '/',
  requirePermission('roles.create'),
  validate({ body: roleCreateSchema }),
  controller.createRole,
);

roleRouter.patch(
  '/:id',
  requirePermission('roles.update'),
  validate({ params: objectIdParamSchema, body: roleUpdateSchema }),
  controller.updateRole,
);

roleRouter.delete(
  '/:id',
  requirePermission('roles.delete'),
  validate({ params: objectIdParamSchema }),
  controller.deleteRole,
);
