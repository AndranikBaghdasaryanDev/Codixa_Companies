import { Schema, model, type InferSchemaType } from 'mongoose';

const favoriteSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  },
  { timestamps: true },
);

// §67 — the uniqueness rule for favorites is the pair, enforced by the database
// rather than by a read-then-write race in application code.
favoriteSchema.index({ user: 1, company: 1 }, { unique: true });

export type FavoriteDocument = InferSchemaType<typeof favoriteSchema>;
export const Favorite = model('Favorite', favoriteSchema);
