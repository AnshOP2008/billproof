/** Reads a plain-words expense policy into a rule draft with structured output. */
import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { generateText, Output, type LanguageModel } from "ai";
import { POLICY_INSTRUCTIONS, policyDraftSchema } from "@/lib/policy/draft";
import type { PolicyParser, PolicyRequest } from "@/lib/policy/handle-policy";
import { serverEnv } from "../env";

async function parseWith(model: LanguageModel, request: PolicyRequest, signal: AbortSignal) {
  const result = await generateText({
    model,
    system: `${POLICY_INSTRUCTIONS} The report currency is ${request.currency}.`,
    prompt: request.text,
    output: Output.object({ schema: policyDraftSchema }),
    temperature: 0,
    maxRetries: 0,
    abortSignal: signal,
  });
  return result.output;
}

export function policyParsers(): PolicyParser[] {
  const parsers: PolicyParser[] = [];
  if (serverEnv.GOOGLE_GENERATIVE_AI_API_KEY !== undefined) {
    const google = createGoogleGenerativeAI({ apiKey: serverEnv.GOOGLE_GENERATIVE_AI_API_KEY });
    const model = google("gemini-3.1-flash-lite");
    parsers.push({ name: "gemini", parse: (request, signal) => parseWith(model, request, signal) });
  }
  if (serverEnv.GROQ_API_KEY !== undefined) {
    const model = createGroq({ apiKey: serverEnv.GROQ_API_KEY })("openai/gpt-oss-120b");
    parsers.push({ name: "groq", parse: (request, signal) => parseWith(model, request, signal) });
  }
  return parsers;
}
