/**
 * AI Provider service — multi-provider integration (OpenRouter, Groq, Together AI, OpenAI,
 * Gemini, Anthropic, Perplexity, and a custom "Other" provider).
 *
 * Security model:
 * - The user's API key is stored server-side only (never in frontend code).
 * - All provider API calls are proxied through this backend.
 * - The key is never returned in API responses.
 * - Provider base URLs are fixed for known providers; "Other" uses a user-supplied base URL.
 */

import fs from "fs";
import os from "node:os";
import path from "path";
import { fileURLToPath } from "node:url";
import env from "../config/env.js";

/**
 * Writable data directory. Prefers server/data (local/Docker persistent);
 * falls back to the OS temp dir on read-only filesystems (e.g. Vercel
 * serverless), where persisted config is best-effort only.
 */
function resolveDataDir() {
  const preferred = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data");
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const tmp = path.join(os.tmpdir(), "socialdevcrm-data");
    try {
      fs.mkdirSync(tmp, { recursive: true });
    } catch {
      // Neither location is writable: readConfig/writeConfig degrade gracefully.
    }
    return tmp;
  }
}

const DATA_DIR = resolveDataDir();
const STORE_FILE = path.join(DATA_DIR, "ai-provider.json");
const TIMEOUT_MS = 60_000;
const MAX_GENERATION_TOKENS = 4096;

// API keys are never persisted to the JSON data store. Environment configuration
// survives restarts; a key entered through the UI is kept in memory only.
let runtimeApiKey = env.aiProvider.apiKey || "";

/**
 * Provider registry — base URLs and headers for each supported provider.
 * Known providers use fixed base URLs; no user-supplied URLs allowed for them.
 */
const PROVIDERS = {
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": "https://thesocialdev.crm",
      "X-Title": "The Social Dev CRM",
    },
  },
  groq: {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultHeaders: {},
  },
  together: {
    id: "together",
    label: "Together AI",
    baseUrl: "https://api.together.xyz/v1",
    defaultHeaders: {},
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultHeaders: {},
  },
  gemini: {
    id: "gemini",
    label: "Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultHeaders: {},
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultHeaders: {},
  },
  perplexity: {
    id: "perplexity",
    label: "Perplexity",
    baseUrl: "https://api.perplexity.ai",
    defaultHeaders: {},
  },
};

export function getProviderOptions() {
  return Object.values(PROVIDERS).map((p) => ({ value: p.id, label: p.label }));
}

function getProvider(providerId, config) {
  if (providerId === "other") {
    if (!config || !config.customBaseUrl) {
      throw Object.assign(new Error("Custom provider requires a base URL."), { statusCode: 400 });
    }
    return {
      id: "other",
      label: "Other",
      baseUrl: config.customBaseUrl,
      defaultHeaders: {},
    };
  }
  const provider = PROVIDERS[providerId];
  if (!provider) {
    throw Object.assign(new Error(`Unknown provider: ${providerId}`), { statusCode: 400 });
  }
  return provider;
}

/** Default configuration shape. */
const DEFAULT_CONFIG = {
  provider: "openrouter",
  apiKey: "",
  customBaseUrl: "",
  models: {},
  selectedModels: {
    email: "",
    whatsapp: "",
  },
  connectionStatus: "disconnected",
  lastTestedAt: null,
  availableModels: [],
};

/**
 * Read the persisted AI provider config from disk.
 * Never returns the raw apiKey to callers that shouldn't see it.
 */
function readConfig() {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return { ...DEFAULT_CONFIG, apiKey: runtimeApiKey };
    }
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_CONFIG, ...parsed, apiKey: runtimeApiKey };
  } catch {
    return { ...DEFAULT_CONFIG, apiKey: runtimeApiKey };
  }
}

/** Persist the AI provider config to disk. */
function writeConfig(config) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const { apiKey: _apiKey, ...safeConfig } = config;
    fs.writeFileSync(STORE_FILE, JSON.stringify(safeConfig, null, 2));
  } catch (error) {
    throw Object.assign(new Error(`Failed to save config: ${error.message}`), { statusCode: 500 });
  }
}

/**
 * Fetch models from a provider using the stored API key.
 * Returns an array of normalized model objects.
 */
async function fetchProviderModels(provider, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${provider.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...provider.defaultHeaders,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw Object.assign(
        new Error(`${provider.label} returned ${response.status}: ${errorBody || response.statusText}`),
        { statusCode: response.status }
      );
    }

    const data = await response.json();
    const rawModels = data.data || [];

    return rawModels.map((m) => {
      // Different providers use different field names; normalize them.
      const pricing = m.pricing || {};
      const arch = m.architecture || {};
      const inputModalities =
        m.input_modalities || arch.input_modalities || arch.inputModalities || ["text"];
      const outputModalities =
        m.output_modalities || arch.output_modalities || arch.outputModalities || ["text"];
      return {
        id: m.id,
        name: m.name || m.id,
        description: m.description || "",
        pricing: {
          prompt: Number(pricing.prompt) || 0,
          completion: Number(pricing.completion) || 0,
        },
        contextLength: m.context_length || m.contextLength || 0,
        inputModalities,
        outputModalities,
        supportedParameters: m.supported_parameters || m.supportedParameters || [],
        architecture: arch,
        provider: provider.id,
      };
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw Object.assign(new Error("Request timed out."), { statusCode: 504 });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Validate a provider API key by calling the /models endpoint.
 * Returns { valid: boolean, models: array, error?: string }.
 */
async function validateProviderKey(providerId, apiKey, customBaseUrl) {
  if (!apiKey || !apiKey.trim()) {
    return { valid: false, models: [], error: "API key is required." };
  }

  const config = readConfig();
  if (customBaseUrl) config.customBaseUrl = customBaseUrl;
  const provider = getProvider(providerId, config);

  try {
    const models = await fetchProviderModels(provider, apiKey.trim());
    return { valid: true, models };
  } catch (error) {
    return {
      valid: false,
      models: [],
      error: error.message || "Validation failed.",
    };
  }
}

/**
 * Categorize models by pricing using actual pricing metadata.
 * A model is "free" only when both prompt and completion pricing are 0.
 */
function categorizeModels(models) {
  const free = [];
  const paid = [];

  for (const model of models) {
    const isFree =
      model.pricing.prompt === 0 && model.pricing.completion === 0;
    const entry = { ...model, isFree };
    if (isFree) free.push(entry);
    else paid.push(entry);
  }

  return { free, paid };
}

/**
 * Filter models that support text generation (input or output includes "text").
 */
function filterTextModels(models) {
  return models.filter(
    (m) =>
      m.inputModalities.includes("text") || m.outputModalities.includes("text")
  );
}

/** Tool-only models cannot return the plain text required by this feature. */
function isToolOnlyModel(model) {
  const parameters = model?.supportedParameters || [];
  return (
    parameters.includes("tools") &&
    parameters.includes("tool_choice") &&
    !parameters.includes("max_tokens") &&
    !parameters.includes("max_completion_tokens")
  );
}

/**
 * Keep only models that can actually write email / WhatsApp text:
 * - must output text (text in outputModalities)
 * - must not be tool-only (those can't return plain prose)
 * - must have a usable context window (>= 512 tokens)
 * This removes image/audio/video/embedding and reasoning-only models.
 */
function filterWritingModels(models) {
  return models.filter((m) => {
    const outputs = m.outputModalities || [];
    const inputs = m.inputModalities || [];
    const outputsText = outputs.includes("text");
    const acceptsText = inputs.includes("text");
    const usableContext = (m.contextLength || 0) >= 512;
    return outputsText && acceptsText && usableContext && !isToolOnlyModel(m);
  });
}

/* --------------------------------- Service API -------------------------------- */

export function getProviderConfig() {
  const config = readConfig();
  // Never return the raw API key.
  return {
    provider: config.provider,
    providerLabel: config.provider ? getProvider(config.provider, config).label : "",
    customBaseUrl: config.customBaseUrl || "",
    hasKey: Boolean(config.apiKey),
    models: config.selectedModels,
    connectionStatus: config.connectionStatus,
    lastTestedAt: config.lastTestedAt,
    availableModels: config.availableModels,
  };
}

export async function saveProviderConfig(updates) {
  const config = readConfig();
  if (updates.apiKey) runtimeApiKey = updates.apiKey.trim();
  const { apiKey: _apiKey, ...safeUpdates } = updates;
  const next = {
    ...config,
    ...safeUpdates,
    apiKey: runtimeApiKey,
    updatedAt: new Date().toISOString(),
  };
  writeConfig(next);
  return {
    provider: next.provider,
    providerLabel: next.provider ? getProvider(next.provider, next).label : "",
    customBaseUrl: next.customBaseUrl || "",
    hasKey: Boolean(next.apiKey),
    models: next.selectedModels,
    connectionStatus: next.connectionStatus,
    lastTestedAt: next.lastTestedAt,
  };
}

/** Clear the stored API key and reset connection state (models kept for reference). */
export async function clearProviderKey() {
  runtimeApiKey = "";
  const config = readConfig();
  const next = {
    ...config,
    apiKey: "",
    connectionStatus: "disconnected",
    lastTestedAt: null,
    updatedAt: new Date().toISOString(),
  };
  writeConfig(next);
  return {
    provider: next.provider,
    providerLabel: next.provider ? getProvider(next.provider, next).label : "",
    customBaseUrl: next.customBaseUrl || "",
    hasKey: false,
    models: next.selectedModels,
    connectionStatus: "disconnected",
    lastTestedAt: null,
  };
}

export async function testConnection(providerId, apiKey, customBaseUrl) {
  try {
    const result = await validateProviderKey(providerId, apiKey, customBaseUrl);

    if (result.valid) {
      runtimeApiKey = apiKey.trim();
      const writingModels = filterWritingModels(result.models);
      const { free, paid } = categorizeModels(writingModels);
      const textModels = filterTextModels(writingModels);
      const allModels = [...free, ...paid];

      // Persist the validated key, models, and connection status (non-fatal if save fails).
      try {
        const config = readConfig();
        const next = {
          ...config,
          provider: providerId,
          apiKey: runtimeApiKey,
          customBaseUrl: providerId === "other" ? customBaseUrl : config.customBaseUrl,
          availableModels: allModels,
          freeModels: free,
          paidModels: paid,
          textModels,
          connectionStatus: "connected",
          lastTestedAt: new Date().toISOString(),
        };
        writeConfig(next);
      } catch (saveError) {
        // Config save failed — models are still valid, just not persisted yet.
      }

      return {
        valid: true,
        models: allModels,
        freeCount: free.length,
        paidCount: paid.length,
        connectionStatus: "connected",
      };
    }

    return {
      valid: false,
      models: [],
      error: result.error,
      connectionStatus: "disconnected",
    };
  } catch (error) {
    // Never throw from testConnection — always return a failure result
    return {
      valid: false,
      models: [],
      error: error.message || "Connection test failed.",
      connectionStatus: "disconnected",
    };
  }
}

export async function fetchModels() {
  const config = readConfig();
  if (!config.apiKey) {
    throw Object.assign(new Error("No API key configured."), { statusCode: 400 });
  }

  const provider = getProvider(config.provider, config);
  const result = await fetchProviderModels(provider, config.apiKey);
  if (!result || result.length === 0) {
    throw Object.assign(new Error("No models returned from provider."), { statusCode: 401 });
  }

  const writingModels = filterWritingModels(result);
  const { free, paid } = categorizeModels(writingModels);
  const textModels = filterTextModels(writingModels);
  const allModels = [...free, ...paid];

  // Update persisted catalogue without changing the key or connection status.
  const next = {
    ...config,
    availableModels: allModels,
    freeModels: free,
    paidModels: paid,
    textModels,
    lastRefreshedAt: new Date().toISOString(),
  };
  writeConfig(next);

  return {
    models: allModels,
    freeCount: free.length,
    paidCount: paid.length,
  };
}

export async function selectModel(purpose, modelId) {
  const validPurposes = ["email", "whatsapp"];
  if (!validPurposes.includes(purpose)) {
    throw Object.assign(new Error("Invalid purpose."), { statusCode: 400 });
  }

  const config = readConfig();
  const providerIsOther = config.provider === "other";
  const selectedModel = config.availableModels.find((m) => m.id === modelId);
  const modelExists = providerIsOther || Boolean(selectedModel);
  if (!modelExists) {
    throw Object.assign(new Error("Model not available."), { statusCode: 404 });
  }
  if (selectedModel && isToolOnlyModel(selectedModel)) {
    throw Object.assign(
      new Error("This model only supports tool calls. Select a text-generation model for email writing."),
      { statusCode: 400 }
    );
  }

  const next = {
    ...config,
    selectedModels: {
      ...config.selectedModels,
      [purpose]: modelId,
    },
  };
  writeConfig(next);

  return {
    purpose,
    modelId,
    selectedModels: next.selectedModels,
  };
}

export async function generateContent({ purpose, prompt, modelId, tone, language }) {
  try {
    const config = readConfig();
    if (!config.apiKey) {
      throw Object.assign(new Error("No AI provider configured. Please set up a provider in Settings."), { statusCode: 400 });
    }

    const provider = getProvider(config.provider, config);
    const selectedModelId = modelId || config.selectedModels[purpose];
    if (!selectedModelId) {
      throw Object.assign(new Error(`No model selected for ${purpose}. Please select a model in Settings.`), { statusCode: 400 });
    }

    const model = config.availableModels.find((m) => m.id === selectedModelId);
    if (!model && provider.id !== "other") {
      throw Object.assign(new Error("Selected model not found. Please refresh models."), { statusCode: 404 });
    }
    if (isToolOnlyModel(model)) {
      throw Object.assign(
        new Error("The selected model only supports tool calls. Select a text-generation model for email writing."),
        { statusCode: 400 }
      );
    }

    const system = `You are a helpful writing assistant. Write a ${tone} ${purpose} message in ${language} based on the user's note. Return ONLY the message body — no greeting preamble like "Here is the message" and no markdown code fences. Include a subject line on the first line prefixed with "Subject:" when purpose is email.`;
    const userContent = `${system}\n\nUser note: ${prompt}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      let response;
      let content;
      let data;

      if (provider.id === "gemini") {
        const geminiUrl = `${provider.baseUrl}/models/${selectedModelId}:generateContent?key=${config.apiKey}`;
        response = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: userContent }] }],
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: MAX_GENERATION_TOKENS,
            },
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorBody = await response.text().catch(() => "");
          throw Object.assign(
            new Error(`Generation failed (${response.status}): ${errorBody || response.statusText}`),
            { statusCode: response.status }
          );
        }

        data = await response.json();
        content = data.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join("") || "";
      } else if (provider.id === "anthropic") {
        response = await fetch(`${provider.baseUrl}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": config.apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: selectedModelId,
            max_tokens: MAX_GENERATION_TOKENS,
            temperature: 0.5,
            messages: [{ role: "user", content: userContent }],
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorBody = await response.text().catch(() => "");
          throw Object.assign(
            new Error(`Generation failed (${response.status}): ${errorBody || response.statusText}`),
            { statusCode: response.status }
          );
        }

        data = await response.json();
        content = Array.isArray(data.content)
          ? data.content.map((p) => p.text || "").join("")
          : data.content?.[0]?.text || "";
      } else {
        response = await fetch(`${provider.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.apiKey}`,
            ...provider.defaultHeaders,
          },
          body: JSON.stringify({
            model: selectedModelId,
            temperature: 0.5,
            max_tokens: MAX_GENERATION_TOKENS,
            messages: [
              { role: "system", content: system },
              { role: "user", content: prompt },
            ],
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorBody = await response.text().catch(() => "");
          throw Object.assign(
            new Error(`Generation failed (${response.status}): ${errorBody || response.statusText}`),
            { statusCode: response.status }
          );
        }

        data = await response.json();
        const choice = data.choices?.[0];
        let text =
          choice?.message?.content ??
          choice?.text ??
          choice?.delta?.content ??
          "";
        if (Array.isArray(text)) {
          text = text.map((p) => (typeof p === "string" ? p : p.text || "")).join("");
        }
        if (!text && typeof data.content === "string") text = data.content;
        if (!text && typeof data.output_text === "string") text = data.output_text;
        content = text || "";
      }

      if (!content) {
        const reason =
          data?.choices?.[0]?.finish_reason ||
          data?.candidates?.[0]?.finishReason ||
          data?.stop_reason ||
          "unknown";
        throw Object.assign(
          new Error(`No content returned from the assistant (finish_reason: ${reason}).`),
          { statusCode: 502 }
        );
      }
      return content;
    } catch (error) {
      if (error.name === "AbortError") {
        throw Object.assign(new Error("Request timed out."), { statusCode: 504 });
      }
      if (!error.statusCode) {
        throw Object.assign(new Error(`Provider request failed: ${error.message}`), { statusCode: 502 });
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    if (!error.statusCode) {
      throw Object.assign(new Error(`Generation failed: ${error.message}`), { statusCode: 500 });
    }
    throw error;
  }
}

/**
 * Split generated content into subject and body (email only).
 */
export function splitEmail(content) {
  const subjectMarker = "Subject:";
  const idx = content.indexOf(subjectMarker);
  if (idx < 0) return { subject: "", body: content.trim() };
  const subject = content.slice(idx + subjectMarker.length).split("\n")[0].trim();
  const body =
    content.slice(0, idx).trim() +
    "\n\n" +
    content.slice(idx + subjectMarker.length).split("\n").slice(1).join("\n").trim();
  return { subject: subject || "No subject", body: body.trim() || content.trim() };
}
