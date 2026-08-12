import { Types } from 'mongoose';
import * as repo from '../repositories/companyRepository.js';
import { Category } from '../models/Category.js';
import { Company } from '../models/Company.js';
import { conflict, notFound } from '../utils/errors.js';
import { dedupeKey, normalizeName, slugify } from '../utils/slug.js';

export interface CompanyInput {
  name: string;
  website?: string | null;
  description?: string | null;
  about?: string | null;
  categories?: string[];
  industry?: string | null;
  city?: string | null;
  cities?: string[];
  address?: string | null;
  emails?: string[];
  phones?: string[];
  socialLinks?: Record<string, unknown>;
  employeeCount?: number | null;
  companySize?: string | null;
  foundedYear?: number | null;
  logo?: string | null;
  images?: string[];
  visibility?: 'public' | 'hidden';
  status?: 'active' | 'candidate' | 'archived';
}

export async function list(query: repo.CompanyListQuery) {
  const { items, total } = await repo.findMany(query);
  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getDetail(idOrSlug: string, countView = true) {
  const company = await repo.findByIdOrSlug(idOrSlug);
  if (!company) throw notFound('Company');
  if (countView) {
    // Fire-and-forget: a view counter must never delay or fail the response.
    void repo.incrementMetric(String(company._id), 'views');
  }
  return company;
}

async function assertUniqueName(name: string, ignoreId?: string): Promise<void> {
  const key = dedupeKey(name);
  const existing = await Company.findOne({
    dedupeKey: key,
    deletedAt: null,
    ...(ignoreId ? { _id: { $ne: new Types.ObjectId(ignoreId) } } : {}),
  })
    .select('name slug')
    .lean();
  if (existing) {
    throw conflict(`"${existing.name}" already exists and matches this name`, {
      field: 'name',
      existingSlug: existing.slug,
    });
  }
}

async function nextFreeSlug(name: string): Promise<string> {
  const base = slugify(name) || 'company';
  let candidate = base;
  let counter = 2;
  // Bounded loop: slug uniqueness is also enforced by a unique index, so this
  // is a friendliness measure, not the correctness guarantee.
  while (await Company.exists({ slug: candidate })) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

async function resolveCategories(values?: string[]): Promise<Types.ObjectId[]> {
  if (!values?.length) return [];
  const ids = values.filter((v) => Types.ObjectId.isValid(v)).map((v) => new Types.ObjectId(v));
  const slugs = values.filter((v) => !Types.ObjectId.isValid(v));
  const resolved = slugs.length
    ? (await Category.find({ slug: { $in: slugs } }).select('_id').lean()).map((c) => c._id)
    : [];
  return [...ids, ...resolved];
}

export async function create(input: CompanyInput) {
  await assertUniqueName(input.name);

  const company = await repo.create({
    ...input,
    slug: await nextFreeSlug(input.name),
    normalizedName: normalizeName(input.name),
    dedupeKey: dedupeKey(input.name),
    categories: await resolveCategories(input.categories),
    cities: input.cities ?? (input.city ? [input.city] : []),
    source: 'manual',
    verified: false,
    sourceRefs: [{ source: 'manual', url: null, note: 'Created through the admin panel' }],
  });

  await refreshCategoryCounts();
  return company;
}

export async function update(id: string, input: Partial<CompanyInput>) {
  const patch: Record<string, unknown> = { ...input };

  if (input.name) {
    await assertUniqueName(input.name, id);
    patch.normalizedName = normalizeName(input.name);
    patch.dedupeKey = dedupeKey(input.name);
  }
  if (input.categories) patch.categories = await resolveCategories(input.categories);
  if (input.city && !input.cities) patch.cities = [input.city];

  const company = await repo.updateById(id, patch);
  if (!company) throw notFound('Company');

  if (input.categories) await refreshCategoryCounts();
  return company;
}

export async function softDelete(id: string) {
  const company = await repo.softDeleteById(id);
  if (!company) throw notFound('Company');
  await refreshCategoryCounts();
  return company;
}

export async function restore(id: string) {
  const company = await repo.restoreById(id);
  if (!company) throw notFound('Deleted company');
  await refreshCategoryCounts();
  return company;
}

export async function filterOptions() {
  const [cities, categories] = await Promise.all([
    repo.distinctCities(),
    Category.find({ deletedAt: null }).sort({ companyCount: -1 }).select('name slug companyCount').lean(),
  ]);
  return { cities, categories };
}

/** Keeps the denormalised `Category.companyCount` honest after any mutation. */
export async function refreshCategoryCounts(): Promise<void> {
  const counts = await Company.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { deletedAt: null, status: 'active' } },
    { $unwind: '$categories' },
    { $group: { _id: '$categories', count: { $sum: 1 } } },
  ]);

  const countById = new Map(counts.map((entry) => [String(entry._id), entry.count]));
  const categories = await Category.find({}).select('_id').lean();

  await Category.bulkWrite(
    categories.map((category) => ({
      updateOne: {
        filter: { _id: category._id },
        update: { $set: { companyCount: countById.get(String(category._id)) ?? 0 } },
      },
    })),
  );
}
