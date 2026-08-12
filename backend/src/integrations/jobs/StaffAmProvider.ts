import { emptyJob, type JobProvider, type JobProviderResult, type JobSearchInput } from './JobProvider.js';

/**
 * staff.am adapter.
 *
 * The dataset audit found that staff.am returns 403 to automated clients, and
 * §35 is explicit: "If a source does not allow automated access, do not bypass
 * it." So this provider makes one polite, identified request and — when it is
 * refused — reports `available: false` with the reason.
 *
 * It does NOT fall back to browser automation, header spoofing or a proxy, and
 * it never returns invented vacancies to cover a failure. A caller that gets
 * `available: false` must tell the user the source was unreachable.
 */
export class StaffAmProvider implements JobProvider {
  readonly name = 'staff.am';

  private static readonly BASE = 'https://staff.am';
  private static readonly TIMEOUT_MS = 8_000;

  async search(input: JobSearchInput): Promise<JobProviderResult> {
    const slug = input.companyExternalId;
    if (!slug) {
      return { jobs: [], available: false, reason: 'No staff.am profile is linked to this company' };
    }

    const url = `${StaffAmProvider.BASE}/company/${encodeURIComponent(slug)}`;

    try {
      const response = await fetch(url, {
        headers: {
          // Identifies the client honestly rather than impersonating a browser.
          'User-Agent': 'CodixaCompanies/1.0 (+https://codixa.am; job discovery)',
          Accept: 'text/html,application/json',
        },
        signal: AbortSignal.timeout(StaffAmProvider.TIMEOUT_MS),
      });

      if (response.status === 403 || response.status === 401) {
        return {
          jobs: [],
          available: false,
          reason: `staff.am refused automated access (HTTP ${response.status}). Not bypassed by design.`,
        };
      }

      if (!response.ok) {
        return { jobs: [], available: false, reason: `staff.am responded with HTTP ${response.status}` };
      }

      const html = await response.text();
      const jobs = this.extractJobs(html, slug, url, input.limit ?? 50);

      return { jobs, available: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error';
      return { jobs: [], available: false, reason: `staff.am request failed: ${message}` };
    }
  }

  /**
   * Reads the JSON-LD `JobPosting` blocks the page publishes for search
   * engines. That is public structured data the site intends to be machine
   * readable, unlike scraping the rendered markup.
   */
  private extractJobs(html: string, slug: string, pageUrl: string, limit: number) {
    const jobs = [];
    const blocks = html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    );

    for (const block of blocks) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(block[1]!.trim());
      } catch {
        continue; // A malformed block is skipped, not guessed at.
      }

      for (const entry of Array.isArray(parsed) ? parsed : [parsed]) {
        const posting = entry as Record<string, any>;
        if (posting?.['@type'] !== 'JobPosting' || typeof posting.title !== 'string') continue;

        jobs.push(
          emptyJob({
            title: posting.title,
            companyName: posting.hiringOrganization?.name ?? slug,
            source: this.name,
            sourceUrl: typeof posting.url === 'string' ? posting.url : pageUrl,
            applicationUrl: typeof posting.url === 'string' ? posting.url : pageUrl,
            externalId: typeof posting.identifier === 'string' ? `${slug}:${posting.identifier}` : null,
            description: typeof posting.description === 'string' ? posting.description.slice(0, 5000) : null,
            location: posting.jobLocation?.address?.addressLocality ?? null,
            postedAt: posting.datePosted ? new Date(posting.datePosted) : null,
            expiresAt: posting.validThrough ? new Date(posting.validThrough) : null,
            employmentType: mapEmploymentType(posting.employmentType),
            // Retrieved from a URL that resolved and self-describes as a job.
            verified: true,
            confidence: 1,
          }),
        );

        if (jobs.length >= limit) return jobs;
      }
    }

    return jobs;
  }
}

function mapEmploymentType(value: unknown) {
  const normalized = String(value ?? '').toLowerCase();
  if (normalized.includes('part')) return 'part_time' as const;
  if (normalized.includes('contract')) return 'contract' as const;
  if (normalized.includes('intern')) return 'internship' as const;
  if (normalized.includes('temp')) return 'temporary' as const;
  if (normalized.includes('full')) return 'full_time' as const;
  return 'unknown' as const;
}
