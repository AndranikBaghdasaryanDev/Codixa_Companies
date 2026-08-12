import { Types } from 'mongoose';
import { Favorite } from '../models/Favorite.js';
import { Application, APPLICATION_STATUSES } from '../models/Application.js';
import { Company } from '../models/Company.js';
import { Cv } from '../models/Cv.js';
import * as notificationService from './notificationService.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

// ── Favorites (§29) ──────────────────────────────────────────────────────────

export async function addFavorite(userId: string, companyId: string) {
  const company = await Company.findOne({ _id: companyId, deletedAt: null }).lean();
  if (!company) throw notFound('Company');

  // The unique index makes this idempotent under concurrency; upsert avoids a
  // read-then-write race producing a duplicate-key error on a normal action.
  await Favorite.updateOne(
    { user: userId, company: companyId },
    { $setOnInsert: { user: userId, company: companyId } },
    { upsert: true },
  );

  await syncFavoriteCount(companyId);
  return { companyId, favorited: true };
}

export async function removeFavorite(userId: string, companyId: string) {
  await Favorite.deleteOne({ user: userId, company: companyId });
  await syncFavoriteCount(companyId);
  return { companyId, favorited: false };
}

export async function listFavorites(userId: string) {
  return Favorite.find({ user: userId })
    .populate({ path: 'company', select: 'name slug city cities rawSector categories metrics website status' })
    .sort({ createdAt: -1 })
    .lean();
}

export async function isFavorited(userId: string, companyId: string) {
  return Boolean(await Favorite.exists({ user: userId, company: companyId }));
}

async function syncFavoriteCount(companyId: string) {
  const favorites = await Favorite.countDocuments({ company: companyId });
  await Company.updateOne({ _id: companyId }, { $set: { 'metrics.favorites': favorites } });
}

// ── Applications (§22–24) ────────────────────────────────────────────────────

export async function createApplication(userId: string, input: {
  companyId: string;
  jobId?: string;
  cvId?: string;
  vacancyTitle?: string;
  message?: string;
  recipientEmail?: string;
}) {
  const company = await Company.findOne({ _id: input.companyId, deletedAt: null }).lean();
  if (!company) throw notFound('Company');

  if (input.cvId) {
    const cv = await Cv.findOne({ _id: input.cvId, user: userId, deletedAt: null }).lean();
    if (!cv) throw badRequest('The selected CV does not exist or does not belong to you');
  }

  const application = await Application.create({
    user: userId,
    company: input.companyId,
    job: input.jobId ?? null,
    cv: input.cvId ?? null,
    vacancyTitle: input.vacancyTitle ?? null,
    message: input.message ?? null,
    recipientEmail: input.recipientEmail ?? null,
    // Created as a draft. It becomes `sent` only when a provider confirms
    // delivery — a button click is not a submission (§41).
    status: 'draft',
    history: [{ status: 'draft', note: 'Application created', changedBy: userId, at: new Date() }],
  });

  const applications = await Application.countDocuments({ company: input.companyId, deletedAt: null });
  await Company.updateOne({ _id: input.companyId }, { $set: { 'metrics.applications': applications } });

  return application.toObject();
}

export async function listApplications(userId: string, options: {
  page: number;
  limit: number;
  status?: string;
  companyId?: string;
  /** Set by an authorised administrator to see everyone's applications. */
  allUsers?: boolean;
}) {
  const filter: Record<string, unknown> = { deletedAt: null };
  if (!options.allUsers) filter.user = userId;
  if (options.status) filter.status = options.status;
  if (options.companyId) filter.company = new Types.ObjectId(options.companyId);

  const skip = (options.page - 1) * options.limit;
  const [items, total] = await Promise.all([
    Application.find(filter)
      .populate('company', 'name slug')
      .populate('cv', 'title')
      .populate('user', 'name surname email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(options.limit)
      .lean(),
    Application.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
  };
}

/** §22 — one row per company the user has engaged with, with the attempt count. */
export async function requestedCompanies(userId: string) {
  return Application.aggregate([
    { $match: { user: new Types.ObjectId(userId), deletedAt: null } },
    {
      $group: {
        _id: '$company',
        applicationCount: { $sum: 1 },
        lastActivity: { $max: '$updatedAt' },
        lastStatus: { $last: '$status' },
        statuses: { $addToSet: '$status' },
      },
    },
    { $lookup: { from: 'companies', localField: '_id', foreignField: '_id', as: 'company' } },
    { $unwind: '$company' },
    {
      $project: {
        _id: 0,
        companyId: '$_id',
        name: '$company.name',
        slug: '$company.slug',
        city: '$company.city',
        applicationCount: 1,
        lastActivity: 1,
        lastStatus: 1,
        statuses: 1,
      },
    },
    { $sort: { lastActivity: -1 } },
  ]);
}

export async function getApplication(applicationId: string, userId: string, canReadAll: boolean) {
  const application = await Application.findOne({ _id: applicationId, deletedAt: null })
    .populate('company', 'name slug')
    .populate('cv', 'title originalName')
    .populate('user', 'name surname email')
    .lean();
  if (!application) throw notFound('Application');

  const ownerId = String((application.user as { _id?: unknown })?._id ?? application.user);
  if (ownerId !== userId && !canReadAll) throw forbidden();

  return application;
}

export async function updateStatus(applicationId: string, actorId: string, input: {
  status: string;
  note?: string;
  canUpdateAny: boolean;
}) {
  if (!(APPLICATION_STATUSES as readonly string[]).includes(input.status)) {
    throw badRequest(`Unknown status "${input.status}"`);
  }

  const application = await Application.findOne({ _id: applicationId, deletedAt: null });
  if (!application) throw notFound('Application');

  const isOwner = String(application.user) === actorId;
  if (!isOwner && !input.canUpdateAny) throw forbidden();

  // An owner may withdraw their own application, but only a recruiter or admin
  // may declare it accepted, rejected or in review.
  const ownerAllowed = new Set(['draft', 'sent', 'withdrawn']);
  if (isOwner && !input.canUpdateAny && !ownerAllowed.has(input.status)) {
    throw forbidden('Only the reviewing team can set this status');
  }

  application.status = input.status as typeof application.status;
  application.history.push({
    status: input.status as never,
    note: input.note ?? null,
    changedBy: new Types.ObjectId(actorId),
    at: new Date(),
  } as never);

  if (input.status === 'sent' && !application.sentAt) application.sentAt = new Date();
  await application.save();

  if (!isOwner) {
    await notificationService.create({
      userId: application.user,
      type: 'application_status',
      title: 'Application status updated',
      message: `Your application is now "${input.status}".`,
      entityType: 'Application',
      entityId: String(application._id),
    });
  }

  return application.toObject();
}
