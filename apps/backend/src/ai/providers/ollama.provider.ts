import { AiProvider, GenerationOptions, ProviderError, requestJson } from './provider';

export class OllamaProvider implements AiProvider {
  readonly name = 'ollama' as const;
  constructor(private readonly baseUrl: string) {}
  async generate(o: GenerationOptions) {
    const data = await requestJson(`${this.baseUrl}/api/chat`, {
      method: 'POST', signal: o.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: o.model, stream: false, think: false,
        messages: [{ role: 'system', content: o.system }, { role: 'user', content: o.user }],
        ...(o.jsonSchema ? { format: o.jsonSchema } : {}),
        options: { temperature: o.temperature, num_predict: o.maxOutputTokens } }),
    }, o.timeoutMs);
    if (data.done_reason === 'length') throw new ProviderError('AI output exceeded its token limit. Reduce the requested scope.');
    if (typeof data.message?.content !== 'string' || !data.message.content.trim()) throw new ProviderError('Ollama returned empty content.', true);
    return { text: data.message.content, model: data.model || o.model, inputTokens: data.prompt_eval_count ?? null, outputTokens: data.eval_count ?? null };
  }
  async health(timeoutMs: number) { try { const data = await requestJson(`${this.baseUrl}/api/tags`, {}, timeoutMs); return Array.isArray(data.models); } catch { return false; } }
  async models(timeoutMs:number){const data=await requestJson(`${this.baseUrl}/api/tags`,{},timeoutMs);return Array.isArray(data.models)?data.models.map((m:{name:string})=>m.name).filter((name:unknown)=>typeof name==='string'):[];}
}
