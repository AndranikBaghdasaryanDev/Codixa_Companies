import { Router } from 'express';
import * as controller from '../../controllers/platformControllers.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { aiLimiter, uploadLimiter } from '../../middleware/rateLimit.js';
import { objectIdParamSchema } from '../../validators/companyValidators.js';
import {
  aiHistoryQuerySchema,
  aiSearchBodySchema,
  applicationCreateSchema,
  applicationListQuerySchema,
  applicationStatusSchema,
  auditQuerySchema,
  boardKeyParamSchema,
  companyIdParamSchema,
  cvRenameSchema,
  jobListQuerySchema,
  leaderboardQuerySchema,
  notificationListQuerySchema,
} from '../../validators/platformValidators.js';

// ── Jobs ─────────────────────────────────────────────────────────────────────
export const jobRouter = Router();

jobRouter.get('/', optionalAuth, validate({ query: jobListQuerySchema }), controller.listJobs);
jobRouter.get('/providers', requireAuth, requirePermission('jobs.read'), controller.listJobProviders);
jobRouter.get('/:id', optionalAuth, validate({ params: objectIdParamSchema }), controller.getJob);
jobRouter.post(
  '/sync/:id',
  requireAuth,
  requirePermission('jobs.create'),
  validate({ params: objectIdParamSchema }),
  controller.syncCompanyJobs,
);

// ── CVs ──────────────────────────────────────────────────────────────────────
export const cvRouter = Router();

cvRouter.use(requireAuth);

cvRouter.get('/', requirePermission('cv.read'), controller.listCvs);
cvRouter.post(
  '/',
  requirePermission('cv.create'),
  uploadLimiter,
  controller.cvUpload.single('file'),
  controller.uploadCv,
);
cvRouter.get(
  '/:id/file',
  requirePermission('cv.read'),
  validate({ params: objectIdParamSchema }),
  controller.downloadCv,
);
cvRouter.patch(
  '/:id',
  requirePermission('cv.read'),
  validate({ params: objectIdParamSchema, body: cvRenameSchema }),
  controller.renameCv,
);
cvRouter.post(
  '/:id/default',
  requirePermission('cv.read'),
  validate({ params: objectIdParamSchema }),
  controller.setDefaultCv,
);
cvRouter.delete(
  '/:id',
  requirePermission('cv.delete'),
  validate({ params: objectIdParamSchema }),
  controller.deleteCv,
);

// ── Favorites ────────────────────────────────────────────────────────────────
export const favoriteRouter = Router();

favoriteRouter.use(requireAuth, requirePermission('favorites.read'));

favoriteRouter.get('/', controller.listFavorites);
favoriteRouter.post('/:companyId', validate({ params: companyIdParamSchema }), controller.addFavorite);
favoriteRouter.delete('/:companyId', validate({ params: companyIdParamSchema }), controller.removeFavorite);

// ── Applications ─────────────────────────────────────────────────────────────
export const applicationRouter = Router();

applicationRouter.use(requireAuth);

applicationRouter.get('/', validate({ query: applicationListQuerySchema }), controller.listApplications);
applicationRouter.get('/requested-companies', controller.requestedCompanies);
applicationRouter.post('/', validate({ body: applicationCreateSchema }), controller.createApplication);
applicationRouter.get('/:id', validate({ params: objectIdParamSchema }), controller.getApplication);
applicationRouter.patch(
  '/:id/status',
  validate({ params: objectIdParamSchema, body: applicationStatusSchema }),
  controller.updateApplicationStatus,
);

// ── Notifications ────────────────────────────────────────────────────────────
export const notificationRouter = Router();

notificationRouter.use(requireAuth, requirePermission('notifications.read'));

notificationRouter.get('/', validate({ query: notificationListQuerySchema }), controller.listNotifications);
notificationRouter.post('/read-all', controller.markAllNotificationsRead);
notificationRouter.post('/:id/read', validate({ params: objectIdParamSchema }), controller.markNotificationRead);

// ── Leaderboard ──────────────────────────────────────────────────────────────
export const leaderboardRouter = Router();

leaderboardRouter.get('/', controller.listBoards);
leaderboardRouter.get(
  '/:key',
  validate({ params: boardKeyParamSchema, query: leaderboardQuerySchema }),
  controller.getBoard,
);

// ── AI ───────────────────────────────────────────────────────────────────────
export const aiRouter = Router();

aiRouter.use(requireAuth, requirePermission('ai.use'));

aiRouter.get('/searches', validate({ query: aiHistoryQuerySchema }), controller.aiSearchHistory);
aiRouter.post(
  '/companies/:id/search-jobs',
  aiLimiter,
  validate({ params: objectIdParamSchema, body: aiSearchBodySchema }),
  controller.aiSearchCompanyJobs,
);

// ── Audit ────────────────────────────────────────────────────────────────────
export const auditRouter = Router();

auditRouter.use(requireAuth, requirePermission('audit.read'));
auditRouter.get('/', validate({ query: auditQuerySchema }), controller.listAuditLog);
