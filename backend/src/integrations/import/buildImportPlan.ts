/**
 * Turns the raw Markdown into the exact set of documents that should exist in
 * MongoDB. Pure — no database access — so `--dry-run` exercises the whole
 * pipeline except the final write.
 */

import { uniqueSlug } from '../../utils/slug.js';
import { CANONICAL_CATEGORIES, mapSectorToCategories } from './categoryMap.js';
import { parseCompaniesMarkdown, type ParseWarning } from './markdownCompanyParser.js';
import { ORDERED_COUNT, RANKED_NAMES } from './staffAmOrder.js';
import {
  normalizeCandidate,
  normalizeCompanyRow,
  type NormalizedCompany,
} from './normalizeCompany.js';

export interface MergeRecord {
  keptRow: number | null;
  mergedRow: number | null;
  name: string;
  reason: string;
}

export interface ImportPlan {
  companies: NormalizedCompany[];
  categories: typeof CANONICAL_CATEGORIES;
  stats: {
    rowsDiscovered: number;
    mainTableRows: number;
    itDepartmentRows: number;
    candidateRows: number;
    blocked: number;
    merged: number;
    notesAttached: number;
    notesUnmatched: number;
    withEmail: number;
    withPhone: number;
    withWebsite: number;
    withStaffAm: number;
    withStaffRank: number;
    withoutAnyContact: number;
    citiesBreakdown: Record<string, number>;
    categoryBreakdown: Record<string, number>;
    unmappedSectorTokens: Record<string, number>;
    finalCompanies: number;
  };
  warnings: ParseWarning[];
  blocked: string[];
  merges: MergeRecord[];
  unmatchedNotes: string[];
}

export function buildImportPlan(markdown: string): ImportPlan {
  const parsed = parseCompaniesMarkdown(markdown);
  const warnings = [...parsed.warnings];

  const blockedKeys = new Set(parsed.blocklist.map((name) => name.toLowerCase().trim()));
  const blocked: string[] = [];
  const merges: MergeRecord[] = [];

  // ── 1. Normalise table rows ──────────────────────────────────────────────
  const normalized: NormalizedCompany[] = [];
  for (const row of parsed.companies) {
    if (blockedKeys.has(row.name.toLowerCase().trim())) {
      blocked.push(row.name);
      continue;
    }
    normalized.push(normalizeCompanyRow(row));
  }

  const mainTableRows = parsed.companies.filter((r) => r.region === 'main').length;
  const itDepartmentRows = parsed.companies.filter((r) => r.region === 'it-department').length;

  // ── 2. Deduplicate ───────────────────────────────────────────────────────
  // Priority order: staff.am external id, then name+website, then name alone.
  const byKey = new Map<string, NormalizedCompany>();
  const result: NormalizedCompany[] = [];

  // A company may appear twice under different keys — row 441 `SCD Company` has
  // no staff.am link while row 1383 does, so a staff-key-only pass would miss
  // it. Both keys are registered for every company and both are consulted.
  for (const company of normalized) {
    const staffKey = company.externalIds.staffAm ? `staff:${company.externalIds.staffAm}` : null;
    const nameKey = `name:${company.dedupeKey}`;

    const existing =
      (staffKey ? byKey.get(staffKey) : undefined) ?? byKey.get(nameKey);

    if (!existing) {
      if (staffKey) byKey.set(staffKey, company);
      byKey.set(nameKey, company);
      result.push(company);
      continue;
    }

    merges.push({
      keptRow: existing.externalIds.datasetRow,
      mergedRow: company.externalIds.datasetRow,
      name: company.name,
      reason:
        staffKey && byKey.get(staffKey) === existing ? 'same staff.am profile' : 'same normalized name',
    });
    mergeInto(existing, company);
    // The surviving record may have just gained a staff.am id from the merge.
    if (existing.externalIds.staffAm) {
      byKey.set(`staff:${existing.externalIds.staffAm}`, existing);
    }
  }

  // ── 3. Candidates (Region E) ─────────────────────────────────────────────
  let candidateRows = 0;
  for (const candidate of parsed.candidates) {
    const normalizedCandidate = normalizeCandidate(candidate);
    const key = `name:${normalizedCandidate.dedupeKey}`;
    const existing = byKey.get(key);
    if (existing) {
      // Already a real company (e.g. Idram, Ucom). Keep the verified record and
      // only record where else it was mentioned.
      existing.sourceRefs.push({
        source: 'markdown-dataset',
        url: null,
        note: `Also listed under unverified candidate group "${candidate.group}"`,
      });
      continue;
    }
    byKey.set(key, normalizedCandidate);
    result.push(normalizedCandidate);
    candidateRows += 1;
  }

  // ── 4. Attach Region C notes ─────────────────────────────────────────────
  let notesAttached = 0;
  const unmatchedNotes: string[] = [];
  for (const note of parsed.notes) {
    const key = `name:${normalizeKeyForNote(note.name)}`;
    const target = byKey.get(key) ?? result.find((c) => c.name.toLowerCase() === note.name.toLowerCase());
    if (!target) {
      unmatchedNotes.push(note.name);
      continue;
    }
    target.about = target.about ? `${target.about}\n\n${note.text}` : note.text;
    notesAttached += 1;
  }

  // ── 5. Unique slugs ──────────────────────────────────────────────────────
  const takenSlugs = new Set<string>();
  for (const company of result) {
    company.slug = uniqueSlug(company.slug || 'company', takenSlugs);
  }

  // ── 5b. staff.am ranks ───────────────────────────────────────────────────
  // The dataset's first ORDERED_COUNT rows ARE the staff.am ordering, so the
  // row number is the rank. Verified against the snapshot taken at crawl time:
  // if the Markdown was reordered since, the ranks would be wrong, and a silent
  // wrong rank is worse than no rank.
  for (const company of result) {
    const row = company.listOrder;
    if (row === null || row > ORDERED_COUNT) continue;
    const expected = RANKED_NAMES[row - 1];
    // The snapshot keeps staff.am spacing verbatim; the table parser collapses
    // runs of whitespace, so compare on the collapsed form.
    const collapse = (value: string) => value.replace(/\s+/g, ' ').trim();
    if (
      expected !== undefined &&
      collapse(expected) !== collapse(company.name) &&
      !company.aliases.some((alias) => collapse(alias) === collapse(expected))
    ) {
      warnings.push({
        line: 0,
        message: `staff.am rank ${row} expected "${expected}" but the dataset has "${company.name}" — rank left empty; re-crawl staff.am`,
        raw: company.name,
      });
      continue;
    }
    company.staffRank = row;
  }

  // ── 6. Statistics ────────────────────────────────────────────────────────
  const citiesBreakdown: Record<string, number> = {};
  const categoryBreakdown: Record<string, number> = {};
  const unmappedSectorTokens: Record<string, number> = {};

  for (const company of result) {
    for (const city of company.cities) {
      citiesBreakdown[city] = (citiesBreakdown[city] ?? 0) + 1;
    }
    for (const slug of company.categorySlugs) {
      categoryBreakdown[slug] = (categoryBreakdown[slug] ?? 0) + 1;
    }
    const { unmappedTokens } = mapSectorToCategories(company.rawSector);
    for (const token of unmappedTokens) {
      unmappedSectorTokens[token] = (unmappedSectorTokens[token] ?? 0) + 1;
    }
  }

  return {
    companies: result,
    categories: CANONICAL_CATEGORIES,
    stats: {
      rowsDiscovered: parsed.companies.length,
      mainTableRows,
      itDepartmentRows,
      candidateRows,
      blocked: blocked.length,
      merged: merges.length,
      notesAttached,
      notesUnmatched: unmatchedNotes.length,
      withEmail: result.filter((c) => c.emails.length > 0).length,
      withPhone: result.filter((c) => c.phones.length > 0).length,
      withWebsite: result.filter((c) => c.website).length,
      withStaffAm: result.filter((c) => c.externalIds.staffAm).length,
      withStaffRank: result.filter((c) => c.staffRank !== null).length,
      withoutAnyContact: result.filter(
        (c) => c.emails.length === 0 && c.phones.length === 0 && !c.website && !c.externalIds.staffAm,
      ).length,
      citiesBreakdown,
      categoryBreakdown,
      unmappedSectorTokens,
      finalCompanies: result.length,
    },
    warnings,
    blocked,
    merges,
    unmatchedNotes,
  };
}

function normalizeKeyForNote(name: string): string {
  // Notes use the same display name as the table row, so reuse the same key
  // derivation the companies went through.
  return normalizeCandidate({ name, group: '', website: null }).dedupeKey;
}

/** Merge duplicate rows without losing anything from either side. */
function mergeInto(target: NormalizedCompany, extra: NormalizedCompany): void {
  if (target.name !== extra.name && !target.aliases.includes(extra.name)) {
    target.aliases.push(extra.name);
  }
  target.emails = unique([...target.emails, ...extra.emails]);
  target.phones = unique([...target.phones, ...extra.phones]);
  target.cities = unique([...target.cities, ...extra.cities]);
  target.rawCities = unique([...target.rawCities, ...extra.rawCities]);
  target.city ??= extra.city;
  target.website ??= extra.website;
  target.careersUrl ??= extra.careersUrl;
  target.externalIds.staffAm ??= extra.externalIds.staffAm;
  target.rawSector = target.rawSector ?? extra.rawSector;
  target.categorySlugs = unique([...target.categorySlugs, ...extra.categorySlugs]).filter(
    (slug, _i, all) => all.length === 1 || slug !== 'other',
  );
  target.sourceRefs.push(...extra.sourceRefs);
  if (extra.about) target.about = target.about ? `${target.about}\n\n${extra.about}` : extra.about;
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}
