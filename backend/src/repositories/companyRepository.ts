import { Types, type FilterQuery } from 'mongoose';
import { Company } from '../models/Company.js';
import { Category } from '../models/Category.js';

/**
 * The only place mongoose queries for companies are written (§58). Controllers
 * and services never touch the model directly.
 */

export interface CompanyListQuery {
  page: number;
  limit: number;
  search?: string;
  category?: string[];
  city?: string[];
  status?: string;
  visibility?: string;
  verified?: boolean;
  minEmployees?: number;
  maxEmployees?: number;
  minRating?: number;
  hasWebsite?: boolean;
  hasEmail?: boolean;
  sort: string;
  includeDeleted?: boolean;
  /** When false, `candidate` records are excluded — the default for end users. */
  includeCandidates?: boolean;
}

const SORTABLE: Record<string, Record<string, 1 | -1>> = {
  // Dataset order: staff.am's view-count ranking first, then the companies
  // staff.am does not list. This is the default for an unsorted listing.
  order: { listOrder: 1 },
  '-order': { listOrder: -1 },
  name: { name: 1 },
  '-name': { name: -1 },
  popularity: { 'metrics.popularity': 1 },
  '-popularity': { 'metrics.popularity': -1 },
  views: { 'metrics.views': 1 },
  '-views': { 'metrics.views': -1 },
  favorites: { 'metrics.favorites': -1 },
  applications: { 'metrics.applications': -1 },
  createdAt: { createdAt: 1 },
  '-createdAt': { createdAt: -1 },
  employees: { employeeCount: -1 },
  rating: { rating: -1 },
};

export async function buildFilter(query: CompanyListQuery): Promise<FilterQuery<unknown>> {
  const filter: FilterQuery<Record<string, unknown>> = {};

  if (!query.includeDeleted) filter.deletedAt = null;

  if (query.status) {
    filter.status = query.status;
  } else if (!query.includeCandidates) {
    // Unverified candidate organisations are hidden unless explicitly asked for,
    // so they can never be mistaken for confirmed companies (audit, Region E).
    filter.status = { $ne: 'candidate' };
  }

  if (query.visibility) filter.visibility = query.visibility;
  if (query.verified !== undefined) filter.verified = query.verified;

  if (query.city?.length) filter.cities = { $in: query.city };

  if (query.category?.length) {
    // Accept either an id or a slug so the UI can link by readable URL.
    const ids = query.category.filter((value) => Types.ObjectId.isValid(value));
    const slugs = query.category.filter((value) => !Types.ObjectId.isValid(value));
    const resolved = slugs.length
      ? (await Category.find({ slug: { $in: slugs } }).select('_id').lean()).map((c) => c._id)
      : [];
    filter.categories = { $in: [...ids.map((id) => new Types.ObjectId(id)), ...resolved] };
  }

  if (query.minEmployees !== undefined || query.maxEmployees !== undefined) {
    const range: Record<string, number> = {};
    if (query.minEmployees !== undefined) range.$gte = query.minEmployees;
    if (query.maxEmployees !== undefined) range.$lte = query.maxEmployees;
    filter.employeeCount = range;
  }

  if (query.minRating !== undefined) filter.rating = { $gte: query.minRating };
  if (query.hasWebsite) filter.website = { $ne: null };
  if (query.hasEmail) filter['emails.0'] = { $exists: true };

  if (query.search) {
    // A regex on an indexed-but-not-text field is slow at 1.5k documents and
    // catastrophic at 100k, so the text index does the work. `escapeRegex`
    // guards the fallback branch used for short prefixes, where a text index
    // gives poor recall.
    const term = query.search.trim();
    if (term.length >= 3) {
      filter.$text = { $search: term };
    } else if (term.length > 0) {
      filter.name = { $regex: `^${escapeRegex(term)}`, $options: 'i' };
    }
  }

  return filter;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function findMany(query: CompanyListQuery) {
  const filter = await buildFilter(query);
  const skip = (query.page - 1) * query.limit;

  // Text search must be ordered by relevance unless the caller asked otherwise.
  const usingText = '$text' in filter;
  const sort = SORTABLE[query.sort] ?? (usingText ? { score: { $meta: 'textScore' } } : SORTABLE.order!);

  const projection = usingText ? { score: { $meta: 'textScore' } } : {};

  const [items, total] = await Promise.all([
    Company.find(filter, projection)
      .populate('categories', 'name slug')
      .sort(sort as Record<string, 1 | -1>)
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Company.countDocuments(filter),
  ]);

  return { items, total };
}

export async function findByIdOrSlug(idOrSlug: string, includeDeleted = false) {
  const filter: FilterQuery<Record<string, unknown>> = Types.ObjectId.isValid(idOrSlug)
    ? { _id: new Types.ObjectId(idOrSlug) }
    : { slug: idOrSlug };
  if (!includeDeleted) filter.deletedAt = null;
  return Company.findOne(filter).populate('categories', 'name slug').lean();
}

export async function create(data: Record<string, unknown>) {
  return (await Company.create(data)).toObject();
}

export async function updateById(id: string, data: Record<string, unknown>) {
  return Company.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: data }, { new: true })
    .populate('categories', 'name slug')
    .lean();
}

export async function softDeleteById(id: string) {
  return Company.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { $set: { deletedAt: new Date(), visibility: 'hidden' } },
    { new: true },
  ).lean();
}

export async function restoreById(id: string) {
  return Company.findOneAndUpdate(
    { _id: id, deletedAt: { $ne: null } },
    { $set: { deletedAt: null, visibility: 'public' } },
    { new: true },
  ).lean();
}

export async function incrementMetric(id: string, metric: 'views' | 'favorites' | 'applications', delta = 1) {
  await Company.updateOne({ _id: id }, { $inc: { [`metrics.${metric}`]: delta } });
}

export async function distinctCities(): Promise<string[]> {
  return (await Company.distinct('cities', { deletedAt: null, status: 'active' })).filter(Boolean).sort();
}

export async function countAll(filter: FilterQuery<unknown> = { deletedAt: null }) {
  return Company.countDocuments(filter);
}
