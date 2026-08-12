import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import type { PutInput, StorageProvider, StoredFile } from './StorageProvider.js';

export const UPLOADS_ROOT = resolve(process.cwd(), 'uploads');
/** Everything under this prefix is served statically at `/static`. */
export const PUBLIC_PREFIX = 'public';

/**
 * Development-time provider. Files land under `backend/uploads/`, which is
 * gitignored. Production should point `STORAGE_PROVIDER` at object storage —
 * a container's disk does not survive a redeploy.
 */
export class LocalStorageProvider implements StorageProvider {
  readonly name = 'local';

  async put({ buffer, originalName, mimeType, folder, visibility = 'private' }: PutInput): Promise<StoredFile> {
    // The key is generated, never derived from the upload's filename — a
    // user-supplied name is a path-traversal vector.
    const filename = `${randomUUID()}${extname(originalName).slice(0, 10)}`;
    const key = visibility === 'public'
      ? `${PUBLIC_PREFIX}/${folder}/${filename}`
      : `${folder}/${filename}`;

    const target = this.resolveKey(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, buffer);

    const base = (process.env.PUBLIC_BASE_URL ?? `http://localhost:${process.env.PORT ?? 4000}`).replace(/\/+$/, '');

    return {
      key,
      provider: this.name,
      size: buffer.length,
      mimeType,
      originalName,
      url: visibility === 'public' ? `${base}/static/${key.slice(PUBLIC_PREFIX.length + 1)}` : null,
    };
  }

  async get(key: string): Promise<Buffer> {
    return readFile(this.resolveKey(key));
  }

  async delete(key: string): Promise<void> {
    await unlink(this.resolveKey(key)).catch(() => undefined);
  }

  /** Refuses any key that escapes the uploads root, whatever it contains. */
  private resolveKey(key: string): string {
    const target = normalize(join(UPLOADS_ROOT, key));
    if (target !== UPLOADS_ROOT && !target.startsWith(UPLOADS_ROOT + sep)) {
      throw new Error('Invalid storage key');
    }
    return target;
  }
}
