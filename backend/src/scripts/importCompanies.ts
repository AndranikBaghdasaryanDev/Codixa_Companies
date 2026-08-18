/**
 * PHASE 7 — Company importer (spec §68).
 *
 * Not a one-off script: it is idempotent and re-runnable. Re-running updates
 * existing documents instead of duplicating them, keyed on the dataset row id
 * and the staff.am external id.
 *
 *   npm run import:companies              # dry run — parses, reports, no DB
 *   npm run import:companies -- --write   # writes to MongoDB Atlas
 *   npm run import:companies -- --file ../OTHER.md
 *   npm run import:companies -- --json report.json
 *
 * The source Markdown is opened read-only and is never modified.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildImportPlan, type ImportPlan } from '../integrations/import/buildImportPlan.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATASET = resolve(HERE, '../../../ARMENIA_IT_COMPANIES.md');

interface Cli {
  write: boolean;
  file: string;
  json: string | null;
  verbose: boolean;
}

function parseCli(argv: string[]): Cli {
  const cli: Cli = { write: false, file: DEFAULT_DATASET, json: null, verbose: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') cli.write = true;
    else if (arg === '--verbose') cli.verbose = true;
    else if (arg === '--file') cli.file = resolve(process.cwd(), argv[++i] ?? '');
    else if (arg === '--json') cli.json = resolve(process.cwd(), argv[++i] ?? 'import-report.json');
  }
  return cli;
}

const pad = (value: string | number, width: number) => String(value).padStart(width);

function printReport(plan: ImportPlan, cli: Cli): void {
  const s = plan.stats;
  const line = '─'.repeat(64);

  console.log(`\n${line}`);
  console.log('  Codixa Companies — Markdown import report');
  console.log(`  source: ${cli.file}`);
  console.log(`  mode:   ${cli.write ? 'WRITE (MongoDB)' : 'DRY RUN (no database writes)'}`);
  console.log(line);

  console.log('\n  PARSING');
  console.log(`    Rows discovered in tables ......... ${pad(s.rowsDiscovered, 6)}`);
  console.log(`      main company table .............. ${pad(s.mainTableRows, 6)}`);
  console.log(`      IT-department table ............. ${pad(s.itDepartmentRows, 6)}`);
  console.log(`    Unverified candidates added ....... ${pad(s.candidateRows, 6)}`);
  console.log(`    Blocked (documented as not found) . ${pad(s.blocked, 6)}`);
  console.log(`    Duplicates merged ................. ${pad(s.merged, 6)}`);
  console.log(`    Notes attached to companies ....... ${pad(s.notesAttached, 6)}`);
  console.log(`    Notes with no matching company .... ${pad(s.notesUnmatched, 6)}`);
  console.log(`    Parser warnings ................... ${pad(plan.warnings.length, 6)}`);

  console.log('\n  COVERAGE');
  console.log(`    With email ........................ ${pad(s.withEmail, 6)}`);
  console.log(`    With phone ........................ ${pad(s.withPhone, 6)}`);
  console.log(`    With website ...................... ${pad(s.withWebsite, 6)}`);
  console.log(`    With staff.am profile ............. ${pad(s.withStaffAm, 6)}`);
  console.log(`    With staff.am rank (view order) ... ${pad(s.withStaffRank, 6)}`);
  console.log(`    With no contact data at all ....... ${pad(s.withoutAnyContact, 6)}`);

  console.log('\n  CITIES');
  for (const [city, count] of Object.entries(s.citiesBreakdown).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${city.padEnd(30, '.')} ${pad(count, 6)}`);
  }

  console.log('\n  CATEGORIES');
  const categories = Object.entries(s.categoryBreakdown).sort((a, b) => b[1] - a[1]);
  for (const [slug, count] of categories.slice(0, cli.verbose ? categories.length : 15)) {
    console.log(`    ${slug.padEnd(30, '.')} ${pad(count, 6)}`);
  }
  if (!cli.verbose && categories.length > 15) {
    console.log(`    … ${categories.length - 15} more (use --verbose)`);
  }

  const unmapped = Object.entries(s.unmappedSectorTokens).sort((a, b) => b[1] - a[1]);
  if (unmapped.length > 0) {
    console.log('\n  UNMAPPED SECTOR TOKENS  (add these to categoryMap.ts)');
    for (const [token, count] of unmapped) console.log(`    ${token.padEnd(30, '.')} ${pad(count, 6)}`);
  }

  if (plan.blocked.length > 0) {
    console.log('\n  BLOCKED — recorded in the dataset as not found in any source');
    for (const name of plan.blocked) console.log(`    ✗ ${name}`);
  }

  if (plan.merges.length > 0) {
    console.log('\n  MERGES');
    for (const merge of plan.merges) {
      console.log(`    row ${merge.mergedRow} → row ${merge.keptRow}  ${merge.name}  (${merge.reason})`);
    }
  }

  if (plan.unmatchedNotes.length > 0) {
    console.log('\n  NOTES WITH NO MATCHING COMPANY');
    for (const name of plan.unmatchedNotes) console.log(`    ? ${name}`);
  }

  if (plan.warnings.length > 0) {
    console.log('\n  WARNINGS');
    for (const warning of plan.warnings.slice(0, cli.verbose ? plan.warnings.length : 20)) {
      console.log(`    line ${warning.line}: ${warning.message}`);
    }
    if (!cli.verbose && plan.warnings.length > 20) {
      console.log(`    … ${plan.warnings.length - 20} more (use --verbose)`);
    }
  }

  console.log(`\n  TOTAL COMPANIES TO PERSIST ........... ${pad(s.finalCompanies, 6)}`);
  console.log(`${line}\n`);
}

async function persist(plan: ImportPlan): Promise<void> {
  // Imported lazily so a dry run needs neither mongoose nor a connection string.
  const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
  const { Category } = await import('../models/Category.js');
  const { Company } = await import('../models/Company.js');

  await connectDatabase();

  console.log('  Upserting categories…');
  const categoryIdBySlug = new Map<string, unknown>();
  for (const [index, category] of plan.categories.entries()) {
    const doc = await Category.findOneAndUpdate(
      { slug: category.slug },
      {
        $set: { name: category.name, description: category.description, order: index, isSystem: true },
        $setOnInsert: { slug: category.slug },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    categoryIdBySlug.set(category.slug, doc!._id);
  }
  console.log(`  Categories ready: ${categoryIdBySlug.size}`);

  let created = 0;
  let updated = 0;
  let failed = 0;
  const failures: Array<{ name: string; error: string }> = [];

  for (const company of plan.companies) {
    const categoryIds = company.categorySlugs
      .map((slug) => categoryIdBySlug.get(slug))
      .filter(Boolean);

    // Idempotency key. NOT the dataset row — row numbers shift whenever the
    // Markdown is re-ordered (as it was for the staff.am ranking), and keying
    // on them would overwrite one company's document with another's data.
    //
    // The slug is checked first because it is the field with the unique index:
    // keying on staff.am alone would try to INSERT a company whose staff.am id
    // is new but whose slug already exists, and the insert would then die on
    // the unique index. Both lookups are resolved to an _id before writing.
    const existing =
      (await Company.findOne({ slug: company.slug }).select('_id').lean()) ??
      (company.externalIds.staffAm
        ? await Company.findOne({ 'externalIds.staffAm': company.externalIds.staffAm })
            .select('_id')
            .lean()
        : null);

    const filter = existing ? { _id: existing._id } : { slug: company.slug };

    try {
      const result = await Company.findOneAndUpdate(
        filter,
        {
          $set: {
            name: company.name,
            normalizedName: company.normalizedName,
            dedupeKey: company.dedupeKey,
            aliases: company.aliases,
            website: company.website,
            careersUrl: company.careersUrl,
            about: company.about,
            rawSector: company.rawSector,
            categories: categoryIds,
            city: company.city,
            cities: company.cities,
            rawCities: company.rawCities,
            country: company.country,
            emails: company.emails,
            phones: company.phones,
            status: company.status,
            verified: company.verified,
            visibility: company.visibility,
            source: company.source,
            sourceRefs: company.sourceRefs,
            'externalIds.staffAm': company.externalIds.staffAm,
            'externalIds.datasetRow': company.externalIds.datasetRow,
            listOrder: company.listOrder,
            staffRank: company.staffRank,
            unparsed: company.unparsed,
          },
          $setOnInsert: {
            slug: company.slug,
          },
        },
        // `includeResultMetadata` (Mongoose 8; `rawResult` in 7) returns the raw
        // driver response, which is the only way to tell an upsert-insert from
        // an update — the document itself looks identical either way.
        { upsert: true, new: false, setDefaultsOnInsert: true, includeResultMetadata: true },
      );

      if ((result as unknown as { lastErrorObject?: { updatedExisting?: boolean } })
        ?.lastErrorObject?.updatedExisting) {
        updated += 1;
      } else {
        created += 1;
      }
    } catch (error) {
      failed += 1;
      failures.push({ name: company.name, error: (error as Error).message });
    }
  }

  console.log('\n  DATABASE');
  console.log(`    Created ........................... ${pad(created, 6)}`);
  console.log(`    Updated ........................... ${pad(updated, 6)}`);
  console.log(`    Failed ............................ ${pad(failed, 6)}`);
  for (const failure of failures.slice(0, 20)) {
    console.log(`      ✗ ${failure.name}: ${failure.error}`);
  }

  // Keep denormalised counters honest.
  for (const [slug, id] of categoryIdBySlug) {
    const count = await Company.countDocuments({ categories: id, deletedAt: null });
    await Category.updateOne({ _id: id as never }, { $set: { companyCount: count } });
    void slug;
  }

  await disconnectDatabase();
  console.log('\n  Done.\n');
}

async function main(): Promise<void> {
  const cli = parseCli(process.argv.slice(2));

  let markdown: string;
  try {
    markdown = await readFile(cli.file, 'utf8');
  } catch (error) {
    console.error(`\n  Cannot read dataset: ${cli.file}`);
    console.error(`  ${(error as Error).message}\n`);
    process.exitCode = 1;
    return;
  }

  const plan = buildImportPlan(markdown);
  printReport(plan, cli);

  if (cli.json) {
    await writeFile(cli.json, JSON.stringify(plan, null, 2), 'utf8');
    console.log(`  Full plan written to ${cli.json}\n`);
  }

  if (!cli.write) {
    console.log('  Dry run only. Re-run with --write to persist to MongoDB.\n');
    return;
  }

  await persist(plan);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
