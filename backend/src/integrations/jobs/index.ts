import type { JobProvider } from './JobProvider.js';
import { StaffAmProvider } from './StaffAmProvider.js';

const registry = new Map<string, JobProvider>();

function ensureRegistered(): void {
  if (registry.size > 0) return;
  const providers: JobProvider[] = [new StaffAmProvider()];
  for (const provider of providers) registry.set(provider.name, provider);
}

export function getJobProvider(name: string): JobProvider | null {
  ensureRegistered();
  return registry.get(name) ?? null;
}

export function listJobProviders(): JobProvider[] {
  ensureRegistered();
  return [...registry.values()];
}

export * from './JobProvider.js';
