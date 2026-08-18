/**
 * Retires duplicate company documents left behind by earlier imports.
 *
 *   npm run reconcile:duplicates              # dry run — reports, no writes
 *   npm run reconcile:duplicates -- --write
 *
 * Why this exists: until the staff.am re-ordering, the importer keyed documents
 * on `externalIds.datasetRow`. Re-ordering the Markdown changed every row
 * number, and consolidating alternate spellings of the same company ("BeeWeb" /
 * "Bee Web Systems") left the losing side as a stranded document. Those strays
 * are real rows in MongoDB that no longer correspond to any dataset row.
 *
 * Two kinds are handled:
 *   1. Two live documents sharing one `listOrder` — the same dataset row was
 *      written twice, once under its slug and once under its staff.am id.
 *   2. A live document with no `listOrder` at all — its row is gone from the
 *      dataset because it was merged into another row.
 *
 * Nothing is hard-deleted. The loser is soft-deleted (`deletedAt` + hidden,
 * which every read path already filters on) and its name is preserved as an
 * alias on the survivor, so no spelling is lost and the change is reversible.
 */

import { slugify } from '../utils/slug.js';

const write = process.argv.includes('--write');

interface Doc {
  _id: unknown;
  name: string;
  slug: string;
  listOrder: number | null;
  dedupeKey: string;
  aliases: string[];
  emails: string[];
  phones: string[];
  website: string | null;
  externalIds?: { staffAm?: string | null };
}

/** The survivor is the document whose slug is the canonical one for its name. */
function pickSurvivor(a: Doc, b: Doc): [Doc, Doc] {
  const canonical = slugify(a.name);
  if (a.slug === canonical && b.slug !== canonical) return [a, b];
  if (b.slug === canonical && a.slug !== canonical) return [b, a];
  // Tie: keep the one carrying more contact data, then the older document.
  const score = (d: Doc) => d.emails.length + d.phones.length + (d.website ? 1 : 0);
  if (score(a) !== score(b)) return score(a) > score(b) ? [a, b] : [b, a];
  return String(a._id) <= String(b._id) ? [a, b] : [b, a];
}

async function main(): Promise<void> {
  const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
  const { Company } = await import('../models/Company.js');
  await connectDatabase();

  const select = 'name slug listOrder dedupeKey aliases emails phones website externalIds';
  const retire: Array<{ keep: Doc; drop: Doc; reason: string }> = [];

  // ── 1. Two documents on the same dataset row ────────────────────────────
  const collisions = await Company.aggregate<{ _id: number; ids: unknown[] }>([
    { $match: { listOrder: { $ne: null }, deletedAt: null } },
    { $group: { _id: '$listOrder', n: { $sum: 1 }, ids: { $push: '$_id' } } },
    { $match: { n: { $gt: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  for (const group of collisions) {
    const docs = (await Company.find({ _id: { $in: group.ids } })
      .select(select)
      .lean()) as unknown as Doc[];
    // Fold left so a three-way collision also collapses to one survivor.
    let keep = docs[0]!;
    for (const other of docs.slice(1)) {
      const [survivor, loser] = pickSurvivor(keep, other);
      retire.push({ keep: survivor, drop: loser, reason: `duplicate listOrder ${group._id}` });
      keep = survivor;
    }
  }

  // ── 2. Documents whose dataset row no longer exists ─────────────────────
  const stranded = (await Company.find({
    listOrder: null,
    status: { $ne: 'candidate' },
    deletedAt: null,
  })
    .select(select)
    .lean()) as unknown as Doc[];

  // "eWorks" and "e-Works" are the same company, but the dedupe key keeps the
  // separator as a space, so they never compare equal. Stripping everything but
  // letters and digits catches that whole family of spelling differences.
  const tighten = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const liveByTightKey = new Map<string, Doc>();
  for (const doc of (await Company.find({ listOrder: { $ne: null }, deletedAt: null })
    .select(select)
    .lean()) as unknown as Doc[]) {
    const key = tighten(doc.dedupeKey);
    if (!liveByTightKey.has(key)) liveByTightKey.set(key, doc);
  }

  for (const doc of stranded) {
    const staffAm = doc.externalIds?.staffAm ?? null;
    const counterpart = ((await Company.findOne({
      _id: { $ne: doc._id },
      listOrder: { $ne: null },
      deletedAt: null,
      $or: [
        ...(staffAm ? [{ 'externalIds.staffAm': staffAm }] : []),
        { dedupeKey: doc.dedupeKey },
        { aliases: doc.name },
        { slug: slugify(doc.name) },
      ],
    })
      .select(select)
      .lean()) as unknown as Doc | null) ?? liveByTightKey.get(tighten(doc.dedupeKey)) ?? null;

    if (!counterpart) {
      console.log(`  ? ${doc.name} — no dataset row and no counterpart; left untouched`);
      continue;
    }
    retire.push({ keep: counterpart, drop: doc, reason: 'row merged away in the dataset' });
  }

  console.log(`\n  ${retire.length} document(s) to retire  (${write ? 'WRITE' : 'DRY RUN'})\n`);
  for (const { keep, drop, reason } of retire) {
    console.log(`    retire "${drop.name}" (${drop.slug}) → keep "${keep.name}" (${keep.slug})  — ${reason}`);
  }

  if (write) {
    for (const { keep, drop } of retire) {
      const aliases = new Set([...keep.aliases, drop.name]);
      aliases.delete(keep.name);
      const patch: Record<string, unknown> = { aliases: [...aliases] };
      // A staff.am id held only by the loser would otherwise be lost.
      if (drop.externalIds?.staffAm && !keep.externalIds?.staffAm) {
        patch['externalIds.staffAm'] = drop.externalIds.staffAm;
      }
      await Company.updateOne({ _id: keep._id as never }, { $set: patch });
      await Company.updateOne(
        { _id: drop._id as never },
        { $set: { deletedAt: new Date(), visibility: 'hidden' } },
      );
    }
    console.log(`\n  Retired ${retire.length} document(s).`);
  } else {
    console.log('\n  Dry run only. Re-run with --write to apply.');
  }

  await disconnectDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
