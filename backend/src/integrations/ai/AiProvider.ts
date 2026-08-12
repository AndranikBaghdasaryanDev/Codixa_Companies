import type { ToolContext } from './toolRegistry.js';

export interface AiRunResult {
  text: string;
  toolCalls: Array<{ name: string; argumentsSummary: string; durationMs: number; ok: boolean }>;
  model: string;
}

/**
 * §102 — the AI provider layer. Gemini is one implementation; another model can
 * be added without a service knowing.
 */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  runWithTools(input: {
    systemPrompt: string;
    userPrompt: string;
    context: ToolContext;
    maxToolRounds?: number;
  }): Promise<AiRunResult>;
}
