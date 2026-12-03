import { DIAGNOSIS_JSON_SCHEMA, PARSE_JSON_SCHEMA, extractJsonFromText } from './schemas.ts';

export type ProviderId = 'gemini' | 'openai' | 'deepseek' | 'custom' | 'none';

export interface ProviderStatus {
  configured: boolean;
  provider: ProviderId;
  model: string;
}

export interface JsonCompletionOptions {
  systemPrompt: string;
  userPrompt: string;
  schemaKind: 'parse' | 'diagnosis';
}

export interface AiCompletionClient {
  getStatus(): ProviderStatus;
  completeJson(options: JsonCompletionOptions): Promise<{
    data: unknown;
    provider: ProviderId;
    model: string;
  }>;
}

interface ResolvedConfig {
  provider: ProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function resolveProviderConfig(env: NodeJS.ProcessEnv = process.env): ResolvedConfig {
  const explicit = (env.AI_PROVIDER ?? 'auto').toLowerCase();

  const tryGemini = (): ResolvedConfig | null =>
    env.GEMINI_API_KEY?.trim()
      ? {
          provider: 'gemini',
          apiKey: env.GEMINI_API_KEY.trim(),
          model: env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
        }
      : null;

  const tryOpenAI = (): ResolvedConfig | null =>
    env.OPENAI_API_KEY?.trim()
      ? {
          provider: 'openai',
          apiKey: env.OPENAI_API_KEY.trim(),
          model: env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
          baseUrl: 'https://api.openai.com/v1',
        }
      : null;

  const tryDeepSeek = (): ResolvedConfig | null =>
    env.DEEPSEEK_API_KEY?.trim()
      ? {
          provider: 'deepseek',
          apiKey: env.DEEPSEEK_API_KEY.trim(),
          model: env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat',
          baseUrl: 'https://api.deepseek.com',
        }
      : null;

  const tryCustom = (): ResolvedConfig | null =>
    env.AI_API_KEY?.trim() && env.AI_BASE_URL?.trim()
      ? {
          provider: 'custom',
          apiKey: env.AI_API_KEY.trim(),
          model: env.AI_MODEL?.trim() || 'gpt-4o-mini',
          baseUrl: env.AI_BASE_URL.trim().replace(/\/+$/, ''),
        }
      : null;

  if (explicit === 'gemini') return tryGemini() ?? { provider: 'none', apiKey: '', model: '' };
  if (explicit === 'openai') return tryOpenAI() ?? { provider: 'none', apiKey: '', model: '' };
  if (explicit === 'deepseek') return tryDeepSeek() ?? { provider: 'none', apiKey: '', model: '' };
  if (explicit === 'custom') return tryCustom() ?? { provider: 'none', apiKey: '', model: '' };

  return (
    tryGemini() ??
    tryOpenAI() ??
    tryDeepSeek() ??
    tryCustom() ?? { provider: 'none', apiKey: '', model: '' }
  );
}

function toGeminiSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) {
    return schema.map(toGeminiSchema);
  }
  if (schema && typeof schema === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(schema as Record<string, unknown>)) {
      if (key === 'additionalProperties') continue;
      if (key === 'type' && Array.isArray(val)) {
        const nonNull = val.find((t) => t !== 'null') ?? 'string';
        out.type = String(nonNull).toUpperCase();
        if (val.includes('null')) out.nullable = true;
        continue;
      }
      if (key === 'type' && typeof val === 'string') {
        out.type = val.toUpperCase();
        continue;
      }
      out[key] = toGeminiSchema(val);
    }
    return out;
  }
  return schema;
}

export class EnvAiCompletionClient implements AiCompletionClient {
  private env: NodeJS.ProcessEnv;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    this.env = env;
  }

  getStatus(): ProviderStatus {
    const cfg = resolveProviderConfig(this.env);
    return {
      configured: cfg.provider !== 'none' && cfg.apiKey.length > 0,
      provider: cfg.provider,
      model: cfg.model || 'ninguno',
    };
  }

  async completeJson(options: JsonCompletionOptions): Promise<{
    data: unknown;
    provider: ProviderId;
    model: string;
  }> {
    const cfg = resolveProviderConfig(this.env);
    if (cfg.provider === 'none' || !cfg.apiKey) {
      throw new AiConfigError(
        'No se encontró ninguna API key de IA configurada en el servidor (.env). Configura GEMINI_API_KEY, OPENAI_API_KEY o DEEPSEEK_API_KEY.',
      );
    }

    const jsonSchema = options.schemaKind === 'parse' ? PARSE_JSON_SCHEMA : DIAGNOSIS_JSON_SCHEMA;

    if (cfg.provider === 'gemini') {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: options.userPrompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: toGeminiSchema(jsonSchema),
          },
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new AiUpstreamError(`Error del proveedor Gemini (${response.status}): ${errBody.slice(0, 220)}`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new AiUpstreamError('Gemini no devolvió contenido textual en la respuesta.');
      }

      return {
        data: extractJsonFromText(text),
        provider: cfg.provider,
        model: cfg.model,
      };
    }

    // OpenAI / DeepSeek / Custom OpenAI-compatible
    const baseUrl = cfg.baseUrl ?? 'https://api.openai.com/v1';
    const responseFormat =
      cfg.provider === 'openai'
        ? {
            type: 'json_schema',
            json_schema: {
              name: options.schemaKind === 'parse' ? 'parsed_time_series' : 'time_series_diagnosis',
              strict: true,
              schema: jsonSchema,
            },
          }
        : { type: 'json_object' };

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      signal: AbortSignal.timeout(35000),
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.1,
        response_format: responseFormat,
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new AiUpstreamError(
        `Error del proveedor ${cfg.provider} (${response.status}): ${errBody.slice(0, 220)}`,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      throw new AiUpstreamError(`El proveedor ${cfg.provider} devolvió una respuesta vacía.`);
    }

    return {
      data: extractJsonFromText(content),
      provider: cfg.provider,
      model: cfg.model,
    };
  }
}

export class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiConfigError';
  }
}

export class AiUpstreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiUpstreamError';
  }
}
