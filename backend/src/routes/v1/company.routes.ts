import { Router } from 'express';
import * as controller from '../../controllers/companyController.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  companyCreateSchema,
  companyListQuerySchema,
  companyUpdateSchema,
  idOrSlugParamSchema,
  objectIdParamSchema,
} from '../../validators/companyValidators.js';

export const companyRouter = Router();

// Reads are public but still run `optionalAuth`, because an authenticated
// administrator sees hidden and soft-deleted records that anonymous callers
// must not (see the controller).
companyRouter.get(
  '/',
  optionalAuth,
  validate({ query: companyListQuerySchema }),
  controller.listCompanies,
);
companyRouter.get('/filters', controller.getFilterOptions);
companyRouter.get(
  '/:idOrSlug',
  optionalAuth,
  validate({ params: idOrSlugParamSchema }),
  controller.getCompany,
);

companyRouter.post(
  '/',
  requireAuth,
  requirePermission('companies.create'),
  validate({ body: companyCreateSchema }),
  controller.createCompany,
);

companyRouter.patch(
  '/:id',
  requireAuth,
  requirePermission('companies.update'),
  validate({ params: objectIdParamSchema, body: companyUpdateSchema }),
  controller.updateCompany,
);

companyRouter.delete(
  '/:id',
  requireAuth,
  requirePermission('companies.delete'),
  validate({ params: objectIdParamSchema }),
  controller.deleteCompany,
);

companyRouter.post(
  '/:id/restore',
  requireAuth,
  requirePermission('companies.update'),
  validate({ params: objectIdParamSchema }),
  controller.restoreCompany,
);
