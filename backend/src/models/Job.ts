import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * Normalised vacancy (§66). Every provider — staff.am, a company careers page,
 * the AI discovery agent — writes this one shape.
 *
 * `verified` is false unless the job was retrieved from a source URL that
 * actually resolved. An unverified job is rendered as unverified; it is never
 * presented as a confirmed vacancy (§36, Rule 5).
 */
const jobSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, index: true },

    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    companyName: { type: String, required: true },

    description: { type: String, default: null },
    requirements: { type: [String], default: [] },

    location: { type: String, default: null },
    remote: { type: Boolean, default: false },
    employmentType: {
      type: String,
      enum: ['full_time', 'part_time', 'contract', 'internship', 'temporary', 'unknown'],
      default: 'unknown',
    },
    categories: { type: [{ type: Schema.Types.ObjectId, ref: 'Category' }], default: [] },

    salary: {
      min: { type: Number, default: null },
      max: { type: Number, default: null },
      currency: { type: String, default: null },
      period: { type: String, default: null },
    },

    source: { type: String, required: true },
    sourceUrl: { type: String, default: null },
    applicationUrl: { type: String, default: null },
    /** Provider-native id. `source + externalId` is the duplicate key (§67). */
    externalId: { type: String, default: null },

    postedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },

    verified: { type: Boolean, default: false },
    confidence: { type: Number, default: null },
    discoveredBy: { type: String, enum: ['provider', 'ai', 'manual'], default: 'provider' },
    aiSearch: { type: Schema.Types.ObjectId, ref: 'AiSearch', default: null },

    status: { type: String, enum: ['open', 'closed', 'expired'], default: 'open' },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Partial unique index: many jobs legitimately have no externalId (manual,
// AI-discovered), and a plain unique index would collide on all of them.
jobSchema.index(
  { source: 1, externalId: 1 },
  { unique: true, partialFilterExpression: { externalId: { $type: 'string' } } },
);
jobSchema.index({ status: 1, deletedAt: 1, postedAt: -1 });
jobSchema.index({ company: 1, status: 1 });
jobSchema.index(
  { title: 'text', companyName: 'text', description: 'text', location: 'text' },
  { name: 'job_search', weights: { title: 10, companyName: 6, location: 3, description: 1 } },
);

export type JobDocument = InferSchemaType<typeof jobSchema>;
export const Job = model('Job', jobSchema);
