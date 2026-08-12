import { Types } from 'mongoose';
import { Notification, type NOTIFICATION_TYPES } from '../models/Notification.js';

type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface CreateNotificationInput {
  userId: string | Types.ObjectId;
  type: NotificationType;
  title: string;
  message?: string;
  entityType?: string;
  entityId?: string;
  icon?: string;
}

/**
 * §94 — one reusable service so every feature produces notifications the same
 * way, instead of each writing its own document shape.
 */
export async function create(input: CreateNotificationInput) {
  return Notification.create({
    user: input.userId,
    type: input.type,
    title: input.title,
    message: input.message ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    icon: input.icon ?? null,
  });
}

export async function createMany(inputs: CreateNotificationInput[]) {
  if (inputs.length === 0) return [];
  return Notification.insertMany(
    inputs.map((input) => ({
      user: input.userId,
      type: input.type,
      title: input.title,
      message: input.message ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      icon: input.icon ?? null,
    })),
  );
}

export async function list(userId: string, options: { page: number; limit: number; unreadOnly?: boolean }) {
  const filter: Record<string, unknown> = { user: userId };
  if (options.unreadOnly) filter.read = false;

  const skip = (options.page - 1) * options.limit;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(options.limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, read: false }),
  ]);

  return {
    items,
    unread,
    meta: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
  };
}

/** Scoped by user id so one account can never mark another's notifications. */
export async function markRead(userId: string, notificationId: string) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { read: true } },
    { new: true },
  ).lean();
}

export async function markAllRead(userId: string) {
  const result = await Notification.updateMany({ user: userId, read: false }, { $set: { read: true } });
  return { updated: result.modifiedCount };
}
