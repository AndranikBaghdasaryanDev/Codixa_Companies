/**
 * §39 / §102 — the job source abstraction.
 *
 * The point is that the platform never becomes dependent on one source. Every
 * provider returns the same `NormalizedJob`, and a provider that cannot be
 * reached reports `available: false` rather than returning fabricated results
 * (Rule 4).
 */

export interface NormalizedJob {
  title: string;
  companyName: string;
  description: string | null;
  requirements: string[];
  location: string | null;
  remote: boolean;
  employmentType: 'full_time' | 'part_time' | 'contract' | 'internship' | 'temporary' | 'unknown';
  salary: { min: number | null; max: number | null; currency: string | null; period: string | null };
  source: string;
  sourceUrl: string | null;
  applicationUrl: string | null;
  externalId: string | null;
  postedAt: Date | null;
  expiresAt: Date | null;
  /** True only when the job came from a source URL that actually resolved. */
  verified: boolean;
  confidence: number | null;
}

export interface JobSearchInput {
  companyName?: string;
  companyExternalId?: string | null;
  query?: string;
  limit?: number;
}

export interface JobProviderResult {
  jobs: NormalizedJob[];
  /** False when the source could not be reached or forbids automated access. */
  available: boolean;
  reason?: string;
}

export interface JobProvider {
  readonly name: string;
  search(input: JobSearchInput): Promise<JobProviderResult>;
}

export function emptyJob(partial: Partial<NormalizedJob> & { title: string; companyName: string; source: string }): NormalizedJob {
  return {
    description: null,
    requirements: [],
    location: null,
    remote: false,
    employmentType: 'unknown',
    salary: { min: null, max: null, currency: null, period: null },
    sourceUrl: null,
    applicationUrl: null,
    externalId: null,
    postedAt: null,
    expiresAt: null,
    verified: false,
    confidence: null,
    ...partial,
  };
}
