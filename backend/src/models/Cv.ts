import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * §26–28. The binary never lives in MongoDB (§53) — only a storage key the
 * StorageProvider resolves. Files are served through an authorised endpoint,
 * never a public URL.
 */
const cvSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    targetPosition: { type: String, default: null },

    storageKey: { type: String, required: true },
    storageProvider: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },

    isDefault: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

cvSchema.index({ user: 1, deletedAt: 1 });

export type CvDocument = InferSchemaType<typeof cvSchema>;
export const Cv = model('Cv', cvSchema);
