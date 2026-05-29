/**
 * Detects the LLM provider from a response object and extracts token usage.
 * Uses duck-typing on the response shape — no SDK imports required.
 */

function detectProvider(response) {
  if (!response || typeof response !== 'object') return null;

  // Anthropic: usage.input_tokens is the distinguishing field
  if (response.usage?.input_tokens !== undefined) return 'anthropic';

  // Gemini: usageMetadata with promptTokenCount
  if (response.usageMetadata?.promptTokenCount !== undefined) return 'gemini';

  // OpenAI / Mistral share the same usage shape — distinguish by model name.
  if (response.usage?.prompt_tokens !== undefined) {
    const model = response.model ?? '';
    if (model.startsWith('mistral-') || model.startsWith('open-mistral') || model.startsWith('open-mixtral')) {
      return 'mistral';
    }
    return 'openai';
  }

  return null;
}

function extractModel(response) {
  return response?.model ?? null;
}

function extractTokens(response, provider) {
  const empty = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
  if (!response) return empty;

  if (provider === 'anthropic') {
    const u = response.usage ?? {};
    return {
      prompt_tokens:     u.input_tokens  ?? 0,
      completion_tokens: u.output_tokens ?? 0,
      total_tokens:      (u.input_tokens ?? 0) + (u.output_tokens ?? 0),
    };
  }

  if (provider === 'gemini') {
    const m = response.usageMetadata ?? {};
    return {
      prompt_tokens:     m.promptTokenCount     ?? 0,
      completion_tokens: m.candidatesTokenCount ?? 0,
      total_tokens:      m.totalTokenCount      ?? 0,
    };
  }

  // openai, mistral, unknown
  const u = response.usage ?? {};
  return {
    prompt_tokens:     u.prompt_tokens     ?? 0,
    completion_tokens: u.completion_tokens ?? 0,
    total_tokens:      u.total_tokens      ?? 0,
  };
}

export function normalize(response) {
  const provider   = detectProvider(response);
  const model      = extractModel(response);
  const token_usage = extractTokens(response, provider);
  return { provider, model, token_usage };
}
