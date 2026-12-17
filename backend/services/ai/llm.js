// One small client for any OpenAI-compatible chat API, with a fallback chain.
//
// Providers are tried in LLM_ORDER; a provider is used only when its key is set.
// Free tiers and model names change often, so every model can be overridden in .env.
//
//   gemini      https://aistudio.google.com/apikey        GEMINI_API_KEY     (model: GEMINI_MODEL)
//   groq        https://console.groq.com/keys             GROQ_API_KEY       (model: GROQ_MODEL)
//   openrouter  https://openrouter.ai/keys                OPENROUTER_API_KEY (model: OPENROUTER_MODEL)
//   custom      any OpenAI-compatible endpoint (Mistral, GitHub Models, Ollama, Cerebras, ...)
//               LLM_CUSTOM_BASE_URL + LLM_CUSTOM_API_KEY + LLM_CUSTOM_MODEL

const PRESETS = {
  gemini: {
    label: "Google Gemini",
    baseURL: () => "https://generativelanguage.googleapis.com/v1beta/openai",
    key: () => process.env.GEMINI_API_KEY,
    model: () => process.env.GEMINI_MODEL || "gemini-flash-latest",
    jsonMode: true,
  },
  groq: {
    label: "Groq",
    baseURL: () => "https://api.groq.com/openai/v1",
    key: () => process.env.GROQ_API_KEY,
    model: () => process.env.GROQ_MODEL || "openai/gpt-oss-120b",
    jsonMode: true,
  },
  openrouter: {
    label: "OpenRouter",
    baseURL: () => "https://openrouter.ai/api/v1",
    key: () => process.env.OPENROUTER_API_KEY,
    // "openrouter/free" routes to whichever free model is currently available
    model: () => process.env.OPENROUTER_MODEL || "openrouter/free",
    jsonMode: false,
  },
  custom: {
    label: process.env.LLM_CUSTOM_NAME || "Custom",
    baseURL: () => process.env.LLM_CUSTOM_BASE_URL,
    key: () => process.env.LLM_CUSTOM_API_KEY || "none",
    model: () => process.env.LLM_CUSTOM_MODEL,
    jsonMode: false,
  },
};

const TIMEOUT_MS = () => Number(process.env.LLM_TIMEOUT_MS || 30000);
const cooldownUntil = new Map(); // provider id -> timestamp (after a 429)

export function activeProviders() {
  const order = (process.env.LLM_ORDER || "groq,openrouter,gemini,custom")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((id) => PRESETS[id]);
  return order
    .map((id) => ({ id, ...PRESETS[id] }))
    .filter((p) => p.key() && p.baseURL() && p.model())
    .map((p) => ({ id: p.id, label: p.label, model: p.model(), baseURL: p.baseURL().replace(/\/$/, ""), apiKey: p.key(), jsonMode: p.jsonMode }));
}

/** Pull the first {...} block out of a model reply (handles ```json fences and chatter). */
export function extractJson(text) {
  if (!text) return null;
  const cleaned = String(text).replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  const candidate = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      return JSON.parse(candidate.replace(/,\s*([}\]])/g, "$1")); // trailing commas
    } catch {
      return null;
    }
  }
}

async function callProvider(p, { system, user, maxTokens, useJsonMode }) {
  const body = {
    model: p.model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0.2,
    max_tokens: maxTokens,
  };
  if (useJsonMode) body.response_format = { type: "json_object" };
  if (/gpt-oss/i.test(p.model)) body.reasoning_effort = "low";

  const res = await fetch(`${p.baseURL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS()),
  });
  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`${p.label} HTTP ${res.status}`);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get("retry-after")) || null;
    err.body = text.slice(0, 300);
    throw err;
  }
  const payload = JSON.parse(text);
  const content = payload?.choices?.[0]?.message?.content;
  const data = extractJson(content);
  if (!data) throw new Error(`${p.label} returned no valid JSON`);
  return { data, model: payload.model || p.model };
}

/**
 * Ask the provider chain for a JSON object. Returns { data, provider, model, attempts }.
 * Throws (with .attempts) when every provider fails or none is configured.
 */
export async function chatJson({ system, user, maxTokens = 4096 }) {
  const providers = activeProviders();
  const attempts = [];
  for (const p of providers) {
    if ((cooldownUntil.get(p.id) || 0) > Date.now()) {
      attempts.push({ provider: p.id, error: "cooling down after rate limit" });
      continue;
    }
    try {
      let result;
      try {
        result = await callProvider(p, { system, user, maxTokens, useJsonMode: p.jsonMode });
      } catch (err) {
        // some models reject response_format: retry once without it
        if (p.jsonMode && err.status === 400) {
          result = await callProvider(p, { system, user, maxTokens, useJsonMode: false });
        } else throw err;
      }
      return { ...result, provider: p.id, providerLabel: p.label, attempts };
    } catch (err) {
      if (err.status === 429) cooldownUntil.set(p.id, Date.now() + (err.retryAfter || 60) * 1000);
      const reason = err.name === "TimeoutError" ? `${p.label} timed out` : err.message;
      console.warn(`[llm] ${p.id} (${p.model}) failed: ${reason}`);
      attempts.push({ provider: p.id, error: reason });
    }
  }
  const error = new Error(providers.length ? "All AI providers failed" : "No AI provider configured");
  error.attempts = attempts;
  throw error;
}
