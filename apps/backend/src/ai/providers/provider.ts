export const AI_PROVIDER_TOKEN=Symbol('DAVI_AI_PROVIDER');
export type ProviderName = 'ollama' | 'openai' | 'gemini' | 'anthropic';
export interface GenerationOptions {
  model: string; system: string; user: string; temperature: number;
  maxOutputTokens: number; timeoutMs: number; jsonSchema?: Record<string, unknown>; signal?: AbortSignal;
}
export interface ProviderResult { text: string; model: string; inputTokens: number | null; outputTokens: number | null; }
export interface AiProvider {
  readonly name: ProviderName;
  generate(options: GenerationOptions): Promise<ProviderResult>;
  health(timeoutMs: number): Promise<boolean>;
  models?(timeoutMs:number):Promise<string[]>;
}
export class ProviderError extends Error {
  constructor(message: string, readonly retryable = false) { super(message); }
}
export async function requestJson(url: string, init: RequestInit, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (init.signal?.aborted) controller.abort();
  init.signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new ProviderError(`AI provider returned HTTP ${response.status}.`, response.status === 429 || response.status >= 500);
    return await response.json();
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError(controller.signal.aborted ? 'AI request cancelled or timed out.' : 'AI provider is unavailable or returned an invalid response.', !init.signal?.aborted);
  } finally { clearTimeout(timer); init.signal?.removeEventListener('abort', cancel); }
}
