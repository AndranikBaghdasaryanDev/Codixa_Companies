/**
 * Parser for ARMENIA_IT_COMPANIES.md.
 *
 * The source file is READ-ONLY and must never be modified. This module is pure:
 * text in, structured data out, no I/O, no database, so it can be verified with
 * `--dry-run` long before any MongoDB credentials exist.
 *
 * The file has five structurally different regions (see docs/ARCHITECTURE_AUDIT.md):
 *   A  header / metadata                    → ignored, but its counts are lies
 *   B  main 7-column table, rows 1–1591     → companies
 *   C  `**Name** — description` paragraphs  → enrichment for B
 *      plus a `>` blockquote of names that were searched for and NOT found
 *   D  second 6-column table, rows 1592–93  → companies, DIFFERENT column set
 *   E  `·`-separated candidate name lists   → unverified organisations
 *   F  statistics prose                     → ignored
 *
 * Region D drops the `Քաղաք` column, so columns are mapped by HEADER NAME.
 * Index-based parsing corrupts those two rows.
 */

export type CompanyRegion = 'main' | 'it-department';

export interface ParsedCompanyRow {
  datasetRow: number;
  name: string;
  rawSector: string | null;
  rawCity: string | null;
  rawPhone: string | null;
  rawEmail: string | null;
  rawWebsite: string | null;
  region: CompanyRegion;
  sourceLine: number;
}

export interface ParsedNote {
  name: string;
  text: string;
}

export interface ParsedCandidate {
  name: string;
  group: string;
  website: string | null;
}

export interface ParseWarning {
  line: number;
  message: string;
  raw: string;
}

export interface ParseResult {
  companies: ParsedCompanyRow[];
  notes: ParsedNote[];
  /** Names the document explicitly records as "not found in any source". */
  blocklist: string[];
  candidates: ParsedCandidate[];
  warnings: ParseWarning[];
}

/** Header labels (Armenian) → our canonical field names. */
const HEADER_ALIASES: Record<string, keyof ParsedCompanyRow | 'index'> = {
  '#': 'index',
  'ընկերություն': 'name',
  'կազմակերպություն': 'name',
  'ոլորտ': 'rawSector',
  'քաղաք': 'rawCity',
  'հեռախոս': 'rawPhone',
  'email': 'rawEmail',
  'email / cv': 'rawEmail',
  'կայք': 'rawWebsite',
};

const EMPTY_MARKERS = new Set(['', '—', '-', '–', 'n/a', 'null']);

function cleanCell(value: string): string | null {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return EMPTY_MARKERS.has(trimmed.toLowerCase()) ? null : trimmed;
}

function splitRow(line: string): string[] {
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => cell.trim());
}

function isSeparatorRow(line: string): boolean {
  return /^\|[\s:|-]+\|?$/.test(line.trim());
}

function isTableRow(line: string): boolean {
  return line.trim().startsWith('|');
}

export function parseCompaniesMarkdown(markdown: string): ParseResult {
  const lines = markdown.split(/\r?\n/);

  const companies: ParsedCompanyRow[] = [];
  const notes: ParsedNote[] = [];
  const blocklist: string[] = [];
  const candidates: ParsedCandidate[] = [];
  const warnings: ParseWarning[] = [];

  let columnMap: Array<keyof ParsedCompanyRow | 'index' | null> | null = null;
  let tableCount = 0;
  let sawFirstTable = false;
  let reachedTrailingSections = false;
  let inCandidateSection = false;
  let candidateGroup = 'Unclassified';
  const seenRowNumbers = new Map<number, number>();

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!;
    const line = raw.trim();
    const lineNumber = i + 1;

    // ── Tables (regions B and D) ───────────────────────────────────────────
    if (isTableRow(line)) {
      if (isSeparatorRow(line)) continue;

      const cells = splitRow(line);
      const isHeader = cells.some((cell) =>
        HEADER_ALIASES[cell.toLowerCase()] === 'name',
      );

      if (isHeader) {
        columnMap = cells.map((cell) => HEADER_ALIASES[cell.toLowerCase()] ?? null);
        tableCount += 1;
        sawFirstTable = true;
        const unknown = cells.filter((cell) => !(cell.toLowerCase() in HEADER_ALIASES));
        if (unknown.length > 0) {
          warnings.push({
            line: lineNumber,
            message: `Unrecognised column header(s): ${unknown.join(', ')} — those cells are not imported`,
            raw: line,
          });
        }
        continue;
      }

      if (!columnMap) {
        warnings.push({ line: lineNumber, message: 'Table row before any header row', raw: line });
        continue;
      }

      // Two rows in the dataset (1075 InConcept Labs, 1383 SCD Company) carry an
      // extra `—` cell, shifting every later column by one. Left uncorrected the
      // city lands in the phone column and the staff.am link is lost entirely.
      // Drop surplus placeholder cells rather than the data behind them.
      const aligned = [...cells];
      while (aligned.length > columnMap.length) {
        const surplus = aligned.findIndex((cell, index) => index > 1 && cleanCell(cell) === null);
        if (surplus === -1) break;
        aligned.splice(surplus, 1);
      }
      if (aligned.length !== cells.length) {
        warnings.push({
          line: lineNumber,
          message: `Row has ${cells.length} cells but the table header has ${columnMap.length}; dropped ${cells.length - aligned.length} empty cell(s) to realign`,
          raw: line,
        });
      } else if (cells.length !== columnMap.length) {
        warnings.push({
          line: lineNumber,
          message: `Row has ${cells.length} cells but the table header has ${columnMap.length}; columns may be misaligned`,
          raw: line,
        });
      }

      const row: Partial<ParsedCompanyRow> = {};
      let datasetRow: number | null = null;

      for (let c = 0; c < columnMap.length; c += 1) {
        const field = columnMap[c];
        if (!field) continue;
        const value = aligned[c] ?? '';
        if (field === 'index') {
          const parsed = Number.parseInt(value.trim(), 10);
          datasetRow = Number.isFinite(parsed) ? parsed : null;
        } else if (field === 'name') {
          row.name = value.replace(/\s+/g, ' ').trim();
        } else {
          (row as Record<string, string | null>)[field] = cleanCell(value);
        }
      }

      if (datasetRow === null) {
        warnings.push({ line: lineNumber, message: 'Row has no numeric id — skipped', raw: line });
        continue;
      }
      if (!row.name) {
        warnings.push({ line: lineNumber, message: `Row ${datasetRow} has no company name — skipped`, raw: line });
        continue;
      }
      const previous = seenRowNumbers.get(datasetRow);
      if (previous !== undefined) {
        warnings.push({
          line: lineNumber,
          message: `Duplicate dataset row id ${datasetRow} (first seen on line ${previous})`,
          raw: line,
        });
      }
      seenRowNumbers.set(datasetRow, lineNumber);

      companies.push({
        datasetRow,
        name: row.name,
        rawSector: row.rawSector ?? null,
        rawCity: row.rawCity ?? null,
        rawPhone: row.rawPhone ?? null,
        rawEmail: row.rawEmail ?? null,
        rawWebsite: row.rawWebsite ?? null,
        region: tableCount === 1 ? 'main' : 'it-department',
        sourceLine: lineNumber,
      });
      continue;
    }

    // Leaving a table resets the column map so a stray row cannot inherit it.
    columnMap = null;

    // ── Headings ───────────────────────────────────────────────────────────
    if (line.startsWith('#')) {
      if (sawFirstTable) reachedTrailingSections = true;
      inCandidateSection = /Ստուգման ենթակա/.test(line);
      if (inCandidateSection) candidateGroup = 'Unclassified';
      continue;
    }

    // ── Region C: not-found blockquote ─────────────────────────────────────
    if (line.startsWith('>')) {
      for (const match of line.matchAll(/\*\*(.+?)\*\*/g)) {
        const name = match[1]!.trim();
        if (name && !blocklist.includes(name)) blocklist.push(name);
      }
      continue;
    }

    // ── Region C: `**Name** — description` enrichment notes ────────────────
    // Only valid after the first table (line 7's `**Աղբյուրներ՝**` precedes it)
    // and before the trailing `##` sections (which contain `- **1593 գրառում**`).
    if (sawFirstTable && !reachedTrailingSections) {
      const note = /^\*\*(.+?)\*\*\s*[—–-]\s*(.+)$/.exec(line);
      if (note) {
        notes.push({ name: note[1]!.trim(), text: note[2]!.trim() });
        continue;
      }
    }

    // ── Region E: unverified candidate organisations ───────────────────────
    if (inCandidateSection && line.length > 0 && !line.startsWith('---')) {
      const groupOnly = /^\*\*(.+?)\*\*(.*)$/.exec(line);
      if (groupOnly) {
        candidateGroup = groupOnly[1]!.trim();
        // A group heading may carry no names of its own; names follow below.
        const inlineRest = groupOnly[2]!.trim();
        if (!inlineRest.includes('·')) continue;
        pushCandidates(inlineRest, candidateGroup, candidates);
        continue;
      }
      // Name lists are short and `·`-separated. The explanatory paragraph under
      // the heading also starts with a letter, so exclude anything carrying
      // inline emphasis or reading like a sentence.
      const looksLikeProse = line.includes('**') || line.length > 220;
      if (!looksLikeProse && (line.includes('·') || line.length < 120)) {
        pushCandidates(line, candidateGroup, candidates);
      }
    }
  }

  if (tableCount === 0) {
    warnings.push({ line: 0, message: 'No company table found in the Markdown file', raw: '' });
  }

  return { companies, notes, blocklist, candidates, warnings };
}

const DOMAIN_IN_PARENS = /\(([^)]*)\)/;

function pushCandidates(text: string, group: string, out: ParsedCandidate[]): void {
  for (const part of text.split('·')) {
    const chunk = part.trim();
    if (!chunk) continue;

    let website: string | null = null;
    const parens = DOMAIN_IN_PARENS.exec(chunk);
    if (parens) {
      // `Evocabank (evoca.am)` and `EKENG (ekeng.am — ...)`
      const candidateDomain = parens[1]!.split(/[\s—–]/)[0]!.trim();
      if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(candidateDomain)) website = candidateDomain;
    }

    const name = chunk.replace(DOMAIN_IN_PARENS, '').replace(/\s+/g, ' ').trim();
    if (!name || name.length < 2) continue;
    if (out.some((existing) => existing.name === name)) continue;

    out.push({ name, group, website });
  }
}
