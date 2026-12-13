/**
 * The vision models that read receipts, in fallback order. Each one is used only when its key is
 * set. All four return the same zod schema through the AI SDK's structured output, with no
 * retries inside a provider: a failure moves straight on to the next one.
 */
import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, Output, type LanguageModel } from "ai";
import type { ProviderName } from "@/lib/extract/api";
import type { ReceiptReader } from "@/lib/extract/handle-extract";
import { EXTRACTION_INSTRUCTIONS, extractionSchema } from "@/lib/extract/schema";
import { serverEnv } from "../env";

export const VISION_MODELS: Readonly<Record<ProviderName, string>> = {
  gemini: "gemini-3.1-flash-lite",
  groq: "qwen/qwen3.8-27b",
  cloudflare: "@cf/qwen/qwen3.8-27b",
  openrouter: "google/gemma-4-31b-it:free",
};

function configuredModels(): readonly { name: ProviderName; model: LanguageModel }[] {
  const env = serverEnv;
  const models: { name: ProviderName; model: LanguageModel }[] = [];
  if (env.GOOGLE_GENERATIVE_AI_API_KEY !== undefined) {
    const google = createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
    models.push({ name: "gemini", model: google(VISION_MODELS.gemini) });
  }
  if (env.GROQ_API_KEY !== undefined) {
    const groq = createGroq({ apiKey: env.GROQ_API_KEY });
    models.push({ name: "groq", model: groq(VISION_MODELS.groq) });
  }
  if (env.CLOUDFLARE_ACCOUNT_ID !== undefined && env.CLOUDFLARE_API_TOKEN !== undefined) {
    const cloudflare = createOpenAICompatible({
      name: "cloudflare",
      baseURL: `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
      apiKey: env.CLOUDFLARE_API_TOKEN,
      supportsStructuredOutputs: true,
    });
    models.push({ name: "cloudflare", model: cloudflare.chatModel(VISION_MODELS.cloudflare) });
  }
  if (env.OPENROUTER_API_KEY !== undefined) {
    const openrouter = createOpenAICompatible({
      name: "openrouter",
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: env.OPENROUTER_API_KEY,
      supportsStructuredOutputs: true,
    });
    models.push({ name: "openrouter", model: openrouter.chatModel(VISION_MODELS.openrouter) });
  }
  return models;
}

async function readWith(
  model: LanguageModel,
  image: Uint8Array,
  mediaType: string,
  signal: AbortSignal,
  request: string,
): Promise<unknown> {
  const { output } = await generateText({
    model,
    maxRetries: 0,
    abortSignal: signal,
    temperature: 0,
    output: Output.object({ schema: extractionSchema }),
    system: EXTRACTION_INSTRUCTIONS,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: request },
          { type: "file", mediaType, data: image },
        ],
      },
    ],
  });
  return output;
}

export const receiptReaders: readonly ReceiptReader[] = configuredModels().map(
  ({ name, model }) => ({
    name,
    read: (image, mediaType, signal, request) => readWith(model, image, mediaType, signal, request),
  }),
);
