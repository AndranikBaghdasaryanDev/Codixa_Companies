import { env, isAiConfigured } from '../../config/env.js';
import { GeminiProvider } from './GeminiProvider.js';
import type { AiProvider } from './AiProvider.js';

let provider: AiProvider | null = null;

/**
 * Returns null when AI is not configured. Callers turn that into a 503
 * `AI_NOT_CONFIGURED` rather than simulating a search (Rule 4).
 */
export function getAiProvider(): AiProvider | null {
  if (!isAiConfigured) return null;
  provider ??= new GeminiProvider(env.GEMINI_API_KEY!);
  return provider;
}

export type { AiProvider, AiRunResult } from './AiProvider.js';
