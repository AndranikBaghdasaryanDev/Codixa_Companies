import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * A mailbox a user has explicitly connected (§44, §46).
 *
 * `refreshTokenEncrypted` is written by the service through `utils/crypto` and
 * is `select: false`, so it cannot reach a response by accident — the same
 * protection the password hash gets.
 */
const emailAccountSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    provider: { type: String, enum: ['gmail', 'outlook', 'smtp'], required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    displayName: { type: String, default: null },

    refreshTokenEncrypted: { type: String, default: null, select: false },
    scopes: { type: [String], default: [] },

    status: { type: String, enum: ['connected', 'revoked', 'error'], default: 'connected' },
    lastError: { type: String, default: null },
    connectedAt: { type: Date, default: Date.now },
    lastUsedAt: { type: Date, default: null },

    // §46 — user email preferences
    signature: { type: String, default: null },
    defaultSubject: { type: String, default: null },
    defaultMessage: { type: String, default: null },
  },
  { timestamps: true },
);

export type EmailAccountDocument = InferSchemaType<typeof emailAccountSchema>;
export const EmailAccount = model('EmailAccount', emailAccountSchema);
