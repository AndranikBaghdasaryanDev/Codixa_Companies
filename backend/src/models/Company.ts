import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * Company schema.
 *
 * Fields the dataset cannot supply (rating, reviewCount, employeeCount) exist
 * but stay `null` after import. Spec Rule 5 forbids fabricating them, so the
 * leaderboard ranks on `metrics.*`, which are internal Codixa measurements and
 * are labelled as such in the UI.
 */

const sourceRefSchema = new Schema(
  {
    source: { type: String, required: true },
    url: { type: String, default: null },
    note: { type: String, default: null },
  },
  { _id: false },
);

const companySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, index: true },
    dedupeKey: { type: String, required: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    aliases: { type: [String], default: [] },

    logo: { type: String, default: null },
    images: { type: [String], default: [] },

    website: { type: String, default: null },
    careersUrl: { type: String, default: null },

    description: { type: String, default: null },
    about: { type: String, default: null },

    rawSector: { type: String, default: null },
    categories: { type: [{ type: Schema.Types.ObjectId, ref: 'Category' }], default: [] },
    industry: { type: String, default: null },

    city: { type: String, default: null },
    cities: { type: [String], default: [] },
    rawCities: { type: [String], default: [] },
    country: { type: String, default: 'AM' },
    address: { type: String, default: null },

    emails: { type: [String], default: [] },
    phones: { type: [String], default: [] },
    socialLinks: {
      linkedin: { type: String, default: null },
      facebook: { type: String, default: null },
      instagram: { type: String, default: null },
      x: { type: String, default: null },
      other: { type: [String], default: [] },
    },

    // Public facts we do not have a source for yet — never invented.
    employeeCount: { type: Number, default: null },
    companySize: { type: String, default: null },
    foundedYear: { type: Number, default: null },
    rating: { type: Number, default: null },
    reviewCount: { type: Number, default: null },

    // Internal Codixa metrics. Always labelled as internal in the UI.
    metrics: {
      views: { type: Number, default: 0 },
      favorites: { type: Number, default: 0 },
      applications: { type: Number, default: 0 },
      jobsCount: { type: Number, default: 0 },
      popularity: { type: Number, default: 0 },
    },

    visibility: { type: String, enum: ['public', 'hidden'], default: 'public' },
    status: { type: String, enum: ['active', 'candidate', 'archived'], default: 'active' },
    verified: { type: Boolean, default: false },

    /**
     * Position in the curated dataset. 1..ORDERED_COUNT reproduce staff.am's
     * view-count ordering; everything after it is a company staff.am does not
     * list, kept in its previous relative order. This is the default browse
     * order, so it is indexed.
     */
    listOrder: { type: Number, default: null },
    /** Rank on staff.am's IT listing, or null when the company is not on it. */
    staffRank: { type: Number, default: null },

    source: { type: String, default: 'manual' },
    sourceRefs: { type: [sourceRefSchema], default: [] },
    externalIds: {
      datasetRow: { type: Number, default: null },
      staffAm: { type: String, default: null },
    },

    unparsed: { type: [String], default: [] },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// §56 — indexes chosen from the actual query patterns of §10/§11/§12.
companySchema.index({ 'externalIds.datasetRow': 1 }, { sparse: true });
companySchema.index({ 'externalIds.staffAm': 1 }, { sparse: true });
companySchema.index({ status: 1, visibility: 1, deletedAt: 1 });
companySchema.index({ categories: 1 });
companySchema.index({ city: 1 });
companySchema.index({ 'metrics.popularity': -1 });
companySchema.index({ listOrder: 1 });
companySchema.index({ staffRank: 1 }, { sparse: true });
companySchema.index(
  { name: 'text', aliases: 'text', rawSector: 'text', city: 'text', description: 'text' },
  { name: 'company_search', weights: { name: 10, aliases: 6, rawSector: 3, city: 2, description: 1 } },
);

export type CompanyDocument = InferSchemaType<typeof companySchema>;
export const Company = model('Company', companySchema);
