import { Schema, model, type InferSchemaType } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'company_added',
  'job_found',
  'application_status',
  'company_responded',
  'cv_request',
  'ai_search_completed',
  'system',
] as const;

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true },
    message: { type: String, default: null },
    icon: { type: String, default: null },
    read: { type: Boolean, default: false },
    entityType: { type: String, default: null },
    entityId: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

export type NotificationDocument = InferSchemaType<typeof notificationSchema>;
export const Notification = model('Notification', notificationSchema);
