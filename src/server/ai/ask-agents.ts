/**
 * The Q&A agent on each provider that supports tool calling. The model picks tools and writes
 * the sentence; the tools in src/lib/ask do all the arithmetic, and it must finish by calling
 * `answer` with the receipts it used.
 */
import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { generateText, hasToolCall, isStepCount, tool, type LanguageModel } from "ai";
import type { AskRequest } from "@/lib/ask/api";
import { agentRunFrom, ANSWER_TOOL } from "@/lib/ask/agent-run";
import { answerInputSchema } from "@/lib/ask/answer";
import type { AgentRun, QuestionAgent } from "@/lib/ask/handle-ask";
import {
  listReceipts,
  rankInputSchema,
  rankReceipts,
  receiptFilterSchema,
  sumInputSchema,
  sumReceipts,
} from "@/lib/ask/tools";
import type { ProviderName } from "@/lib/extract/api";
import { serverEnv } from "../env";

export const QUESTION_MODELS: Readonly<Partial<Record<ProviderName, string>>> = {
  groq: "openai/gpt-oss-120b",
  gemini: "gemini-3.1-flash-lite",
};

const MAX_STEPS = 6;

function instructions(request: AskRequest): string {
  return [
    "You answer questions about one person's expense report.",
    `Amounts are in ${request.currency}. Today is ${request.today}.`,
    "Never do arithmetic yourself: use sumReceipts, rankReceipts or listReceipts, and copy",
    "numbers exactly as the tools return them. Only receipts counted in the report total are",
    "included unless the question is about receipts left out.",
    "Categories: travel is flights and trains, local_transport is taxis, buses, metro and",
    "ride-hailing, lodging is hotels. If sumReceipts finds nothing in the category asked",
    "about, it returns otherCategories for the same period: say the asked category is 0, then",
    "give the related ones from otherCategories (for travel: local_transport and lodging) by",
    "name with their totals, and link their receiptIds.",
    "A month without a year means that month in the report's receipts.",
    "Finish by calling answer with one to three plain sentences and the ids of the receipts",
    "the answer is based on (ids go only in receiptIds, never in the text). If the receipts cannot answer the question (for example it asks",
    "about something not on any receipt), call answer with answerable false and say why.",
    "Answer in the language of the question: a question in Hindi (in Devanagari, or Hindi",
    "written in Latin letters) gets its answer in Hindi in Devanagari. Tool arguments stay in",
    "English (category names, dates). Write amounts with the digits 0-9 and currency codes",
    "exactly as the tools return them, and merchant names as they are on the receipt.",
  ].join(" ");
}

function toolsFor(request: AskRequest) {
  const { rows, currency } = request;
  return {
    listReceipts: tool({
      description: "List receipts that match a filter, with their amounts and dates",
      inputSchema: receiptFilterSchema,
      execute: (input) => listReceipts(rows, input),
    }),
    sumReceipts: tool({
      description:
        "Add up matching receipts (total, count, average), optionally grouped, in exact arithmetic",
      inputSchema: sumInputSchema,
      execute: (input) => sumReceipts(rows, input, currency),
    }),
    rankReceipts: tool({
      description: "Find the largest, smallest, latest or earliest matching receipts",
      inputSchema: rankInputSchema,
      execute: (input) => rankReceipts(rows, input),
    }),
    answer: tool({
      description: "Give the final answer to the person. Always call this last.",
      inputSchema: answerInputSchema,
      // Echoes the answer back; the hasToolCall stop condition ends the run on this step.
      execute: (input) => input,
    }),
  };
}

async function runAgent(
  model: LanguageModel,
  request: AskRequest,
  signal: AbortSignal,
): Promise<AgentRun> {
  const result = await generateText({
    model,
    system: instructions(request),
    prompt: request.question,
    tools: toolsFor(request),
    stopWhen: [hasToolCall(ANSWER_TOOL), isStepCount(MAX_STEPS)],
    temperature: 0,
    maxRetries: 0,
    abortSignal: signal,
  });
  return agentRunFrom(result.steps, result.text);
}

export function questionAgents(): QuestionAgent[] {
  const agents: QuestionAgent[] = [];
  if (serverEnv.GROQ_API_KEY !== undefined && QUESTION_MODELS.groq !== undefined) {
    const model = createGroq({ apiKey: serverEnv.GROQ_API_KEY })(QUESTION_MODELS.groq);
    agents.push({ name: "groq", run: (request, signal) => runAgent(model, request, signal) });
  }
  if (
    serverEnv.GOOGLE_GENERATIVE_AI_API_KEY !== undefined &&
    QUESTION_MODELS.gemini !== undefined
  ) {
    const google = createGoogleGenerativeAI({ apiKey: serverEnv.GOOGLE_GENERATIVE_AI_API_KEY });
    const model = google(QUESTION_MODELS.gemini);
    agents.push({ name: "gemini", run: (request, signal) => runAgent(model, request, signal) });
  }
  return agents;
}
