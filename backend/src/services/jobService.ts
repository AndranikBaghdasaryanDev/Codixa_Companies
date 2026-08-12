import { Types } from 'mongoose';
import { Job } from '../models/Job.js';
import { Company } from '../models/Company.js';
import { getJobProvider, listJobProviders, type NormalizedJob } from '../integrations/jobs/index.js';
import { escapeRegex } from '../repositories/companyRepository.js';
import { notFound } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';

export interface JobListQuery {
  page: number;
  limit: number;
  search?: string;
  company?: string;
  city?: string;
  employmentType?: string;
  source?: string;
  remote?: boolean;
  verifiedOnly?: boolean;
  sort?: string;
}

export async function list(query: JobListQuery) {
  const filter: Record<string, unknown> = { deletedAt: null, status: 'open' };

  if (query.company) {
    filter.company = Types.ObjectId.isValid(query.company)
      ? new Types.ObjectId(query.company)
      : (await Company.findOne({ slug: query.company }).select('_id').lean())?._id;
  }
  if (query.city) filter.location = { $regex: escapeRegex(query.city), $options: 'i' };
  if (query.employmentType) filter.employmentType = query.employmentType;
  if (query.source) filter.source = query.source;
  if (query.remote !== undefined) filter.remote = query.remote;
  if (query.verifiedOnly) filter.verified = true;
  if (query.search && query.search.length >= 3) filter.$text = { $search: query.search };

  const skip = (query.page - 1) * query.limit;
  const sort: Record<string, 1 | -1> =
    query.sort === 'title' ? { title: 1 } : { postedAt: -1, createdAt: -1 };

  const [items, total] = await Promise.all([
    Job.find(filter).populate('company', 'name slug').sort(sort).skip(skip).limit(query.limit).lean(),
    Job.countDocuments(filter),
  ]);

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

export async function getById(id: string) {
  const job = await Job.findOne({ _id: id, deletedAt: null }).populate('company', 'name slug').lean();
  if (!job) throw notFound('Job');
  return job;
}

/**
 * Upserts normalised jobs, keyed on `source + externalId` (§67). Jobs without an
 * external id fall back to `source + companyId + title`, which is the best
 * available identity for a manually or AI-discovered posting.
 */
export async function saveDiscovered(
  jobs: NormalizedJob[],
  options: { companyId: string | null; discoveredBy: 'provider' | 'ai' | 'manual'; aiSearchId?: string },
) {
  let created = 0;
  let updated = 0;

  for (const job of jobs) {
    const filter = job.externalId
      ? { source: job.source, externalId: job.externalId }
      : { source: job.source, company: options.companyId, title: job.title };

    const result = await Job.findOneAndUpdate(
      filter,
      {
        $set: {
          title: job.title,
          companyName: job.companyName,
          company: options.companyId,
          description: job.description,
          requirements: job.requirements,
          location: job.location,
          remote: job.remote,
          employmentType: job.employmentType,
          salary: job.salary,
          sourceUrl: job.sourceUrl,
          applicationUrl: job.applicationUrl,
          postedAt: job.postedAt,
          expiresAt: job.expiresAt,
          verified: job.verified,
          confidence: job.confidence,
          discoveredBy: options.discoveredBy,
          ...(options.aiSearchId ? { aiSearch: options.aiSearchId } : {}),
          status: 'open',
          deletedAt: null,
        },
        $setOnInsert: { slug: slugify(`${job.title}-${job.companyName}`), source: job.source },
      },
      { upsert: true, new: false, setDefaultsOnInsert: true, includeResultMetadata: true },
    );

    if ((result as unknown as { lastErrorObject?: { updatedExisting?: boolean } })
      ?.lastErrorObject?.updatedExisting) {
      updated += 1;
    } else {
      created += 1;
    }
  }

  if (options.companyId) {
    const jobsCount = await Job.countDocuments({ company: options.companyId, deletedAt: null, status: 'open' });
    await Company.updateOne({ _id: options.companyId }, { $set: { 'metrics.jobsCount': jobsCount } });
  }

  return { created, updated, total: jobs.length };
}

/** Runs every registered provider for one company and stores what comes back. */
export async function syncCompany(companyId: string) {
  const company = await Company.findById(companyId).lean();
  if (!company) throw notFound('Company');

  const results: Array<{ provider: string; available: boolean; reason?: string; jobs: number }> = [];
  let saved = { created: 0, updated: 0, total: 0 };

  for (const provider of listJobProviders()) {
    const outcome = await provider.search({
      companyName: company.name,
      companyExternalId: company.externalIds?.staffAm ?? null,
    });

    results.push({
      provider: provider.name,
      available: outcome.available,
      reason: outcome.reason,
      jobs: outcome.jobs.length,
    });

    if (outcome.jobs.length > 0) {
      const stored = await saveDiscovered(outcome.jobs, { companyId, discoveredBy: 'provider' });
      saved = {
        created: saved.created + stored.created,
        updated: saved.updated + stored.updated,
        total: saved.total + stored.total,
      };
    }
  }

  return { company: { id: String(company._id), name: company.name }, providers: results, saved };
}

export function providerStatus() {
  return listJobProviders().map((provider) => ({ name: provider.name }));
}

export { getJobProvider };
