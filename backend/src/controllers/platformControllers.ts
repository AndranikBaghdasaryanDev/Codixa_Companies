import multer from 'multer';
import * as jobService from '../services/jobService.js';
import * as cvService from '../services/cvService.js';
import * as engagement from '../services/engagementService.js';
import * as notificationService from '../services/notificationService.js';
import * as leaderboardService from '../services/leaderboardService.js';
import * as aiJobSearchService from '../services/aiJobSearchService.js';
import * as audit from '../services/auditService.js';
import { AuditLog } from '../models/AuditLog.js';
import { hasPermission } from '../config/permissions.js';
import { validatedQuery } from '../middleware/validate.js';
import { asyncHandler, sendCreated, sendOk } from '../utils/http.js';
import { badRequest } from '../utils/errors.js';

// ── Jobs ─────────────────────────────────────────────────────────────────────

export const listJobs = asyncHandler(async (req, res) => {
  const { items, meta } = await jobService.list(validatedQuery(req));
  sendOk(res, items, 'Jobs retrieved', meta);
});

export const getJob = asyncHandler(async (req, res) => {
  sendOk(res, await jobService.getById(String(req.params.id)), 'Job retrieved');
});

export const listJobProviders = asyncHandler(async (_req, res) => {
  sendOk(res, jobService.providerStatus(), 'Job providers');
});

export const syncCompanyJobs = asyncHandler(async (req, res) => {
  const result = await jobService.syncCompany(String(req.params.id));
  await audit.record(req, {
    action: 'jobs.sync',
    entityType: 'Company',
    entityId: String(req.params.id),
    metadata: { providers: result.providers },
  });
  // Providers that refused access are reported, not hidden (Rule 4).
  sendOk(res, result, 'Job sync finished');
});

// ── CVs ──────────────────────────────────────────────────────────────────────

export const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});

export const listCvs = asyncHandler(async (req, res) => {
  sendOk(res, await cvService.list(req.auth!.sub), 'CVs retrieved');
});

export const uploadCv = asyncHandler(async (req, res) => {
  const file = req.file;
  if (!file) throw badRequest('No file was uploaded');

  const cv = await cvService.upload(req.auth!.sub, {
    buffer: file.buffer,
    originalName: file.originalname,
    mimeType: file.mimetype,
    title: String(req.body.title ?? file.originalname),
    targetPosition: req.body.targetPosition ? String(req.body.targetPosition) : undefined,
    isDefault: req.body.isDefault === 'true',
  });

  // The filename is logged; the contents never are (§63).
  await audit.record(req, {
    action: 'cv.upload',
    entityType: 'Cv',
    entityId: String(cv._id),
    metadata: { title: cv.title, size: cv.fileSize },
  });

  sendCreated(res, cv, 'CV uploaded');
});

export const downloadCv = asyncHandler(async (req, res) => {
  const { buffer, mimeType, filename } = await cvService.download(String(req.params.id), req.auth!.sub);
  res.setHeader('Content-Type', mimeType);
  // `inline` lets the browser's PDF viewer render it (§27) without exposing a
  // public URL — the bytes still come through this authorised endpoint.
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
  return null;
});

export const renameCv = asyncHandler(async (req, res) => {
  sendOk(res, await cvService.rename(String(req.params.id), req.auth!.sub, req.body.title), 'CV renamed');
});

export const setDefaultCv = asyncHandler(async (req, res) => {
  sendOk(res, await cvService.setDefault(String(req.params.id), req.auth!.sub), 'Default CV updated');
});

export const deleteCv = asyncHandler(async (req, res) => {
  const result = await cvService.remove(String(req.params.id), req.auth!.sub);
  await audit.record(req, { action: 'cv.delete', entityType: 'Cv', entityId: String(req.params.id) });
  sendOk(res, result, 'CV deleted');
});

// ── Favorites ────────────────────────────────────────────────────────────────

export const listFavorites = asyncHandler(async (req, res) => {
  sendOk(res, await engagement.listFavorites(req.auth!.sub), 'Favorites retrieved');
});

export const addFavorite = asyncHandler(async (req, res) => {
  sendOk(res, await engagement.addFavorite(req.auth!.sub, String(req.params.companyId)), 'Added to favorites');
});

export const removeFavorite = asyncHandler(async (req, res) => {
  sendOk(res, await engagement.removeFavorite(req.auth!.sub, String(req.params.companyId)), 'Removed from favorites');
});

// ── Applications ─────────────────────────────────────────────────────────────

export const listApplications = asyncHandler(async (req, res) => {
  const query = validatedQuery<{ page: number; limit: number; status?: string; companyId?: string; allUsers?: boolean }>(req);
  const canReadAll = hasPermission(req.auth!.permissions, 'applications.read');

  const { items, meta } = await engagement.listApplications(req.auth!.sub, {
    ...query,
    allUsers: Boolean(query.allUsers && canReadAll),
  });
  sendOk(res, items, 'Applications retrieved', meta);
});

export const createApplication = asyncHandler(async (req, res) => {
  const application = await engagement.createApplication(req.auth!.sub, req.body);
  await audit.record(req, {
    action: 'application.create',
    entityType: 'Application',
    entityId: String(application._id),
    metadata: { company: req.body.companyId },
  });
  sendCreated(res, application, 'Application created as a draft');
});

export const getApplication = asyncHandler(async (req, res) => {
  const canReadAll = hasPermission(req.auth!.permissions, 'applications.read');
  sendOk(res, await engagement.getApplication(String(req.params.id), req.auth!.sub, canReadAll), 'Application retrieved');
});

export const updateApplicationStatus = asyncHandler(async (req, res) => {
  const application = await engagement.updateStatus(String(req.params.id), req.auth!.sub, {
    status: req.body.status,
    note: req.body.note,
    canUpdateAny: hasPermission(req.auth!.permissions, 'applications.update'),
  });
  sendOk(res, application, 'Application status updated');
});

export const requestedCompanies = asyncHandler(async (req, res) => {
  sendOk(res, await engagement.requestedCompanies(req.auth!.sub), 'Requested companies');
});

// ── Notifications ────────────────────────────────────────────────────────────

export const listNotifications = asyncHandler(async (req, res) => {
  const query = validatedQuery<{ page: number; limit: number; unreadOnly?: boolean }>(req);
  const { items, meta, unread } = await notificationService.list(req.auth!.sub, query);
  sendOk(res, { items, unread }, 'Notifications retrieved', meta);
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  sendOk(res, await notificationService.markRead(req.auth!.sub, String(req.params.id)), 'Notification marked read');
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  sendOk(res, await notificationService.markAllRead(req.auth!.sub), 'All notifications marked read');
});

// ── Leaderboard ──────────────────────────────────────────────────────────────

export const listBoards = asyncHandler(async (_req, res) => {
  sendOk(res, leaderboardService.boards(), 'Leaderboards');
});

export const getBoard = asyncHandler(async (req, res) => {
  const query = validatedQuery<{ limit: number; category?: string }>(req);
  const result = await leaderboardService.getBoard(req.params.key as never, query);
  sendOk(res, result, result.available ? 'Leaderboard retrieved' : 'Leaderboard unavailable');
});

// ── AI ───────────────────────────────────────────────────────────────────────

export const aiSearchCompanyJobs = asyncHandler(async (req, res) => {
  const result = await aiJobSearchService.searchCompanyJobs(
    req.auth!.sub,
    String(req.params.id),
    req.body?.force === true,
  );
  await audit.record(req, {
    action: 'ai.search_jobs',
    entityType: 'Company',
    entityId: String(req.params.id),
    metadata: { cached: 'cached' in result ? result.cached : false },
  });
  sendOk(res, result, 'AI job search finished');
});

export const aiSearchHistory = asyncHandler(async (req, res) => {
  const query = validatedQuery<{ page: number; limit: number; all?: boolean }>(req);
  const canManage = hasPermission(req.auth!.permissions, 'ai.manage');
  const { items, meta } = await aiJobSearchService.history(req.auth!.sub, {
    ...query,
    all: Boolean(query.all && canManage),
  });
  sendOk(res, items, 'AI search history', meta);
});

// ── Audit log ────────────────────────────────────────────────────────────────

export const listAuditLog = asyncHandler(async (req, res) => {
  const query = validatedQuery<{ page: number; limit: number; action?: string }>(req);
  const filter = query.action ? { action: query.action } : {};
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    AuditLog.countDocuments(filter),
  ]);

  sendOk(res, items, 'Audit log', {
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  });
});
