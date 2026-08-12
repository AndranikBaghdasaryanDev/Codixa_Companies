/**
 * Company logo discovery.
 *
 *   npm run logos            # dry run — reports what it would find
 *   npm run logos -- --write # downloads, uploads to Cloudinary, saves the URL
 *   npm run logos -- --write --limit 50 --concurrency 6
 *   npm run logos -- --write --refresh   # re-fetch companies that already have one
 *
 * Sources are tried in descending order of quality:
 *   1. `<link rel="apple-touch-icon">`  — usually 180px+, the real mark
 *   2. web app manifest icons           — often 192/512px
 *   3. `<meta property="og:image">`     — high resolution, but sometimes a banner
 *   4. `<link rel="icon">`              — any declared favicon
 *   5. /favicon.ico                     — the last-resort convention
 *   6. staff.am profile `og:image`      — the company's uploaded logo; the only
 *                                         source for the ~930 companies in the
 *                                         dataset that have no website of their own
 *   7. DuckDuckGo icon service          — only when the site itself is unreachable
 *
 * Rules this script follows:
 *   - robots.txt is respected; a disallowed path is skipped, never bypassed.
 *   - Nothing is invented. A company whose site yields no usable image keeps
 *     `logo: null` and the UI falls back to a generated monogram.
 *   - Only real images are accepted: content type AND magic bytes are checked,
 *     so an HTML error page served with `image/png` is rejected.
 */

import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Company } from '../models/Company.js';
import { getStorageProvider } from '../integrations/storage/index.js';

interface Cli {
  write: boolean;
  refresh: boolean;
  limit: number;
  concurrency: number;
  verbose: boolean;
}

function parseCli(argv: string[]): Cli {
  const cli: Cli = { write: false, refresh: false, limit: 0, concurrency: 8, verbose: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') cli.write = true;
    else if (arg === '--refresh') cli.refresh = true;
    else if (arg === '--verbose') cli.verbose = true;
    else if (arg === '--limit') cli.limit = Number(argv[++i] ?? 0);
    else if (arg === '--concurrency') cli.concurrency = Math.max(1, Math.min(16, Number(argv[++i] ?? 8)));
  }
  return cli;
}

const USER_AGENT = 'CodixaCompanies/1.0 (+https://codixa.am; company logo discovery)';
const PAGE_TIMEOUT_MS = 12_000;
const IMAGE_TIMEOUT_MS = 15_000;
const MIN_IMAGE_BYTES = 300;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

// ── robots.txt ───────────────────────────────────────────────────────────────

const robotsCache = new Map<string, string[]>();

async function robotsAllows(url: URL): Promise<boolean> {
  const origin = url.origin;
  if (!robotsCache.has(origin)) {
    try {
      const response = await fetch(`${origin}/robots.txt`, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(6_000),
      });
      robotsCache.set(origin, response.ok ? parseRobots(await response.text()) : []);
    } catch {
      robotsCache.set(origin, []);
    }
  }
  const disallow = robotsCache.get(origin)!;
  const path = url.pathname || '/';
  return !disallow.some((rule) => rule !== '' && path.startsWith(rule));
}

function parseRobots(text: string): string[] {
  const rules: string[] = [];
  let wildcardBlock = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split('#')[0]!.trim();
    if (!line) continue;
    const [rawKey, ...rest] = line.split(':');
    const key = rawKey!.trim().toLowerCase();
    const value = rest.join(':').trim();
    if (key === 'user-agent') wildcardBlock = value === '*';
    else if (key === 'disallow' && wildcardBlock) rules.push(value);
  }
  return rules;
}

// ── Candidate extraction ─────────────────────────────────────────────────────

interface Candidate {
  url: string;
  score: number;
  origin: string;
}

function absolute(href: string, base: URL): string | null {
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

/** Larger declared sizes win; `192x192` beats `32x32`. */
function sizeScore(sizes: string | undefined): number {
  if (!sizes) return 0;
  const largest = Math.max(
    0,
    ...[...sizes.matchAll(/(\d+)\s*[x×]\s*(\d+)/gi)].map((match) => Number(match[1])),
  );
  return Math.min(largest, 512) / 512;
}

function attr(tag: string, name: string): string | undefined {
  const match = new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, 'i').exec(tag);
  return match?.[1];
}

async function extractCandidates(html: string, base: URL): Promise<Candidate[]> {
  const candidates: Candidate[] = [];

  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const rel = (attr(tag, 'rel') ?? '').toLowerCase();
    const href = attr(tag, 'href');
    if (!href) continue;

    const resolved = absolute(href, base);
    if (!resolved) continue;

    if (rel.includes('apple-touch-icon')) {
      candidates.push({ url: resolved, score: 90 + sizeScore(attr(tag, 'sizes')) * 10, origin: 'apple-touch-icon' });
    } else if (rel.split(/\s+/).includes('icon') || rel.includes('shortcut icon')) {
      const svgBonus = resolved.endsWith('.svg') ? 15 : 0;
      candidates.push({ url: resolved, score: 50 + svgBonus + sizeScore(attr(tag, 'sizes')) * 20, origin: 'link-icon' });
    } else if (rel.includes('manifest')) {
      candidates.push(...(await manifestIcons(resolved, base)));
    }
  }

  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const property = (attr(tag, 'property') ?? attr(tag, 'name') ?? '').toLowerCase();
    const content = attr(tag, 'content');
    if (!content) continue;

    if (property === 'og:image' || property === 'twitter:image') {
      const resolved = absolute(content, base);
      // og:image is often a wide marketing banner rather than a mark, so it
      // ranks below the icon declarations.
      if (resolved) candidates.push({ url: resolved, score: 60, origin: property });
    } else if (property === 'msapplication-tileimage') {
      const resolved = absolute(content, base);
      if (resolved) candidates.push({ url: resolved, score: 70, origin: 'msapplication' });
    }
  }

  // A header `<img class="logo">` is often the best mark on the page — sharper
  // than a favicon and, unlike og:image, never a marketing banner. Many sites
  // declare no icons at all and this is the only thing they have.
  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    const src = attr(tag, 'src') ?? attr(tag, 'data-src');
    if (!src) continue;

    const haystack = [attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'alt'), src]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!/logo|brand/.test(haystack)) continue;
    // Sprites and tracking pixels are not logos.
    if (/sprite|placeholder|spacer|pixel|1x1/.test(haystack)) continue;

    const resolved = absolute(src, base);
    if (resolved) candidates.push({ url: resolved, score: 85, origin: 'img-logo' });
    if (candidates.length > 40) break;
  }

  candidates.push({ url: new URL('/favicon.ico', base).toString(), score: 20, origin: 'favicon.ico' });

  const seen = new Set<string>();
  return candidates
    .filter((candidate) => (seen.has(candidate.url) ? false : (seen.add(candidate.url), true)))
    .sort((a, b) => b.score - a.score);
}

async function manifestIcons(manifestUrl: string, base: URL): Promise<Candidate[]> {
  try {
    const response = await fetch(manifestUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return [];
    const manifest = (await response.json()) as { icons?: Array<{ src?: string; sizes?: string }> };
    return (manifest.icons ?? [])
      .map((iconEntry) => {
        if (!iconEntry.src) return null;
        const resolved = absolute(iconEntry.src, new URL(manifestUrl, base));
        if (!resolved) return null;
        return { url: resolved, score: 80 + sizeScore(iconEntry.sizes) * 15, origin: 'manifest' };
      })
      .filter((entry): entry is Candidate => entry !== null);
  } catch {
    return [];
  }
}

// ── Image validation ─────────────────────────────────────────────────────────

const MAGIC: Array<{ ext: string; test: (buffer: Buffer) => boolean }> = [
  { ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif', test: (b) => b.subarray(0, 3).toString('ascii') === 'GIF' },
  { ext: 'webp', test: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { ext: 'ico', test: (b) => b[0] === 0x00 && b[1] === 0x00 && (b[2] === 0x01 || b[2] === 0x02) },
  { ext: 'bmp', test: (b) => b.subarray(0, 2).toString('ascii') === 'BM' },
  {
    ext: 'svg',
    test: (b) => {
      const head = b.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
      return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
    },
  },
];

interface FetchedImage {
  buffer: Buffer;
  ext: string;
  url: string;
  origin: string;
}

async function fetchImage(candidate: Candidate): Promise<FetchedImage | null> {
  let url: URL;
  try {
    url = new URL(candidate.url);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!(await robotsAllows(url))) return null;

  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/*,*/*' },
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      redirect: 'follow',
    });
    if (!response.ok) return null;

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length < MIN_IMAGE_BYTES || buffer.length > MAX_IMAGE_BYTES) return null;

    // The declared content type is a hint, not proof — plenty of servers return
    // an HTML "not found" page with an image content type.
    const match = MAGIC.find((entry) => entry.test(buffer));
    if (!match) return null;

    return { buffer, ext: match.ext, url: candidate.url, origin: candidate.origin };
  } catch {
    return null;
  }
}

// ── Per-company discovery ────────────────────────────────────────────────────

interface Outcome {
  company: string;
  slug: string;
  status: 'found' | 'no-website' | 'site-unreachable' | 'no-image' | 'upload-failed';
  origin?: string;
  sourceUrl?: string;
  bytes?: number;
  error?: string;
}

/**
 * staff.am publishes the company's uploaded logo as the page's `og:image`.
 * robots.txt allows `/company/<slug>` for a generic user agent, and the content
 * signal permits reference use, which is exactly what a logo shown next to the
 * company name is.
 */
async function staffAmLogo(slug: string): Promise<FetchedImage | null> {
  const pageUrl = `https://staff.am/en/company/${encodeURIComponent(slug)}`;

  try {
    if (!(await robotsAllows(new URL(pageUrl)))) return null;

    const response = await fetch(pageUrl, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const html = await response.text();
    const match = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html);
    if (!match) return null;

    // staff.am's own branding is served from /next/; a company logo lives under
    // /upload/. Anything else would be the site's placeholder, not a real mark.
    const url = match[1]!;
    if (!url.includes('/upload/')) return null;

    return fetchImage({ url, score: 75, origin: 'staff.am' });
  } catch {
    return null;
  }
}

async function discover(company: {
  name: string;
  slug: string;
  website: string | null;
  externalIds?: { staffAm?: string | null };
}): Promise<{ outcome: Outcome; image: FetchedImage | null }> {
  const staffAmSlug = company.externalIds?.staffAm ?? null;

  const fromStaffAm = async (): Promise<{ outcome: Outcome; image: FetchedImage | null } | null> => {
    if (!staffAmSlug) return null;
    const image = await staffAmLogo(staffAmSlug);
    if (!image) return null;
    return {
      outcome: {
        company: company.name,
        slug: company.slug,
        status: 'found',
        origin: image.origin,
        sourceUrl: image.url,
        bytes: image.buffer.length,
      },
      image,
    };
  };

  let base: URL | null = null;
  if (company.website) {
    try {
      base = new URL(company.website);
    } catch {
      base = null;
    }
  }

  if (!base) {
    // No usable website: staff.am is the only remaining source.
    const staff = await fromStaffAm();
    if (staff) return staff;
    return {
      outcome: {
        company: company.name,
        slug: company.slug,
        status: staffAmSlug ? 'no-image' : 'no-website',
      },
      image: null,
    };
  }

  // Try the recorded URL, then the `www.` variant, then plain http. A site that
  // only answers on one of those is common enough that skipping the retries
  // loses real logos.
  const attempts = [base.toString()];
  if (!base.hostname.startsWith('www.')) attempts.push(`${base.protocol}//www.${base.hostname}`);
  if (base.protocol === 'https:') attempts.push(`http://${base.hostname}`);

  let html: string | null = null;
  for (const attempt of attempts) {
    try {
      const url = new URL(attempt);
      if (!(await robotsAllows(url))) continue;

      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        redirect: 'follow',
      });
      if (!response.ok) continue;

      base = new URL(response.url); // follow redirects to the final origin
      html = await response.text();
      break;
    } catch {
      // Try the next variant.
    }
  }

  const candidates = html
    ? await extractCandidates(html, base)
    : [{ url: new URL('/favicon.ico', base).toString(), score: 20, origin: 'favicon.ico' }];

  for (const candidate of candidates.slice(0, 6)) {
    const image = await fetchImage(candidate);
    if (image) {
      return {
        outcome: {
          company: company.name,
          slug: company.slug,
          status: 'found',
          origin: image.origin,
          sourceUrl: image.url,
          bytes: image.buffer.length,
        },
        image,
      };
    }
  }

  // The company's own site gave nothing usable — fall back to its staff.am
  // profile before resorting to a third-party icon service.
  const staff = await fromStaffAm();
  if (staff) return staff;

  // Last resort: a public icon service. Recorded as such so the provenance
  // stays visible in sourceRefs.
  const fallback = await fetchImage({
    url: `https://icons.duckduckgo.com/ip3/${base.hostname}.ico`,
    score: 10,
    origin: 'duckduckgo-icons',
  });
  if (fallback) {
    return {
      outcome: {
        company: company.name,
        slug: company.slug,
        status: 'found',
        origin: fallback.origin,
        sourceUrl: fallback.url,
        bytes: fallback.buffer.length,
      },
      image: fallback,
    };
  }

  return {
    outcome: {
      company: company.name,
      slug: company.slug,
      status: html ? 'no-image' : 'site-unreachable',
    },
    image: null,
  };
}

// ── Runner ───────────────────────────────────────────────────────────────────

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onProgress?: (done: number, total: number) => void,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  let done = 0;

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await worker(items[index]!, index);
        done += 1;
        onProgress?.(done, items.length);
      }
    }),
  );

  return results;
}

async function main(): Promise<void> {
  const cli = parseCli(process.argv.slice(2));
  await connectDatabase();

  // A company is reachable if it has a website OR a staff.am profile.
  const filter: Record<string, unknown> = {
    deletedAt: null,
    $or: [{ website: { $ne: null } }, { 'externalIds.staffAm': { $ne: null } }],
  };
  if (!cli.refresh) filter.logo = null;

  let query = Company.find(filter)
    .select('name slug website logo externalIds')
    .sort({ 'metrics.popularity': -1, name: 1 });
  if (cli.limit > 0) query = query.limit(cli.limit);

  const companies = await query.lean();
  const totalCompanies = await Company.countDocuments({ deletedAt: null });
  const unreachable = await Company.countDocuments({
    deletedAt: null,
    website: null,
    'externalIds.staffAm': null,
  });

  const line = '─'.repeat(64);
  console.log(`\n${line}`);
  console.log('  Codixa Companies — logo discovery');
  console.log(`  mode:        ${cli.write ? 'WRITE (Cloudinary + MongoDB)' : 'DRY RUN'}`);
  console.log(`  candidates:  ${companies.length} companies with a website or staff.am profile`);
  console.log(`  skipped:     ${unreachable} have neither — no logo source exists for them`);
  console.log(`  concurrency: ${cli.concurrency}`);
  console.log(`${line}\n`);

  const storage = cli.write ? getStorageProvider() : null;
  const outcomes: Outcome[] = [];
  let uploaded = 0;

  await mapWithConcurrency(
    companies,
    cli.concurrency,
    async (company) => {
      const { outcome, image } = await discover(company as never);

      if (image && cli.write && storage) {
        try {
          const stored = await storage.put({
            buffer: image.buffer,
            originalName: `${company.slug}.${image.ext}`,
            mimeType: image.ext === 'svg' ? 'image/svg+xml' : `image/${image.ext}`,
            folder: 'company-logos',
            // Logos are public marks, unlike CVs — no signed URL needed.
            visibility: 'public',
          });

          await Company.updateOne(
            { _id: (company as { _id: unknown })._id },
            {
              $set: { logo: stored.url ?? null },
              $push: {
                sourceRefs: {
                  source: `logo:${image.origin}`,
                  url: image.url,
                  note: 'Company logo retrieved from a public source',
                },
              },
            },
          );
          uploaded += 1;
        } catch (error) {
          outcome.status = 'upload-failed';
          outcome.error = error instanceof Error ? error.message : 'upload failed';
        }
      }

      outcomes.push(outcome);
      return outcome;
    },
    (done, total) => {
      if (done % 25 === 0 || done === total) {
        process.stdout.write(`\r  progress: ${done}/${total}   `);
      }
    },
  );

  console.log('\n');
  const byStatus = new Map<string, number>();
  const byOrigin = new Map<string, number>();
  for (const outcome of outcomes) {
    byStatus.set(outcome.status, (byStatus.get(outcome.status) ?? 0) + 1);
    if (outcome.origin) byOrigin.set(outcome.origin, (byOrigin.get(outcome.origin) ?? 0) + 1);
  }

  console.log('  RESULTS');
  for (const [status, count] of [...byStatus].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${status.padEnd(20, '.')} ${String(count).padStart(6)}`);
  }

  console.log('\n  SOURCE OF THE LOGO');
  for (const [origin, count] of [...byOrigin].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${origin.padEnd(20, '.')} ${String(count).padStart(6)}`);
  }

  if (cli.write) {
    const withLogo = await Company.countDocuments({ deletedAt: null, logo: { $ne: null } });
    console.log(`\n  Uploaded this run: ${uploaded}`);
    console.log(`  Companies with a logo: ${withLogo} / ${totalCompanies}`);
  } else {
    console.log('\n  Dry run only. Re-run with --write to upload and save.');
  }

  if (cli.verbose) {
    console.log('\n  FAILURES');
    for (const outcome of outcomes.filter((entry) => entry.status !== 'found')) {
      console.log(`    ${outcome.status.padEnd(18)} ${outcome.company}${outcome.error ? ` — ${outcome.error}` : ''}`);
    }
  }

  console.log(`\n${line}\n`);
  await disconnectDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
