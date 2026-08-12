/**
 * §53 — storage is abstracted so Cloudinary, S3, R2 or Vercel Blob can be added
 * without touching a single service. Nothing outside this folder imports a
 * storage SDK.
 */

export type Visibility = 'private' | 'public';

export interface StoredFile {
  key: string;
  provider: string;
  size: number;
  mimeType: string;
  originalName: string;
  /**
   * A directly usable URL — set only for `public` uploads such as company
   * logos. Private files (CVs) deliberately have no shareable URL; they are
   * served through an authorised endpoint instead.
   */
  url: string | null;
}

export interface PutInput {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  folder: string;
  /** Defaults to `private`, so forgetting the flag cannot expose a file. */
  visibility?: Visibility;
}

export interface StorageProvider {
  readonly name: string;
  put(input: PutInput): Promise<StoredFile>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}
