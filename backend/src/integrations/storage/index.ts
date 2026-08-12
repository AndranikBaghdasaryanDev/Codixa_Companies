import { env } from '../../config/env.js';
import { LocalStorageProvider } from './LocalStorageProvider.js';
import { CloudinaryStorageProvider } from './CloudinaryStorageProvider.js';
import type { StorageProvider } from './StorageProvider.js';

let provider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (provider) return provider;

  switch (env.STORAGE_PROVIDER) {
    case 'cloudinary': {
      // Missing credentials must fail loudly. Silently falling back to local
      // disk would look like it worked and then lose every file on the next
      // deployment (Rule 4).
      const cloudName = env.STORAGE_BUCKET;
      const apiKey = env.STORAGE_ACCESS_KEY;
      const apiSecret = env.STORAGE_SECRET_KEY;

      if (!cloudName || !apiKey || !apiSecret) {
        throw new Error(
          'STORAGE_PROVIDER=cloudinary requires STORAGE_BUCKET (cloud name), ' +
            'STORAGE_ACCESS_KEY (API key) and STORAGE_SECRET_KEY (API secret).',
        );
      }

      provider = new CloudinaryStorageProvider(cloudName, apiKey, apiSecret);
      break;
    }

    case 'local':
      provider = new LocalStorageProvider();
      break;

    default:
      // S3 and R2 adapters plug in here the same way.
      console.warn(
        `[storage] STORAGE_PROVIDER="${env.STORAGE_PROVIDER}" has no adapter yet — using local disk.`,
      );
      provider = new LocalStorageProvider();
  }

  console.log(`  Storage provider: ${provider.name}`);
  return provider;
}

/**
 * Resolves the provider a file was actually stored with.
 *
 * Every Cv row records its `storageProvider`, so files uploaded before a
 * provider switch stay readable instead of 404-ing against the new backend.
 */
export function getStorageProviderByName(name: string): StorageProvider {
  const active = getStorageProvider();
  if (name === active.name) return active;
  if (name === 'local') return new LocalStorageProvider();

  throw new Error(
    `This file was stored with the "${name}" provider, which is not configured on this server.`,
  );
}

export type { StorageProvider, StoredFile } from './StorageProvider.js';
