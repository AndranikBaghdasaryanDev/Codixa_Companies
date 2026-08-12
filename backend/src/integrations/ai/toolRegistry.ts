import { z } from 'zod';
import { Company } from '../../models/Company.js';
import { Job } from '../../models/Job.js';
import { getJobProvider } from '../jobs/index.js';

/**
 * §34 / §64 — Gemini never touches MongoDB. It can only request a tool call;
 * the backend validates the arguments with zod and *then* performs the
 * operation. A malformed or hostile argument object is rejected before it
 * reaches a query.
 */

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  schema: z.ZodTypeAny;
  execute: (args: any, context: ToolContext) => Promise<unknown>;
}

export interface ToolContext {
  userId: string;
  companyId: string | null;
  /** Collected so the AI search record can list what was actually consulted. */
  sourcesConsulted: Set<string>;
}

const companySummary = (company: Record<string, any>) => ({
  id: String(company._id),
  name: company.name,
  aliases: company.aliases,
  website: company.website,
  careersUrl: company.careersUrl,
  sector: company.rawSector,
  cities: company.cities,
  staffAmProfile: company.externalIds?.staffAm ?? null,
});

export const TOOLS: ToolDefinition[] = [
  {
    name: 'getCompany',
    description:
      'Fetch the stored record for the company currently under investigation, including its website, careers URL and any linked staff.am profile slug.',
    parameters: { type: 'object', properties: {}, required: [] },
    schema: z.object({}).passthrough(),
    async execute(_args, context) {
      if (!context.companyId) return { error: 'No company is selected for this search' };
      const company = await Company.findById(context.companyId).lean();
      return company ? companySummary(company) : { error: 'Company not found' };
    },
  },

  {
    name: 'searchCompanies',
    description: 'Search the Codixa company database by name or sector. Returns at most 10 matches.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Name or sector fragment' } },
      required: ['query'],
    },
    schema: z.object({ query: z.string().trim().min(2).max(100) }),
    async execute(args: { query: string }) {
      const companies = await Company.find({ $text: { $search: args.query }, deletedAt: null })
        .limit(10)
        .lean();
      return companies.map(companySummary);
    },
  },

  {
    name: 'getCompanyJobs',
    description:
      'List vacancies already stored in Codixa for this company, so previously discovered jobs are not reported again as new.',
    parameters: { type: 'object', properties: {}, required: [] },
    schema: z.object({}).passthrough(),
    async execute(_args, context) {
      if (!context.companyId) return [];
      const jobs = await Job.find({ company: context.companyId, deletedAt: null, status: 'open' })
        .select('title sourceUrl source postedAt verified')
        .lean();
      return jobs.map((job) => ({
        title: job.title,
        source: job.source,
        url: job.sourceUrl,
        postedAt: job.postedAt,
        verified: job.verified,
      }));
    },
  },

  {
    name: 'fetchUrl',
    description:
      'Fetch a public web page (for example a company careers page) and return its visible text, truncated to 20000 characters. Respects robots.txt; returns an error if access is refused.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Absolute https URL' } },
      required: ['url'],
    },
    schema: z.object({
      url: z
        .string()
        .url()
        .refine((value) => value.startsWith('https://') || value.startsWith('http://'), {
          message: 'Only http(s) URLs are allowed',
        }),
    }),
    async execute(args: { url: string }, context) {
      const guard = await isFetchAllowed(args.url);
      if (!guard.allowed) return { error: guard.reason, url: args.url };

      try {
        const response = await fetch(args.url, {
          headers: { 'User-Agent': 'CodixaCompanies/1.0 (+https://codixa.am; job discovery)' },
          signal: AbortSignal.timeout(10_000),
        });

        if (!response.ok) {
          return { error: `HTTP ${response.status}`, url: args.url };
        }

        context.sourcesConsulted.add(args.url);
        const html = await response.text();
        return { url: args.url, text: stripHtml(html).slice(0, 20_000) };
      } catch (error) {
        return { error: error instanceof Error ? error.message : 'request failed', url: args.url };
      }
    },
  },

  {
    name: 'searchJobsViaProvider',
    description:
      'Query a registered job provider (currently staff.am) for this company. Returns available:false with a reason when the provider refuses automated access.',
    parameters: {
      type: 'object',
      properties: { provider: { type: 'string', description: 'Provider name, e.g. "staff.am"' } },
      required: ['provider'],
    },
    schema: z.object({ provider: z.string().trim().min(2).max(40) }),
    async execute(args: { provider: string }, context) {
      const provider = getJobProvider(args.provider);
      if (!provider) return { available: false, reason: `Unknown provider "${args.provider}"` };

      const company = context.companyId ? await Company.findById(context.companyId).lean() : null;
      const result = await provider.search({
        companyName: company?.name,
        companyExternalId: company?.externalIds?.staffAm ?? null,
      });

      if (result.available) context.sourcesConsulted.add(provider.name);
      return result;
    },
  },
];

export const TOOLS_BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]));

/**
 * §35 — respect robots.txt. Blocked hosts are never fetched, and the refusal is
 * reported to the model rather than worked around.
 */
const robotsCache = new Map<string, { disallow: string[]; fetchedAt: number }>();
const ROBOTS_TTL_MS = 60 * 60 * 1000;

async function isFetchAllowed(rawUrl: string): Promise<{ allowed: boolean; reason?: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { allowed: false, reason: 'Malformed URL' };
  }

  // Block requests to private address space — an AI-supplied URL must not be
  // able to reach the host's own network (SSRF).
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[?::1)/i.test(url.hostname)) {
    return { allowed: false, reason: 'Refused: private network address' };
  }

  const origin = url.origin;
  const cached = robotsCache.get(origin);
  const fresh = cached && Date.now() - cached.fetchedAt < ROBOTS_TTL_MS;

  let disallow: string[] = cached?.disallow ?? [];
  if (!fresh) {
    try {
      const response = await fetch(`${origin}/robots.txt`, {
        signal: AbortSignal.timeout(5_000),
        headers: { 'User-Agent': 'CodixaCompanies/1.0' },
      });
      disallow = response.ok ? parseRobots(await response.text()) : [];
    } catch {
      // No reachable robots.txt is treated as no restriction, which is the
      // convention the standard describes.
      disallow = [];
    }
    robotsCache.set(origin, { disallow, fetchedAt: Date.now() });
  }

  const path = url.pathname || '/';
  if (disallow.some((rule) => rule !== '' && path.startsWith(rule))) {
    return { allowed: false, reason: `Refused by ${origin}/robots.txt` };
  }

  return { allowed: true };
}

/** Reads the `User-agent: *` block only — the rules that apply to us. */
function parseRobots(text: string): string[] {
  const rules: string[] = [];
  let inWildcardBlock = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split('#')[0]!.trim();
    if (!line) continue;

    const [rawKey, ...rest] = line.split(':');
    const key = rawKey!.trim().toLowerCase();
    const value = rest.join(':').trim();

    if (key === 'user-agent') {
      inWildcardBlock = value === '*';
    } else if (key === 'disallow' && inWildcardBlock) {
      rules.push(value);
    }
  }

  return rules;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
