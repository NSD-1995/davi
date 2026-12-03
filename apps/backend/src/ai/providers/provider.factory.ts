import { AiProvider, GenerationOptions, ProviderError, ProviderName, requestJson } from './provider';
import { OllamaProvider } from './ollama.provider';

class OpenAiProvider implements AiProvider {
  readonly name = 'openai' as const;
  constructor(private readonly baseUrl: string, private readonly key: string) {}
  async generate(o: GenerationOptions) {
    if (!this.key) throw new ProviderError('Set AI_API_KEY on the backend to enable OpenAI.');
    const data = await requestJson(`${this.baseUrl}/chat/completions`, { method: 'POST', signal: o.signal,
      headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: o.model, max_completion_tokens: o.maxOutputTokens,
        ...(!o.model.startsWith('gpt-5') ? { temperature: o.temperature } : {}),
        ...(o.jsonSchema ? { response_format: { type: 'json_object' } } : {}),
        messages: [{ role: 'system', content: o.system }, { role: 'user', content: o.user }] }),
    }, o.timeoutMs);
    if (data.choices?.[0]?.finish_reason === 'length') throw new ProviderError('AI output exceeded its token limit.');
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== 'string') throw new ProviderError('OpenAI returned empty content.', true);
    return { text, model: data.model || o.model, inputTokens: data.usage?.prompt_tokens ?? null, outputTokens: data.usage?.completion_tokens ?? null };
  }
  async health(timeoutMs: number) { if (!this.key) return false; try { await requestJson(`${this.baseUrl}/models`, { headers: { Authorization: `Bearer ${this.key}` } }, timeoutMs); return true; } catch { return false; } }
}
// Explicit extension points: never substitute fake output or silently call a paid provider.
class UnconfiguredProvider implements AiProvider {
  constructor(readonly name: ProviderName) {}
  async generate(_o: GenerationOptions): Promise<never> { throw new ProviderError(`${this.name} adapter is not enabled. Configure Ollama or implement this provider contract.`); }
  async health() { return false; }
}
export function createProvider(env: NodeJS.ProcessEnv = process.env): AiProvider {
  const name = env.AI_PROVIDER || 'ollama';
  const base = (env.AI_BASE_URL || (name === 'ollama' ? 'http://localhost:11434' : 'https://api.openai.com/v1')).replace(/\/$/, '');
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('AI_BASE_URL must be HTTP or HTTPS.');
  switch (name) {
    case 'ollama': return new OllamaProvider(base);
    case 'openai': return new OpenAiProvider(base, env.AI_API_KEY || env.OPENAI_API_KEY || '');
    case 'gemini': case 'anthropic': return new UnconfiguredProvider(name);
    default: throw new Error(`Unsupported AI_PROVIDER: ${name}`);
  }
}
