import { AiSearch } from '../models/AiSearch.js';
import { Company } from '../models/Company.js';
import { getAiProvider } from '../integrations/ai/index.js';
import { JOB_DISCOVERY_SYSTEM_PROMPT } from '../integrations/ai/systemPrompt.js';
import type { ToolContext } from '../integrations/ai/toolRegistry.js';
import { emptyJob, type NormalizedJob } from '../integrations/jobs/JobProvider.js';
import * as jobService from './jobService.js';
import * as notificationService from './notificationService.js';
import { notConfigured, notFound } from '../utils/errors.js';

/** §38 — a repeat search inside this window reuses the stored result. */
const CACHE_WINDOW_MS = 6 * 60 * 60 * 1000;

export async function searchCompanyJobs(userId: string, companyId: string, force = false) {
  const provider = getAiProvider();
  if (!provider) {
    throw notConfigured(
      'AI_NOT_CONFIGURED',
      'AI job discovery is not configured on this server. Set GEMINI_API_KEY and AI_ENABLED=true.',
    );
  }

  const company = await Company.findById(companyId).lean();
  if (!company) throw notFound('Company');

  if (!force) {
    const recent = await AiSearch.findOne({
      company: companyId,
      status: 'completed',
      createdAt: { $gte: new Date(Date.now() - CACHE_WINDOW_MS) },
    })
      .sort({ createdAt: -1 })
      .lean();

    if (recent) {
      return { search: recent, cached: true, jobs: await jobsFor(companyId) };
    }
  }

  const search = await AiSearch.create({
    user: userId,
    company: companyId,
    companyName: company.name,
    query: `Find current public vacancies for ${company.name}`,
    status: 'running',
    model: provider.model,
  });

  const startedAt = Date.now();
  const context: ToolContext = {
    userId,
    companyId,
    sourcesConsulted: new Set<string>(),
  };

  try {
    const result = await provider.runWithTools({
      systemPrompt: JOB_DISCOVERY_SYSTEM_PROMPT,
      userPrompt:
        `Find all current public vacancies for the company "${company.name}". ` +
        `Start with getCompany. Check the official website and careers page, then registered providers. ` +
        `Report only what you actually retrieved.`,
      context,
    });

    const parsed = parseAgentOutput(result.text);
    const normalized = parsed.jobs.map((job) => toNormalizedJob(job, company.name));

    // Only jobs backed by a source URL are stored. Anything else would be an
    // unverifiable claim in a job seeker's list (§36, Rule 5).
    const storable = normalized.filter((job) => Boolean(job.sourceUrl));
    const stored = storable.length
      ? await jobService.saveDiscovered(storable, {
          companyId,
          discoveredBy: 'ai',
          aiSearchId: String(search._id),
        })
      : { created: 0, updated: 0, total: 0 };

    await AiSearch.updateOne(
      { _id: search._id },
      {
        $set: {
          status: 'completed',
          sources: [...context.sourcesConsulted, ...parsed.sourcesChecked],
          toolCalls: result.toolCalls,
          resultsCount: storable.length,
          verifiedCount: storable.filter((job) => job.verified).length,
          durationMs: Date.now() - startedAt,
        },
      },
    );

    await notificationService.create({
      userId,
      type: 'ai_search_completed',
      title: `AI search finished for ${company.name}`,
      message:
        storable.length > 0
          ? `${storable.length} vacancy/vacancies found (${stored.created} new).`
          : 'No active vacancies found.',
      entityType: 'Company',
      entityId: companyId,
    });

    return {
      cached: false,
      searchId: String(search._id),
      summary: parsed.summary,
      sourcesChecked: [...new Set([...context.sourcesConsulted, ...parsed.sourcesChecked])],
      sourcesUnavailable: parsed.sourcesUnavailable,
      discarded: normalized.length - storable.length,
      stored,
      jobs: await jobsFor(companyId),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI search failed';
    await AiSearch.updateOne(
      { _id: search._id },
      { $set: { status: 'failed', error: message, durationMs: Date.now() - startedAt } },
    );
    throw error;
  }
}

async function jobsFor(companyId: string) {
  const { items } = await jobService.list({ page: 1, limit: 50, company: companyId });
  return items;
}

export async function history(userId: string, options: { page: number; limit: number; all?: boolean }) {
  const filter = options.all ? {} : { user: userId };
  const skip = (options.page - 1) * options.limit;

  const [items, total] = await Promise.all([
    AiSearch.find(filter).populate('company', 'name slug').sort({ createdAt: -1 }).skip(skip).limit(options.limit).lean(),
    AiSearch.countDocuments(filter),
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

interface AgentJob {
  title?: unknown;
  location?: unknown;
  remote?: unknown;
  employmentType?: unknown;
  description?: unknown;
  requirements?: unknown;
  salary?: { min?: unknown; max?: unknown; currency?: unknown; period?: unknown };
  sourceUrl?: unknown;
  applicationUrl?: unknown;
  postedAt?: unknown;
  verified?: unknown;
  confidence?: unknown;
}

interface AgentOutput {
  jobs: AgentJob[];
  sourcesChecked: string[];
  sourcesUnavailable: Array<{ source: string; reason: string }>;
  summary: string;
}

/**
 * Models sometimes wrap JSON in a markdown fence despite instructions. Rather
 * than fail the whole search, unwrap it — but a genuinely unparseable answer
 * yields an empty result, never a guess.
 */
export function parseAgentOutput(text: string): AgentOutput {
  const fallback: AgentOutput = {
    jobs: [],
    sourcesChecked: [],
    sourcesUnavailable: [],
    summary: 'The AI response could not be parsed as structured data.',
  };

  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const candidate = (fenced?.[1] ?? text).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return fallback;

  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1)) as Partial<AgentOutput>;
    return {
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
      sourcesChecked: Array.isArray(parsed.sourcesChecked) ? parsed.sourcesChecked.map(String) : [],
      sourcesUnavailable: Array.isArray(parsed.sourcesUnavailable) ? parsed.sourcesUnavailable : [],
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    };
  } catch {
    return fallback;
  }
}

const EMPLOYMENT_TYPES = new Set([
  'full_time', 'part_time', 'contract', 'internship', 'temporary', 'unknown',
]);

function toNormalizedJob(job: AgentJob, companyName: string): NormalizedJob {
  const employmentType = String(job.employmentType ?? 'unknown');
  const postedAt = typeof job.postedAt === 'string' ? new Date(job.postedAt) : null;

  return emptyJob({
    title: String(job.title ?? '').trim() || 'Untitled position',
    companyName,
    source: 'ai-discovery',
    description: typeof job.description === 'string' ? job.description.slice(0, 5000) : null,
    requirements: Array.isArray(job.requirements) ? job.requirements.map(String).slice(0, 30) : [],
    location: typeof job.location === 'string' ? job.location : null,
    remote: job.remote === true,
    employmentType: (EMPLOYMENT_TYPES.has(employmentType) ? employmentType : 'unknown') as NormalizedJob['employmentType'],
    salary: {
      min: typeof job.salary?.min === 'number' ? job.salary.min : null,
      max: typeof job.salary?.max === 'number' ? job.salary.max : null,
      currency: typeof job.salary?.currency === 'string' ? job.salary.currency : null,
      period: typeof job.salary?.period === 'string' ? job.salary.period : null,
    },
    sourceUrl: typeof job.sourceUrl === 'string' && job.sourceUrl.startsWith('http') ? job.sourceUrl : null,
    applicationUrl:
      typeof job.applicationUrl === 'string' && job.applicationUrl.startsWith('http')
        ? job.applicationUrl
        : null,
    postedAt: postedAt && !Number.isNaN(postedAt.getTime()) ? postedAt : null,
    verified: job.verified === true,
    confidence: typeof job.confidence === 'number' ? job.confidence : null,
  });
}
