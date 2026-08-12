import { GoogleGenAI, type FunctionDeclaration } from '@google/genai';
import { env } from '../../config/env.js';
import { TOOLS, TOOLS_BY_NAME, type ToolContext } from './toolRegistry.js';
import type { AiProvider, AiRunResult } from './AiProvider.js';

/**
 * The only file in the codebase that imports the Gemini SDK (§102).
 *
 * The model is given tool *declarations*, never data access. When it asks for a
 * call, the arguments go through that tool's zod schema before anything runs —
 * so an argument the model hallucinated is rejected here, not in a query (§64).
 *
 * ── Quota strategy ────────────────────────────────────────────────────────
 * The Gemini free tier caps requests **per day, per model** (currently 20).
 * A tool-calling search costs several requests, so one model alone allows only
 * a handful of searches a day, and retrying is useless — the window is 24h.
 *
 * The quota is charged per model, so the provider walks a chain of models: when
 * one is exhausted for the day it moves to the next immediately. Four usable
 * models turn 20 requests/day into 80. A per-minute limit is different — that
 * one *is* worth waiting out, so the two cases are handled separately.
 */
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';
  readonly model: string;

  private readonly client: GoogleGenAI;
  private readonly chain: string[];
  /** Models known to be out of daily quota, with the time the day rolls over. */
  private static readonly exhausted = new Map<string, number>();
  /** The model that actually served the most recent request. */
  private lastUsedModel: string;

  constructor(apiKey: string, models: string[] = parseModelChain(env.GEMINI_MODEL)) {
    this.client = new GoogleGenAI({ apiKey });
    this.chain = models.length > 0 ? models : ['gemini-3.6-flash'];
    this.model = this.chain[0]!;
    this.lastUsedModel = this.model;
  }

  private declarations(): FunctionDeclaration[] {
    return TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters as never,
    }));
  }

  /** Models not currently known to be out of daily quota, in preference order. */
  private availableModels(): string[] {
    const now = Date.now();
    const usable = this.chain.filter((model) => (GeminiProvider.exhausted.get(model) ?? 0) <= now);
    // If every model is marked exhausted, try them all anyway — the marks are a
    // cache, and a stale one must not permanently disable the feature.
    return usable.length > 0 ? usable : [...this.chain];
  }

  async runWithTools({ systemPrompt, userPrompt, context, maxToolRounds = 7 }: {
    systemPrompt: string;
    userPrompt: string;
    context: ToolContext;
    maxToolRounds?: number;
  }): Promise<AiRunResult> {
    const toolCalls: AiRunResult['toolCalls'] = [];
    const contents: Array<Record<string, unknown>> = [
      { role: 'user', parts: [{ text: userPrompt }] },
    ];

    for (let round = 0; round < maxToolRounds; round += 1) {
      const response = await this.generate(contents, systemPrompt);

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const functionCalls = parts.filter((part) => 'functionCall' in part && part.functionCall);

      if (functionCalls.length === 0) {
        return { text: response.text ?? '', toolCalls, model: this.lastUsedModel };
      }

      contents.push({ role: 'model', parts });

      // All calls in a round run concurrently: the model often asks for the
      // careers page and the provider lookup together, and doing them in series
      // would double the wall-clock time of the search.
      const settled = await Promise.all(
        functionCalls.map(async (part) => {
          const call = (part as { functionCall: { name?: string; args?: unknown } }).functionCall;
          const started = Date.now();
          const result = await this.executeTool(call.name ?? '', call.args, context);
          return { call, result, durationMs: Date.now() - started };
        }),
      );

      const responseParts = settled.map(({ call, result, durationMs }) => {
        toolCalls.push({
          name: call.name ?? 'unknown',
          argumentsSummary: JSON.stringify(call.args ?? {}).slice(0, 200),
          durationMs,
          ok: !(typeof result === 'object' && result !== null && 'error' in result),
        });
        return { functionResponse: { name: call.name, response: { result } } };
      });

      contents.push({ role: 'user', parts: responseParts });

      // One round before the budget runs out, tell the model to stop searching
      // and answer. Without this the loop ends mid-investigation and the user
      // gets "stopped after N rounds" instead of the findings already gathered.
      if (round === maxToolRounds - 2) {
        contents.push({
          role: 'user',
          parts: [
            {
              text:
                'Stop calling tools now and return your final JSON answer using only what you have ' +
                'already retrieved. If a source could not be read, list it under sourcesUnavailable ' +
                'with the reason. Do not invent vacancies.',
            },
          ],
        });
      }
    }

    // The model kept calling tools even after being told to conclude. Report
    // that honestly rather than inventing a result.
    return {
      text: JSON.stringify({
        jobs: [],
        sourcesChecked: [...context.sourcesConsulted],
        sourcesUnavailable: [],
        summary:
          'The search was stopped before the assistant produced a final answer. ' +
          'The sources listed were reached, but no vacancy list could be confirmed.',
      }),
      toolCalls,
      model: this.lastUsedModel,
    };
  }

  private async generate(contents: Array<Record<string, unknown>>, systemPrompt: string) {
    const models = this.availableModels();
    let lastError: { status: number | null; message: string; model: string } | null = null;

    for (const model of models) {
      // Two attempts per model: enough to ride out a per-minute limit or a
      // demand spike, without spending minutes before trying the next model.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const response = await this.client.models.generateContent({
            model,
            contents: contents as never,
            config: {
              systemInstruction: systemPrompt,
              tools: [{ functionDeclarations: this.declarations() }],
              temperature: 0.1, // discovery, not creativity
            },
          });
          this.lastUsedModel = model;
          GeminiProvider.exhausted.delete(model);
          return response;
        } catch (error) {
          const status = extractStatus(error);
          const message = extractMessage(error);
          lastError = { status, message, model };

          if (status === 429 && isDailyQuota(error)) {
            // Waiting cannot help — the window is a day. Remember it and move
            // to the next model right away.
            GeminiProvider.exhausted.set(model, nextQuotaResetMs());
            break;
          }

          const retryable = status === 429 || status === 503 || status === 500;
          if (!retryable || attempt === 1) break; // out of attempts for this model

          const delay = Math.min(extractRetryDelayMs(error) ?? 3_000, 20_000);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw new AiUpstreamError(
      lastError?.model ?? this.model,
      lastError?.status ?? null,
      lastError?.message ?? 'unknown error',
      models,
    );
  }

  private async executeTool(name: string, rawArgs: unknown, context: ToolContext): Promise<unknown> {
    const tool = TOOLS_BY_NAME.get(name);
    if (!tool) return { error: `Unknown tool "${name}"` };

    const parsed = tool.schema.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return {
        error: 'Invalid arguments',
        details: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      };
    }

    try {
      return await tool.execute(parsed.data, context);
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'tool execution failed' };
    }
  }
}

export function parseModelChain(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * A failure from the model provider, distinct from a bug in our code. The API
 * layer turns this into a 503 with a readable message instead of a 500 that
 * leaks an SDK stack trace (§62).
 */
export class AiUpstreamError extends Error {
  readonly status: number | null;

  constructor(model: string, status: number | null, message: string, triedModels: string[] = []) {
    super(
      status === 429
        ? `The daily free-tier quota is used up on every configured model (${triedModels.join(', ')}). ` +
          'It resets at midnight Pacific time. Add more models to GEMINI_MODEL, or enable billing on the Google Cloud project.'
        : status === 503 || status === 500
          ? 'The AI provider is temporarily unavailable. Try again shortly.'
          : status === 404
            ? `The configured model "${model}" is not available for this API key.`
            : `AI provider error: ${message}`,
    );
    this.name = 'AiUpstreamError';
    this.status = status;
  }
}

function extractStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;

  const direct = (error as { status?: unknown }).status;
  if (typeof direct === 'number') return direct;

  // The SDK stringifies the API's JSON body into `message`.
  const message = (error as { message?: unknown }).message;
  if (typeof message === 'string') {
    const parsed = /"code"\s*:\s*(\d{3})/.exec(message);
    if (parsed) return Number(parsed[1]);
  }
  return null;
}

function extractMessage(error: unknown): string {
  const message = (error as { message?: unknown })?.message;
  if (typeof message !== 'string') return 'unknown error';
  const parsed = /"message"\s*:\s*"([^"]+)"/.exec(message);
  return (parsed?.[1] ?? message).slice(0, 300);
}

/** Distinguishes the daily cap from a per-minute burst limit. */
function isDailyQuota(error: unknown): boolean {
  const message = (error as { message?: unknown })?.message;
  return typeof message === 'string' && /PerDay|RequestsPerDay/i.test(message);
}

/** Google's free-tier day rolls over at midnight Pacific. */
function nextQuotaResetMs(): number {
  const now = new Date();
  const pacific = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
  const offsetMs = now.getTime() - pacific.getTime();
  const midnightPacific = new Date(pacific);
  midnightPacific.setHours(24, 0, 0, 0);
  return midnightPacific.getTime() + offsetMs;
}

/**
 * Reads the wait the API asks for, from either the `retryDelay` field of the
 * error details or the "Please retry in 27.9s" sentence in the message.
 */
function extractRetryDelayMs(error: unknown): number | null {
  const message = (error as { message?: unknown })?.message;
  if (typeof message !== 'string') return null;

  const structured = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(message);
  if (structured) return Math.ceil(Number(structured[1]) * 1000) + 500;

  const prose = /retry in (\d+(?:\.\d+)?)s/i.exec(message);
  if (prose) return Math.ceil(Number(prose[1]) * 1000) + 500;

  return null;
}
