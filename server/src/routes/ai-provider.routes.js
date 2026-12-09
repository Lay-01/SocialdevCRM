import { Router } from "express";
import aiProviderController from "../controllers/ai-provider.controller.js";
import { validate, asyncHandler } from "../middleware/validate.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { requireOwner, requirePermission } from "../middleware/permission.js";
import { z } from "zod";

const router = Router();

/* ------------------------------------------------------------------ */
/* Schemas                                                            */
/* ------------------------------------------------------------------ */

const configSchema = z.object({
  provider: z.enum(["openrouter", "groq", "together", "openai", "gemini", "anthropic", "perplexity", "other"]).default("openrouter"),
  apiKey: z.string().trim().min(1, "API key is required."),
  customBaseUrl: z.string().trim().url("Invalid base URL.").optional(),
});

const testConnectionSchema = z.object({
  providerId: z.enum(["openrouter", "groq", "together", "openai", "gemini", "anthropic", "perplexity", "other"]),
  apiKey: z.string().trim().min(1, "API key is required."),
  customBaseUrl: z.string().trim().url("Invalid base URL.").optional(),
});

const selectModelSchema = z.object({
  purpose: z.enum(["email", "whatsapp"]),
  modelId: z.string().trim().min(1, "Model ID is required."),
});

const generateSchema = z.object({
  prompt: z.string().trim().min(1, "Prompt is required."),
  modelId: z.string().optional(),
  tone: z.enum(["professional", "friendly", "formal", "casual", "persuasive"]).default("professional"),
  language: z.string().trim().min(1, "Language is required.").default("English"),
});

/* ------------------------------------------------------------------ */
/* Routes                                                             */
/* ------------------------------------------------------------------ */

/* GET /api/ai-provider/config — current provider configuration (key never returned). */
router.get(
  "/config",
  requireOwner,
  asyncHandler(aiProviderController.getConfig)
);

/* POST /api/ai-provider/config — save provider configuration (API key + selected models). */
router.post(
  "/config",
  requireOwner,
  validate(configSchema, "body"),
  asyncHandler(aiProviderController.saveConfig)
);

/* DELETE /api/ai-provider/config/key — clear the stored API key. */
router.delete(
  "/config/key",
  requireOwner,
  asyncHandler(aiProviderController.clearKey)
);

/* POST /api/ai-provider/test-connection — validate the OpenRouter API key. */
router.post(
  "/test-connection",
  requireOwner,
  rateLimit({ windowMs: 60_000, max: 10 }),
  validate(testConnectionSchema, "body"),
  asyncHandler(aiProviderController.testConnection)
);

/* GET /api/ai-provider/models — fetch available models from OpenRouter. */
router.get(
  "/models",
  requireOwner,
  rateLimit({ windowMs: 60_000, max: 20 }),
  asyncHandler(aiProviderController.fetchModels)
);

/* POST /api/ai-provider/select-model — select a model for email or WhatsApp. */
router.post(
  "/select-model",
  requireOwner,
  rateLimit({ windowMs: 60_000, max: 30 }),
  validate(selectModelSchema, "body"),
  asyncHandler(aiProviderController.selectModel)
);

/* POST /api/ai-provider/generate-email — generate an email using the configured model. */
router.post(
  "/generate-email",
  requirePermission("writing_assistant", "write"),
  rateLimit({ windowMs: 60_000, max: 60 }),
  validate(generateSchema, "body"),
  asyncHandler(aiProviderController.generateEmail)
);

/* POST /api/ai-provider/generate-whatsapp — generate a WhatsApp message using the configured model. */
router.post(
  "/generate-whatsapp",
  requirePermission("writing_assistant", "write"),
  rateLimit({ windowMs: 60_000, max: 60 }),
  validate(generateSchema, "body"),
  asyncHandler(aiProviderController.generateWhatsApp)
);

export default router;