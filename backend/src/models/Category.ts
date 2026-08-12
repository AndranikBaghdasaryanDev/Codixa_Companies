import { Schema, model, type InferSchemaType } from 'mongoose';

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: null },
    parent: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    companyCount: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
    isSystem: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

categorySchema.index({ name: 1 });

export type CategoryDocument = InferSchemaType<typeof categorySchema>;
export const Category = model('Category', categorySchema);
