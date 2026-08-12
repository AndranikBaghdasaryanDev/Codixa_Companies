import { Cv } from '../models/Cv.js';
import { getStorageProvider, getStorageProviderByName } from '../integrations/storage/index.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

/** §52/§53 — allowlist by MIME type, and cap the size before anything is written. */
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const MAX_BYTES = 8 * 1024 * 1024;

export async function upload(userId: string, input: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  title: string;
  targetPosition?: string;
  isDefault?: boolean;
}) {
  if (!ALLOWED_MIME.has(input.mimeType)) {
    throw badRequest('Only PDF, DOC and DOCX files are accepted', { received: input.mimeType });
  }
  if (input.buffer.length > MAX_BYTES) {
    throw badRequest('File is larger than 8 MB');
  }
  // A PDF must actually start with %PDF — the declared MIME type comes from the
  // client and cannot be trusted on its own (§54).
  if (input.mimeType === 'application/pdf' && input.buffer.subarray(0, 4).toString() !== '%PDF') {
    throw badRequest('This file is not a valid PDF despite its content type');
  }

  const storage = getStorageProvider();
  const stored = await storage.put({
    buffer: input.buffer,
    originalName: input.originalName,
    mimeType: input.mimeType,
    folder: `cvs/${userId}`,
  });

  const existingCount = await Cv.countDocuments({ user: userId, deletedAt: null });
  const shouldBeDefault = input.isDefault || existingCount === 0;

  if (shouldBeDefault) {
    await Cv.updateMany({ user: userId }, { $set: { isDefault: false } });
  }

  const cv = await Cv.create({
    user: userId,
    title: input.title,
    targetPosition: input.targetPosition ?? null,
    storageKey: stored.key,
    storageProvider: stored.provider,
    originalName: input.originalName,
    mimeType: input.mimeType,
    fileSize: stored.size,
    isDefault: shouldBeDefault,
  });

  return cv.toObject();
}

export async function list(userId: string) {
  return Cv.find({ user: userId, deletedAt: null }).sort({ isDefault: -1, createdAt: -1 }).lean();
}

async function ownedCv(cvId: string, userId: string) {
  const cv = await Cv.findOne({ _id: cvId, deletedAt: null }).lean();
  if (!cv) throw notFound('CV');
  // §92 — a CV is private to its owner. Even an administrator reads it through
  // an explicitly authorised path, never this one.
  if (String(cv.user) !== userId) throw forbidden('This CV belongs to another user');
  return cv;
}

export async function download(cvId: string, userId: string) {
  const cv = await ownedCv(cvId, userId);
  const buffer = await getStorageProviderByName(cv.storageProvider).get(cv.storageKey);
  return { buffer, mimeType: cv.mimeType, filename: cv.originalName };
}

export async function rename(cvId: string, userId: string, title: string) {
  await ownedCv(cvId, userId);
  return Cv.findByIdAndUpdate(cvId, { $set: { title } }, { new: true }).lean();
}

export async function setDefault(cvId: string, userId: string) {
  await ownedCv(cvId, userId);
  await Cv.updateMany({ user: userId }, { $set: { isDefault: false } });
  return Cv.findByIdAndUpdate(cvId, { $set: { isDefault: true } }, { new: true }).lean();
}

export async function remove(cvId: string, userId: string) {
  const cv = await ownedCv(cvId, userId);

  // Soft delete keeps the application history readable — an application that
  // referenced this CV must still say which one it was (§28).
  await Cv.updateOne({ _id: cvId }, { $set: { deletedAt: new Date(), isDefault: false } });

  if (cv.isDefault) {
    const next = await Cv.findOne({ user: userId, deletedAt: null }).sort({ createdAt: -1 });
    if (next) await Cv.updateOne({ _id: next._id }, { $set: { isDefault: true } });
  }

  return { id: cvId };
}
