import { Router } from 'express';
import * as controller from '../../controllers/adminControllers.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../validators/companyValidators.js';
import { categoryCreateSchema, categoryUpdateSchema } from '../../validators/adminValidators.js';

export const categoryRouter = Router();

categoryRouter.get('/', controller.listCategories);

categoryRouter.post(
  '/',
  requireAuth,
  requirePermission('categories.manage'),
  validate({ body: categoryCreateSchema }),
  controller.createCategory,
);

categoryRouter.patch(
  '/:id',
  requireAuth,
  requirePermission('categories.manage'),
  validate({ params: objectIdParamSchema, body: categoryUpdateSchema }),
  controller.updateCategory,
);

categoryRouter.delete(
  '/:id',
  requireAuth,
  requirePermission('categories.manage'),
  validate({ params: objectIdParamSchema }),
  controller.deleteCategory,
);
