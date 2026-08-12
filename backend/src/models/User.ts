import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * `passwordHash` carries `select: false`, so it is absent from every query
 * result unless explicitly requested. That makes leaking it through a
 * `res.json(user)` structurally impossible rather than a matter of discipline
 * (§54: "never expose passwords").
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    surname: { type: String, default: null, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },

    role: { type: Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
    status: { type: String, enum: ['active', 'disabled', 'invited'], default: 'active' },

    // Profile (§20)
    profileImage: { type: String, default: null },
    phone: { type: String, default: null },
    profession: { type: String, default: null },
    position: { type: String, default: null },
    bio: { type: String, default: null },
    skills: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    profileCompleted: { type: Boolean, default: false },

    // Job preferences (§47)
    preferences: {
      preferredRoles: { type: [String], default: [] },
      preferredCategories: { type: [{ type: Schema.Types.ObjectId, ref: 'Category' }], default: [] },
      preferredCompanies: { type: [{ type: Schema.Types.ObjectId, ref: 'Company' }], default: [] },
      locations: { type: [String], default: [] },
      remoteOnly: { type: Boolean, default: false },
      notifications: {
        email: { type: Boolean, default: true },
        applications: { type: Boolean, default: true },
        companies: { type: Boolean, default: true },
        jobs: { type: Boolean, default: true },
      },
    },

    /**
     * Bumped on logout and password change. Refresh tokens carry the version
     * they were issued with, so a single increment revokes every outstanding
     * session without storing a token list (§54, refresh rotation).
     */
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    mustChangePassword: { type: Boolean, default: false },

    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.index({ status: 1, deletedAt: 1 });
userSchema.index({ name: 'text', surname: 'text', email: 'text' }, { name: 'user_search' });

export type UserDocument = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
