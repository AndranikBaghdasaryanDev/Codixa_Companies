import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * §43 — the record of an outgoing application email.
 *
 * `deliveryPath` records *how* it left the platform, because that determines
 * what the UI may honestly claim: only `user_mailbox` and `platform_sender`
 * mean Codixa actually transmitted it.
 */
const emailMessageSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    application: { type: Schema.Types.ObjectId, ref: 'Application', default: null, index: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null },

    fromEmail: { type: String, required: true },
    replyTo: { type: String, default: null },
    recipient: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, default: null },
    cv: { type: Schema.Types.ObjectId, ref: 'Cv', default: null },
    attachmentName: { type: String, default: null },

    deliveryPath: {
      type: String,
      enum: ['user_mailbox', 'platform_sender', 'manual'],
      required: true,
    },
    provider: { type: String, required: true },
    providerMessageId: { type: String, default: null },

    status: { type: String, enum: ['sent', 'failed'], required: true },
    error: { type: String, default: null },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

emailMessageSchema.index({ user: 1, sentAt: -1 });

export type EmailMessageDocument = InferSchemaType<typeof emailMessageSchema>;
export const EmailMessage = model('EmailMessage', emailMessageSchema);
