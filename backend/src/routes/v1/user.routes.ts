import { Router } from 'express';
import * as controller from '../../controllers/adminControllers.js';
import { requireAuth, requirePermission, requireSelfOrPermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../validators/companyValidators.js';
import {
  completeProfileSchema,
  resetPasswordSchema,
  userCreateSchema,
  userListQuerySchema,
  userUpdateSchema,
} from '../../validators/adminValidators.js';

export const userRouter = Router();

userRouter.use(requireAuth);

/** §21 — every authenticated user may complete their own profile. */
userRouter.post(
  '/me/complete-profile',
  validate({ body: completeProfileSchema }),
  controller.completeOwnProfile,
);

userRouter.get(
  '/',
  requirePermission('users.read'),
  validate({ query: userListQuerySchema }),
  controller.listUsers,
);

// A user may always read their own record; reading anyone else's needs the
// permission (§92).
userRouter.get(
  '/:id',
  validate({ params: objectIdParamSchema }),
  requireSelfOrPermission((req) => req.params.id, 'users.read'),
  controller.getUser,
);

userRouter.post(
  '/',
  requirePermission('users.create'),
  validate({ body: userCreateSchema }),
  controller.createUser,
);

userRouter.patch(
  '/:id',
  requirePermission('users.update'),
  validate({ params: objectIdParamSchema, body: userUpdateSchema }),
  controller.updateUser,
);

userRouter.post(
  '/:id/reset-password',
  requirePermission('users.update'),
  validate({ params: objectIdParamSchema, body: resetPasswordSchema }),
  controller.resetUserPassword,
);

userRouter.delete(
  '/:id',
  requirePermission('users.delete'),
  validate({ params: objectIdParamSchema }),
  controller.deleteUser,
);
