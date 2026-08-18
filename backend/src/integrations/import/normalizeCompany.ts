/**
 * Row → company document normalisation.
 *
 * Every transformation here is lossless in spirit (spec §6.10: "do not silently
 * delete information"): whatever cannot be interpreted is preserved in
 * `rawSector` / `unparsed` and reported, never dropped.
 */

import { dedupeKey, normalizeName, slugify } from '../../utils/slug.js';
import { mapSectorToCategories } from './categoryMap.js';
import type { ParsedCandidate, ParsedCompanyRow } from './markdownCompanyParser.js';

export interface NormalizedCompany {
  name: string;
  normalizedName: string;
  dedupeKey: string;
  slug: string;
  aliases: string[];
  rawSector: string | null;
  categorySlugs: string[];
  city: string | null;
  cities: string[];
  rawCities: string[];
  country: string;
  emails: string[];
  phones: string[];
  website: string | null;
  careersUrl: string | null;
  about: string | null;
  status: 'active' | 'candidate';
  verified: boolean;
  visibility: 'public' | 'hidden';
  source: string;
  sourceRefs: Array<{ source: string; url: string | null; note: string | null }>;
  externalIds: { datasetRow: number | null; staffAm: string | null };
  /** Row position in the dataset; also the browse order. */
  listOrder: number | null;
  /** staff.am rank, filled in by buildImportPlan — the row alone cannot know it. */
  staffRank: number | null;
  unparsed: string[];
}

const CITY_CANONICAL: Record<string, string> = {
  'երևան': 'Yerevan',
  'գյումրի': 'Gyumri',
  'վանաձոր': 'Vanadzor',
  'աշտարակ': 'Ashtarak',
  'արարատ': 'Ararat',
  'սևան': 'Sevan',
  'կոտայք': 'Kotayk',
  'աբովյան': 'Abovyan',
  'էջմիածին': 'Ejmiatsin',
  'ծաղկաձոր': 'Tsaghkadzor',
  'կապան': 'Kapan',
  'դիլիջան': 'Dilijan',
  'չարենցավան': 'Charentsavan',
  'արմավիր': 'Armavir',
  'իջևան': 'Ijevan',
  'գորիս': 'Goris',
  'սիսիան': 'Sisian',
  'եղեգնաձոր': 'Yeghegnadzor',
  'մարտունի': 'Martuni',
  'ստեփանակերտ': 'Stepanakert',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const STAFF_AM_RE = /^(?:https?:\/\/)?(?:www\.)?staff\.am\/(?:en\/|hy\/|ru\/)?company\/([^/?#\s]+)/i;
const BARE_DOMAIN_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

function splitMulti(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(/[·;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function normalizeCity(raw: string): { canonical: string; original: string } {
  const original = raw.trim();
  const canonical = CITY_CANONICAL[original.toLowerCase()] ?? original;
  return { canonical, original };
}

export interface WebsiteParts {
  website: string | null;
  staffAm: string | null;
  unparsed: string[];
}

export function normalizeWebsite(raw: string | null): WebsiteParts {
  if (!raw) return { website: null, staffAm: null, unparsed: [] };

  const parts = splitMulti(raw);
  let website: string | null = null;
  let staffAm: string | null = null;
  const unparsed: string[] = [];

  for (const part of parts) {
    const staff = STAFF_AM_RE.exec(part);
    if (staff) {
      // A staff.am profile link is an external id, not a company website.
      staffAm ??= staff[1]!;
      continue;
    }

    const withoutScheme = part.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const host = withoutScheme.split('/')[0]!;

    if (BARE_DOMAIN_RE.test(host)) {
      website ??= `https://${withoutScheme}`;
    } else {
      unparsed.push(part);
    }
  }

  return { website, staffAm, unparsed };
}

export interface ContactParts {
  emails: string[];
  careersUrl: string | null;
  unparsed: string[];
}

/**
 * The Email column is not always an email. Row 1593 (Ameriabank) holds
 * `info@ameriabank.am · recruitment.ameriabank.am/job-list` — the second value
 * is a careers portal. Writing it into `email` would produce a broken mailto
 * and, worse, a fabricated contact address.
 */
export function normalizeEmails(raw: string | null): ContactParts {
  const emails: string[] = [];
  let careersUrl: string | null = null;
  const unparsed: string[] = [];

  for (const part of splitMulti(raw)) {
    const value = part.replace(/^mailto:/i, '').trim();
    if (EMAIL_RE.test(value)) {
      const lower = value.toLowerCase();
      if (!emails.includes(lower)) emails.push(lower);
      continue;
    }
    const host = value.replace(/^https?:\/\//i, '').split('/')[0]!;
    if (BARE_DOMAIN_RE.test(host)) {
      careersUrl ??= `https://${value.replace(/^https?:\/\//i, '')}`;
      continue;
    }
    unparsed.push(part);
  }

  return { emails, careersUrl, unparsed };
}

export function normalizePhones(raw: string | null): string[] {
  const phones: string[] = [];
  for (const part of splitMulti(raw)) {
    const value = part.replace(/\s+/g, ' ').trim();
    if (!/\d/.test(value)) continue;
    if (!phones.includes(value)) phones.push(value);
  }
  return phones;
}

export function normalizeCompanyRow(row: ParsedCompanyRow): NormalizedCompany {
  const { website, staffAm, unparsed: websiteUnparsed } = normalizeWebsite(row.rawWebsite);
  const { emails, careersUrl, unparsed: emailUnparsed } = normalizeEmails(row.rawEmail);
  const phones = normalizePhones(row.rawPhone);

  const rawCities = row.rawCity ? row.rawCity.split(',').map((c) => c.trim()).filter(Boolean) : [];
  const cities = rawCities.map((c) => normalizeCity(c).canonical);

  const { slugs: categorySlugs } = mapSectorToCategories(row.rawSector);

  const sourceRefs: Array<{ source: string; url: string | null; note: string | null }> = [
    { source: 'markdown-dataset', url: null, note: `ARMENIA_IT_COMPANIES.md row ${row.datasetRow}` },
  ];
  if (staffAm) {
    sourceRefs.push({ source: 'staff.am', url: `https://staff.am/company/${staffAm}`, note: null });
  }

  return {
    name: row.name,
    normalizedName: normalizeName(row.name),
    dedupeKey: dedupeKey(row.name),
    slug: slugify(row.name),
    aliases: [],
    rawSector: row.rawSector,
    categorySlugs,
    city: cities[0] ?? null,
    cities,
    rawCities,
    country: 'AM',
    emails,
    phones,
    website,
    careersUrl,
    about: null,
    status: 'active',
    // Nothing in this dataset is independently verified by us; the document
    // itself only guarantees the value came from a public source.
    verified: false,
    visibility: 'public',
    source: staffAm && !website ? 'staff.am' : 'markdown-dataset',
    sourceRefs,
    externalIds: { datasetRow: row.datasetRow, staffAm },
    listOrder: row.datasetRow,
    staffRank: null,
    unparsed: [...websiteUnparsed, ...emailUnparsed],
  };
}

/**
 * Region E entries. The document is explicit that these are *candidates* whose
 * in-house IT team was never confirmed. They are imported so no information is
 * lost, but flagged so they can never be presented as verified companies.
 */
export function normalizeCandidate(candidate: ParsedCandidate): NormalizedCompany {
  const { website } = normalizeWebsite(candidate.website);
  const { slugs: categorySlugs } = mapSectorToCategories(candidate.group);

  return {
    name: candidate.name,
    normalizedName: normalizeName(candidate.name),
    dedupeKey: dedupeKey(candidate.name),
    slug: slugify(candidate.name),
    aliases: [],
    rawSector: candidate.group,
    categorySlugs,
    city: null,
    cities: [],
    rawCities: [],
    country: 'AM',
    emails: [],
    phones: [],
    website,
    careersUrl: null,
    about: null,
    status: 'candidate',
    verified: false,
    visibility: 'hidden',
    source: 'manual-list',
    sourceRefs: [
      {
        source: 'markdown-dataset',
        url: null,
        note: `Unverified candidate list — group "${candidate.group}". In-house IT team NOT confirmed.`,
      },
    ],
    externalIds: { datasetRow: null, staffAm: null },
    listOrder: null,
    staffRank: null,
    unparsed: [],
  };
}
