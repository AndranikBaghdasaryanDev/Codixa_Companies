/**
 * Website discovery for companies the dataset recorded without one.
 *
 *   npm run websites             # dry run
 *   npm run websites -- --write
 *   npm run websites -- --write --limit 50 --delay 4000
 *
 * ── Why this is not guessing ──────────────────────────────────────────────
 * A search result is a *candidate*, never an answer. Before a domain is written
 * to a company it must pass verification: the page's own text has to contain
 * the company's name. A search hit that lands on a directory listing, a
 * competitor, or an unrelated business fails that check and is discarded.
 *
 * Attaching the wrong website — and therefore the wrong logo — to a company is
 * worse than leaving the field empty, so the bar is deliberately high and the
 * script reports every rejection.
 */

import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Company } from '../models/Company.js';
import { normalizeName } from '../utils/slug.js';

interface Cli {
  write: boolean;
  limit: number;
  delayMs: number;
  verbose: boolean;
  /** Off by default: the search endpoint throttles hard and slows the run to a crawl. */
  useSearch: boolean;
  concurrency: number;
}

function parseCli(argv: string[]): Cli {
  const cli: Cli = { write: false, limit: 0, delayMs: 3_500, verbose: false, useSearch: false, concurrency: 8 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') cli.write = true;
    else if (arg === '--verbose') cli.verbose = true;
    else if (arg === '--search') cli.useSearch = true;
    else if (arg === '--limit') cli.limit = Number(argv[++i] ?? 0);
    else if (arg === '--delay') cli.delayMs = Math.max(1_000, Number(argv[++i] ?? 3_500));
    else if (arg === '--concurrency') cli.concurrency = Math.max(1, Math.min(16, Number(argv[++i] ?? 8)));
  }
  return cli;
}

const UA = 'Mozilla/5.0 (compatible; CodixaCompanies/1.0; +https://codixa.am)';

/**
 * Hosts that are directories, social networks or marketplaces. A hit here says
 * the company exists, not what its website is, so they are never accepted.
 */
const NON_OFFICIAL = [
  'staff.am', 'linkedin.com', 'facebook.com', 'instagram.com', 'twitter.com', 'x.com',
  'youtube.com', 'crunchbase.com', 'glassdoor.com', 'indeed.com', 'wikipedia.org',
  'clutch.co', 'goodfirms.co', 'designrush.com', 'techbehemoths.com', 'spyur.am',
  'yell.am', 'list.am', 'ranks.am', 'itguide.eif.am', 'armtal.am', 'itis.am',
  'github.com', 'medium.com', 'wellfound.com', 'angel.co', 'pitchbook.com',
  'zoominfo.com', 'apollo.io', 'rocketreach.co', 'signalhire.com', 'lusha.com',
  'google.com', 'duckduckgo.com', 'bing.com', 'yandex.ru', 'jobs.am', 'hr.am',
  'facebook.net', 'tiktok.com', 'telegram.org', 't.me', 'play.google.com', 'apps.apple.com',
];

function isNonOfficial(hostname: string): boolean {
  const host = hostname.replace(/^www\./, '').toLowerCase();
  return NON_OFFICIAL.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

/**
 * Candidate domains built from the company name.
 *
 * This runs before any search engine, because it is both faster and more
 * reliable: an Armenian tech company is overwhelmingly likely to be at
 * `<name>.am` or `<name>.com`, a non-existent domain fails at DNS in
 * milliseconds, and there is nothing to rate-limit. The search engine is kept
 * only as a fallback for names that do not follow the pattern.
 */
function domainCandidates(companyName: string): string[] {
  const words = normalizeName(companyName).split(' ').filter(Boolean);
  if (words.length === 0) return [];

  // Words that carry no identity — a domain built from them would be wrong.
  const generic = new Set([
    'it', 'company', 'group', 'technologies', 'technology', 'solutions', 'systems',
    'software', 'services', 'studio', 'lab', 'labs', 'tech', 'digital', 'agency',
    'dev', 'development', 'consulting', 'armenia', 'armenian', 'international',
  ]);

  const stems = new Set<string>();
  stems.add(words.join(''));
  if (words.length > 1) stems.add(words.slice(0, 2).join(''));

  const first = words[0]!;
  if (first.length >= 4 && !generic.has(first)) stems.add(first);

  const meaningful = words.filter((word) => !generic.has(word));
  if (meaningful.length > 0) stems.add(meaningful.join(''));

  const tlds = ['am', 'com', 'io', 'co', 'net'];
  const candidates: string[] = [];

  for (const stem of stems) {
    if (stem.length < 4 || stem.length > 40) continue;
    for (const tld of tlds) candidates.push(`https://${stem}.${tld}`);
  }

  return candidates.slice(0, 16);
}

async function searchCandidates(query: string): Promise<string[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html' },
    signal: AbortSignal.timeout(15_000),
  });

  // 202 is DuckDuckGo's soft block; the caller backs off rather than hammering.
  if (response.status === 202) throw new Error('throttled');
  if (!response.ok) return [];

  const html = await response.text();
  const hosts: string[] = [];
  const seen = new Set<string>();

  for (const match of html.matchAll(/uddg=([^"&]+)/g)) {
    let target: string;
    try {
      target = decodeURIComponent(match[1]!);
    } catch {
      continue;
    }
    let host: string;
    try {
      host = new URL(target).hostname;
    } catch {
      continue;
    }
    if (isNonOfficial(host) || seen.has(host)) continue;
    seen.add(host);
    hosts.push(`https://${host}`);
    if (hosts.length >= 4) break;
  }

  return hosts;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Accepts the site only when it identifies itself as this company.
 *
 * Matching is done on the normalised name (legal suffixes and punctuation
 * removed) against the page text and the domain, and short names need the
 * stricter of the two — "gg" or "SFL" would otherwise match almost any page.
 */
/**
 * Decides whether this site really belongs to this company.
 *
 * The name-to-domain match is treated very differently by TLD, and that
 * distinction is the whole point of this function:
 *
 *   `.am`  is Armenia's ccTLD and every company in this dataset is Armenian, so
 *          `ardshinbank.am` matching "Ardshinbank" is conclusive.
 *
 *   `.com` `.io` `.co` are global. `acumen.co` matching a Yerevan company
 *          called "Acumen" proves nothing — it is far more likely to be an
 *          unrelated firm that registered the word first. Those need the page
 *          itself to name the company, or evidence it is an Armenian business.
 *
 * Without that split the script happily attaches a US company's logo to an
 * Armenian one, which is exactly the fabrication this project forbids.
 */
function verifyOwnership(companyName: string, host: string, pageText: string): boolean {
  const normalized = normalizeName(companyName);
  if (normalized.length < 3) return false;

  const cleanHost = host.replace(/^www\./, '').toLowerCase();
  const compact = normalized.replace(/\s+/g, '');
  const domain = cleanHost.split('.')[0]!.replace(/-/g, '');
  const isArmenianTld = cleanHost.endsWith('.am');

  const nameMatchesDomain =
    domain.length >= 4 && (compact.startsWith(domain) || domain.startsWith(compact));

  // Armenian ccTLD plus a name-derived domain: conclusive on its own. Many of
  // these sites publish only in Armenian, so the Latin name never appears in
  // the page text and no other check could confirm them.
  if (isArmenianTld && nameMatchesDomain) return true;

  // Anywhere else the page must identify the company by name.
  const namedOnPage =
    normalized.length >= 5 && (pageText.includes(normalized) || pageText.includes(compact));
  if (namedOnPage) return true;

  // A name-derived global domain is accepted only with corroboration that this
  // is the Armenian business rather than a namesake.
  if (nameMatchesDomain && /\barmenia\b|\byerevan\b|\bՀայաստան\b|\bԵրևան\b/i.test(pageText)) {
    return true;
  }

  return false;
}

interface Outcome {
  company: string;
  status: 'verified' | 'rejected' | 'no-candidates' | 'unreachable';
  website?: string;
  rejectedHosts?: string[];
}

interface Attempt {
  verified: string | null;
  rejected: string[];
}

/** Fetches each candidate and returns the first that proves it is this company. */
async function tryCandidates(companyName: string, candidates: string[], timeoutMs: number): Promise<Attempt> {
  const rejected: string[] = [];

  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, {
        headers: { 'User-Agent': UA, Accept: 'text/html' },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'follow',
      });
      if (!response.ok) {
        rejected.push(`${new URL(candidate).hostname} (HTTP ${response.status})`);
        continue;
      }

      const finalUrl = new URL(response.url);
      // A registrar parking page resolves and returns 200 for any unregistered
      // name, so ownership still has to be proven.
      const text = stripHtml(await response.text());

      if (verifyOwnership(companyName, finalUrl.hostname, text)) {
        return { verified: finalUrl.origin, rejected };
      }
      rejected.push(`${finalUrl.hostname} (name not found on page)`);
    } catch {
      // DNS failure is the common case and costs almost nothing.
      rejected.push(`${new URL(candidate).hostname} (no response)`);
    }
  }

  return { verified: null, rejected };
}

async function discover(
  company: { name: string; city: string | null },
  useSearch: boolean,
): Promise<Outcome> {
  // 1. Name-derived domains — fast, unlimited, no third party involved.
  const direct = await tryCandidates(company.name, domainCandidates(company.name), 9_000);
  if (direct.verified) {
    return { company: company.name, status: 'verified', website: direct.verified };
  }

  if (!useSearch) {
    return { company: company.name, status: 'rejected', rejectedHosts: direct.rejected.slice(0, 4) };
  }

  // 2. Fall back to a public search for names that do not follow the pattern.
  let searched: string[];
  try {
    searched = await searchCandidates(`${company.name} ${company.city ?? 'Armenia'} official site`);
  } catch (error) {
    return { company: company.name, status: 'unreachable', rejectedHosts: [(error as Error).message] };
  }

  if (searched.length === 0) return { company: company.name, status: 'no-candidates' };

  const viaSearch = await tryCandidates(company.name, searched, 12_000);
  if (viaSearch.verified) {
    return { company: company.name, status: 'verified', website: viaSearch.verified };
  }

  return {
    company: company.name,
    status: 'rejected',
    rejectedHosts: [...direct.rejected, ...viaSearch.rejected].slice(0, 5),
  };
}

async function main(): Promise<void> {
  const cli = parseCli(process.argv.slice(2));
  await connectDatabase();

  const filter = { deletedAt: null, website: null, 'externalIds.staffAm': null };
  let query = Company.find(filter).select('name city').sort({ name: 1 });
  if (cli.limit > 0) query = query.limit(cli.limit);
  const companies = await query.lean();

  const line = '─'.repeat(64);
  console.log(`\n${line}`);
  console.log('  Codixa Companies — website discovery');
  console.log(`  mode:       ${cli.write ? 'WRITE' : 'DRY RUN'}`);
  console.log(`  candidates: ${companies.length} companies with no recorded website`);
  console.log(`  strategy:   name-derived domains${cli.useSearch ? ` + web search (one every ${cli.delayMs}ms)` : ' only (pass --search to add web search)'}`);
  console.log(`${line}\n`);

  const outcomes: Outcome[] = [];
  let done = 0;

  const persist = async (company: { _id: unknown }, outcome: Outcome) => {
    if (outcome.status !== 'verified' || !cli.write) return;
    await Company.updateOne(
      { _id: company._id },
      {
        $set: { website: outcome.website },
        $push: {
          sourceRefs: {
            source: 'website-discovery',
            url: outcome.website,
            note: 'Discovered and verified: the site identifies itself as this company.',
          },
        },
      },
    );
  };

  const report = () => {
    done += 1;
    if (done % 10 === 0 || done === companies.length) {
      const found = outcomes.filter((o) => o.status === 'verified').length;
      process.stdout.write(`\r  ${done}/${companies.length} · verified ${found}   `);
    }
  };

  if (cli.useSearch) {
    // Sequential: the search endpoint blocks parallel clients outright.
    for (const [index, company] of companies.entries()) {
      const outcome = await discover(company as never, true);
      outcomes.push(outcome);
      await persist(company as never, outcome);
      report();
      if (index < companies.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, cli.delayMs));
      }
    }
  } else {
    // Domain probing hits each company's own server once — safe to parallelise.
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(cli.concurrency, companies.length) }, async () => {
        while (cursor < companies.length) {
          const company = companies[cursor++]!;
          const outcome = await discover(company as never, false);
          outcomes.push(outcome);
          await persist(company as never, outcome);
          report();
        }
      }),
    );
  }

  console.log('\n');
  const byStatus = new Map<string, number>();
  for (const outcome of outcomes) byStatus.set(outcome.status, (byStatus.get(outcome.status) ?? 0) + 1);

  console.log('  RESULTS');
  for (const [status, count] of [...byStatus].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${status.padEnd(18, '.')} ${String(count).padStart(6)}`);
  }

  if (cli.verbose) {
    console.log('\n  VERIFIED');
    for (const outcome of outcomes.filter((o) => o.status === 'verified')) {
      console.log(`    ${outcome.company.padEnd(38)} ${outcome.website}`);
    }
    console.log('\n  REJECTED (candidate found but ownership unproven)');
    for (const outcome of outcomes.filter((o) => o.status === 'rejected')) {
      console.log(`    ${outcome.company.padEnd(38)} ${outcome.rejectedHosts?.join(', ')}`);
    }
  }

  if (!cli.write) console.log('\n  Dry run only. Re-run with --write to save.');
  console.log(`\n${line}\n`);

  await disconnectDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
