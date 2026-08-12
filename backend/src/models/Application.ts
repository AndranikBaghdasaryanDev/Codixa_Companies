import { Schema, model, type InferSchemaType } from 'mongoose';

export const APPLICATION_STATUSES = [
  'draft',
  'sent',
  'viewed',
  'in_review',
  'interview',
  'accepted',
  'rejected',
  'withdrawn',
] as const;

const historyEntrySchema = new Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    note: { type: String, default: null },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

/**
 * §23–24. Every status change appends to `history`, so "how many times did I
 * apply and what happened" is answerable without a separate event store.
 */
const applicationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    job: { type: Schema.Types.ObjectId, ref: 'Job', default: null },
    cv: { type: Schema.Types.ObjectId, ref: 'Cv', default: null },

    vacancyTitle: { type: String, default: null },
    message: { type: String, default: null },
    recipientEmail: { type: String, default: null },

    status: { type: String, enum: APPLICATION_STATUSES, default: 'draft' },
    history: { type: [historyEntrySchema], default: [] },

    /**
     * True only when an email provider confirmed delivery. The UI must never
     * claim an application was submitted on the strength of a button click
     * (§41, §65.10).
     */
    deliveryConfirmed: { type: Boolean, default: false },
    sentAt: { type: Date, default: null },

    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

applicationSchema.index({ user: 1, company: 1, createdAt: -1 });
applicationSchema.index({ status: 1, createdAt: -1 });

export type ApplicationDocument = InferSchemaType<typeof applicationSchema>;
export const Application = model('Application', applicationSchema);
