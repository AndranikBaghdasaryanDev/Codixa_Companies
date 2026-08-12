import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * §37. Every AI call is recorded — which makes debugging possible, gives the
 * cost controls of §38 something to read, and lets a repeated search reuse a
 * recent result instead of paying for it twice.
 */
const aiSearchSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    companyName: { type: String, default: null },

    query: { type: String, required: true },
    status: { type: String, enum: ['running', 'completed', 'failed'], default: 'running' },

    sources: { type: [String], default: [] },
    toolCalls: {
      type: [
        {
          name: String,
          argumentsSummary: String,
          durationMs: Number,
          ok: Boolean,
          _id: false,
        },
      ],
      default: [],
    },

    resultsCount: { type: Number, default: 0 },
    verifiedCount: { type: Number, default: 0 },
    durationMs: { type: Number, default: null },
    error: { type: String, default: null },
    model: { type: String, default: null },
  },
  { timestamps: true },
);

aiSearchSchema.index({ company: 1, createdAt: -1 });

export type AiSearchDocument = InferSchemaType<typeof aiSearchSchema>;
export const AiSearch = model('AiSearch', aiSearchSchema);
