import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import type { PutInput, StorageProvider, StoredFile } from './StorageProvider.js';

/**
 * Cloudinary adapter with two distinct modes, because the product stores two
 * kinds of file with opposite requirements:
 *
 *   private (CVs)    → resource_type 'raw', type 'authenticated'.
 *                      The plain delivery URL returns 401; the bytes are only
 *                      reachable through a short-lived signed URL that this
 *                      process generates after its own authorisation check (§92).
 *
 *   public (logos)   → resource_type 'image', type 'upload'.
 *                      A company mark is public information and needs a URL an
 *                      <img> tag can use directly.
 */
export class CloudinaryStorageProvider implements StorageProvider {
  readonly name = 'cloudinary';

  private static readonly SIGNED_URL_TTL_SECONDS = 120;

  constructor(cloudName: string, apiKey: string, apiSecret: string) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }

  async put({ buffer, originalName, mimeType, folder, visibility = 'private' }: PutInput): Promise<StoredFile> {
    const isPublic = visibility === 'public';
    const extension = extname(originalName).slice(0, 10);

    // Public assets keep a readable id so the URL is inspectable; private ones
    // get a random id so a path cannot be guessed from the company name.
    const publicId = isPublic
      ? `${folder}/${originalName.replace(extension, '').replace(/[^a-zA-Z0-9-_]/g, '-').slice(0, 80)}`
      : `${folder}/${randomUUID()}${extension}`;

    const uploaded = await new Promise<{ public_id: string; bytes: number; secure_url: string }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            public_id: publicId,
            resource_type: isPublic ? 'image' : 'raw',
            type: isPublic ? 'upload' : 'authenticated',
            overwrite: isPublic,
            use_filename: false,
            unique_filename: false,
          },
          (error, result) => {
            if (error || !result) {
              reject(
                error instanceof Error
                  ? error
                  : new Error(String((error as { message?: string })?.message ?? 'Cloudinary upload failed')),
              );
              return;
            }
            resolve({ public_id: result.public_id, bytes: result.bytes, secure_url: result.secure_url });
          },
        );
        stream.end(buffer);
      },
    );

    return {
      key: uploaded.public_id,
      provider: this.name,
      size: uploaded.bytes || buffer.length,
      mimeType,
      originalName,
      url: isPublic ? uploaded.secure_url : null,
    };
  }

  async get(key: string): Promise<Buffer> {
    const url = cloudinary.utils.private_download_url(key, '', {
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + CloudinaryStorageProvider.SIGNED_URL_TTL_SECONDS,
    });

    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) {
      throw new Error(`Cloudinary download failed with HTTP ${response.status}`);
    }

    return Buffer.from(await response.arrayBuffer());
  }

  async delete(key: string): Promise<void> {
    await cloudinary.uploader
      .destroy(key, { resource_type: 'raw', type: 'authenticated', invalidate: true })
      .catch(() => undefined);
  }
}
