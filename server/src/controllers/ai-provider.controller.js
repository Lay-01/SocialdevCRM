import * as aiProviderService from "../services/ai-provider.service.js";

/**
 * AI Provider controller — handles provider configuration, key validation,
 * model discovery, model selection, and content generation.
 *
 * All OpenRouter API calls are proxied through this backend; the frontend
 * never sees the raw API key.
 */

async function getConfig(request, response) {
  const config = aiProviderService.getProviderConfig();
  response.json(config);
}

async function saveConfig(request, response) {
  const result = await aiProviderService.saveProviderConfig(request.validated);
  response.json(result);
}

async function clearKey(request, response) {
  const result = await aiProviderService.clearProviderKey();
  response.json(result);
}

async function testConnection(request, response, next) {
  try {
    const { providerId, apiKey, customBaseUrl } = request.validated;
    const result = await aiProviderService.testConnection(providerId, apiKey, customBaseUrl);
    response.json(result);
  } catch (error) {
    next(error);
  }
}

async function fetchModels(request, response) {
  const result = await aiProviderService.fetchModels();
  response.json(result);
}

async function selectModel(request, response) {
  const { purpose, modelId } = request.validated;
  const result = await aiProviderService.selectModel(purpose, modelId);
  response.json(result);
}

async function generateEmail(request, response, next) {
  try {
    const { prompt, modelId, tone, language } = request.validated;
    const content = await aiProviderService.generateContent({
      purpose: "email",
      prompt,
      modelId,
      tone,
      language,
    });
    const { subject, body } = aiProviderService.splitEmail(content);
    response.json({ subject, body });
  } catch (error) {
    next(error);
  }
}

async function generateWhatsApp(request, response, next) {
  try {
    const { prompt, modelId, tone, language } = request.validated;
    const content = await aiProviderService.generateContent({
      purpose: "whatsapp",
      prompt,
      modelId,
      tone,
      language,
    });
    response.json({ content });
  } catch (error) {
    next(error);
  }
}

export default {
  getConfig,
  saveConfig,
  clearKey,
  testConnection,
  fetchModels,
  selectModel,
  generateEmail,
  generateWhatsApp,
};