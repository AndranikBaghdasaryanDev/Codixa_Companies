import { Company } from '../models/Company.js';
import { Category } from '../models/Category.js';
import { Types } from 'mongoose';

/**
 * §31 — "Do not fabricate data. Every metric must have a source or clearly
 * indicate that it is an internal Codixa metric."
 *
 * The imported dataset contains no ratings, review counts or employee numbers,
 * so those boards would have nothing honest to rank. Every board below is
 * declared with its provenance, and boards that need absent public data are
 * returned as `available: false` with the reason — never filled with zeroes
 * that would read as real measurements.
 */

export type BoardKey =
  | 'most_popular'
  | 'most_viewed'
  | 'most_favorited'
  | 'most_applied'
  | 'most_vacancies'
  | 'largest'
  | 'highest_rated'
  | 'most_reviewed';

interface BoardDefinition {
  key: BoardKey;
  label: string;
  field: string;
  provenance: 'internal' | 'public';
  description: string;
}

const BOARDS: BoardDefinition[] = [
  { key: 'most_popular', label: 'Most popular', field: 'metrics.popularity', provenance: 'internal', description: 'Codixa engagement score' },
  { key: 'most_viewed', label: 'Most viewed', field: 'metrics.views', provenance: 'internal', description: 'Company detail views inside Codixa' },
  { key: 'most_favorited', label: 'Most favorited', field: 'metrics.favorites', provenance: 'internal', description: 'Codixa users who saved this company' },
  { key: 'most_applied', label: 'Most applied to', field: 'metrics.applications', provenance: 'internal', description: 'Applications created in Codixa' },
  { key: 'most_vacancies', label: 'Most vacancies', field: 'metrics.jobsCount', provenance: 'internal', description: 'Open vacancies discovered from public sources' },
  { key: 'largest', label: 'Largest companies', field: 'employeeCount', provenance: 'public', description: 'Employee count from a public source' },
  { key: 'highest_rated', label: 'Highest rated', field: 'rating', provenance: 'public', description: 'Public rating' },
  { key: 'most_reviewed', label: 'Most reviewed', field: 'reviewCount', provenance: 'public', description: 'Public review count' },
];

export function boards() {
  return BOARDS.map(({ key, label, provenance, description }) => ({ key, label, provenance, description }));
}

export async function getBoard(key: BoardKey, options: { limit: number; category?: string }) {
  const board = BOARDS.find((entry) => entry.key === key);
  if (!board) {
    return { available: false, reason: `Unknown leaderboard "${key}"`, board: null, entries: [] };
  }

  const filter: Record<string, unknown> = { deletedAt: null, status: 'active', visibility: 'public' };

  if (options.category) {
    const category = Types.ObjectId.isValid(options.category)
      ? { _id: new Types.ObjectId(options.category) }
      : { slug: options.category };
    const resolved = await Category.findOne(category).select('_id').lean();
    if (resolved) filter.categories = resolved._id;
  }

  // A public-data board is only offered once at least one company actually has
  // that value. Otherwise it would be an empty ranking pretending to be a real
  // one.
  if (board.provenance === 'public') {
    const populated = await Company.countDocuments({ ...filter, [board.field]: { $ne: null } });
    if (populated === 0) {
      return {
        available: false,
        board: { ...board },
        entries: [],
        reason:
          `No company in the database has a verified ${board.label.toLowerCase()} value. ` +
          `The source dataset does not publish this field, and Codixa does not estimate it.`,
      };
    }
    filter[board.field] = { $ne: null };
  }

  const entries = await Company.find(filter)
    .select(`name slug city cities rawSector categories metrics employeeCount rating reviewCount`)
    .populate('categories', 'name slug')
    .sort({ [board.field]: -1, name: 1 })
    .limit(options.limit)
    .lean();

  return {
    available: true,
    board: { ...board },
    entries: entries.map((company, index) => ({
      rank: index + 1,
      ...company,
      value: board.field.split('.').reduce<unknown>((acc, part) => (acc as Record<string, unknown>)?.[part], company),
    })),
  };
}

/**
 * Recomputes `metrics.popularity` from the internal signals of §31. Weights are
 * arbitrary but declared, and the score is always labelled as a Codixa metric.
 */
export async function recalculatePopularity() {
  const result = await Company.updateMany({ deletedAt: null }, [
    {
      $set: {
        'metrics.popularity': {
          $add: [
            { $multiply: [{ $ifNull: ['$metrics.views', 0] }, 1] },
            { $multiply: [{ $ifNull: ['$metrics.favorites', 0] }, 5] },
            { $multiply: [{ $ifNull: ['$metrics.applications', 0] }, 8] },
            { $multiply: [{ $ifNull: ['$metrics.jobsCount', 0] }, 3] },
          ],
        },
      },
    },
  ]);

  return { updated: result.modifiedCount };
}
