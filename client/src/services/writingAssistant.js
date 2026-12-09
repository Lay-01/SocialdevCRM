/**
 * Writing Assistant service — proxies all AI generation through the
 * Node.js backend. The frontend never holds or sends an API key to any
 * provider; the backend manages the provider key and selected models.
 */

import request from "./api";
import { isDemoMode } from "./api";

const DEMO_AI_KEY = "tsd_demo_ai_config";

function getDemoAiConfig() {
  try {
    const raw = localStorage.getItem(DEMO_AI_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setDemoAiConfig(config) {
  try {
    localStorage.setItem(DEMO_AI_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

function clearDemoAiConfig() {
  try {
    localStorage.removeItem(DEMO_AI_KEY);
  } catch {
    // ignore
  }
}

function defaultDemoConfig() {
  return {
    provider: "openrouter",
    hasKey: false,
    providerLabel: "OpenRouter",
    customBaseUrl: "",
    models: { email: "", whatsapp: "" },
    availableModels: [],
    connectionStatus: "not_configured",
  };
}
export const PROVIDER_OPTIONS = [
  { value: "openrouter", label: "OpenRouter" },
  { value: "groq", label: "Groq" },
  { value: "together", label: "Together AI" },
  { value: "openai", label: "OpenAI" },
  { value: "gemini", label: "Gemini" },
  { value: "anthropic", label: "Anthropic" },
  { value: "perplexity", label: "Perplexity" },
  { value: "other", label: "Other (custom)" },
];

/** Current provider configuration (no key exposed). */
export function getProviderConfig() {
  if (isDemoMode()) {
    const cfg = getDemoAiConfig();
    if (!cfg) return Promise.resolve(defaultDemoConfig());
    return Promise.resolve({
      provider: cfg.provider || "openrouter",
      hasKey: !!cfg.apiKey,
      providerLabel: cfg.providerLabel || (cfg.provider || "openrouter").toUpperCase(),
      customBaseUrl: cfg.customBaseUrl || "",
      models: cfg.models || { email: "", whatsapp: "" },
      availableModels: cfg.availableModels || [],
      connectionStatus: cfg.hasKey ? "connected" : "not_configured",
    });
  }
  return request("/ai-provider/config");
}

/** Save provider configuration (API key + model selections). */
export function saveProviderConfig(config) {
  if (isDemoMode()) {
    const existing = getDemoAiConfig() || defaultDemoConfig();
    const updated = {
      ...existing,
      provider: config.provider || existing.provider,
      apiKey: config.apiKey || existing.apiKey,
      customBaseUrl: config.customBaseUrl || existing.customBaseUrl,
      hasKey: true,
      connectionStatus: "connected",
    };
    setDemoAiConfig(updated);
    return Promise.resolve({ success: true });
  }
  return request("/ai-provider/config", { method: "POST", body: config });
}

/** Delete the stored API key from the server. */
export function clearProviderKey() {
  if (isDemoMode()) {
    const existing = getDemoAiConfig();
    if (existing) {
      const updated = { ...existing, apiKey: "", hasKey: false, connectionStatus: "not_configured", availableModels: [] };
      setDemoAiConfig(updated);
    } else {
      clearDemoAiConfig();
    }
    return Promise.resolve({ success: true });
  }
  return request("/ai-provider/config/key", { method: "DELETE" });
}

/** Validate a provider API key. */
export function testConnection(providerId, apiKey, customBaseUrl) {
  if (isDemoMode()) {
    // Simulate successful validation in demo mode
    const cfg = {
      provider: providerId,
      apiKey,
      customBaseUrl: customBaseUrl || "",
      hasKey: true,
      providerLabel: providerId.toUpperCase(),
      models: { email: "", whatsapp: "" },
      availableModels: [],
      connectionStatus: "connected",
    };
    setDemoAiConfig(cfg);
    return Promise.resolve({ valid: true, models: [], providerLabel: cfg.providerLabel });
  }
  return request("/ai-provider/test-connection", {
    method: "POST",
    body: { providerId, apiKey, customBaseUrl },
  });
}

/** Fetch available models from the configured provider. */
export function fetchModels() {
  if (isDemoMode()) {
    const cfg = getDemoAiConfig();
    const models = cfg?.availableModels || [];
    return Promise.resolve({ models, freeCount: models.filter((m) => m.isFree).length, paidCount: models.filter((m) => !m.isFree).length });
  }
  return request("/ai-provider/models");
}

/** Select a model for email or WhatsApp. */
export function selectModel(purpose, modelId) {
  if (isDemoMode()) {
    const cfg = getDemoAiConfig() || defaultDemoConfig();
    const models = { ...cfg.models, [purpose]: modelId };
    setDemoAiConfig({ ...cfg, models });
    return Promise.resolve({ success: true });
  }
  return request("/ai-provider/select-model", {
    method: "POST",
    body: { purpose, modelId },
  });
}

/** Generate an email using the configured model. */
export function generateEmail({
  prompt,
  modelId,
  tone = "professional",
  language = "English",
}) {
  return request("/ai-provider/generate-email", {
    method: "POST",
    body: { prompt, modelId, tone, language },
  });
}

/** Generate a WhatsApp message using the configured model. */
export function generateWhatsApp({
  prompt,
  modelId,
  tone = "professional",
  language = "English",
}) {
  return request("/ai-provider/generate-whatsapp", {
    method: "POST",
    body: { prompt, modelId, tone, language },
  });
}

/** Split generated content into subject and body (email only). */
export function splitEmail(content) {
  // The backend returns { subject, body }; keep supporting raw text for
  // compatibility with providers or older API responses.
  if (content && typeof content === "object") {
    return {
      subject: String(content.subject ?? "").trim(),
      body: String(content.body ?? "").trim(),
    };
  }

  const text = typeof content === "string" ? content : String(content ?? "");
  const subjectMarker = "Subject:";
  const idx = text.indexOf(subjectMarker);
  if (idx < 0) return { subject: "", body: text.trim() };
  const subject = text.slice(idx + subjectMarker.length).split("\n")[0].trim();
  const body =
    text.slice(0, idx).trim() +
    "\n\n" +
    text.slice(idx + subjectMarker.length).split("\n").slice(1).join("\n").trim();
  return { subject: subject || "No subject", body: body.trim() || text.trim() };
}

/** Provider compose URLs (open the written email in the chosen provider). */
export function providerUrl(provider, { to, subject, body }) {
  switch (provider) {
    case "gmail":
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to || "")}&su=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
    case "outlook":
      return `https://outlook.live.com/mail/0/compose?to=${encodeURIComponent(to || "")}&subject=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
    case "yahoo":
      return `https://compose.mail.yahoo.com/?to=${encodeURIComponent(to || "")}&subject=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
    default: {
      const params = new URLSearchParams();
      if (subject) params.set("subject", subject);
      if (body) params.set("body", body);
      return `mailto:${encodeURIComponent(to || "")}${params.toString() ? `?${params.toString()}` : ""}`;
    }
  }
}
