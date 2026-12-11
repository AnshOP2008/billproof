/**
 * The whole POST /api/ask flow with its outside world passed in, so it is tested without keys:
 * rate limit → validate → run the agent with fallback → check the answer against the tools.
 */
import type { ProviderName } from "../extract/api";
import { runWithFallback, type ProviderAttempt } from "../extract/fallback";
import { askRequestSchema, type AskRequest, type AskResponse, type ToolUse } from "./api";
import { checkAnswer, type AnswerInput } from "./answer";

/** What one model's run of the agent produced, before the answer is checked. */
export interface AgentRun {
  readonly answer: AnswerInput;
  readonly tools: readonly ToolUse[];
  /** Every tool result as JSON text: the only numbers the answer may use. */
  readonly evidence: readonly string[];
}

export interface QuestionAgent {
  readonly name: ProviderName;
  readonly run: (request: AskRequest, signal: AbortSignal) => Promise<AgentRun>;
}

export interface AskDependencies {
  readonly isAllowed: (clientKey: string) => Promise<boolean>;
  readonly agents: readonly QuestionAgent[];
  readonly timeoutMs: number;
}

export interface AskOutcome {
  readonly status: number;
  readonly body: AskResponse;
}

export async function handleAsk(
  body: unknown,
  clientKey: string,
  dependencies: AskDependencies,
): Promise<AskOutcome> {
  if (!(await dependencies.isAllowed(clientKey))) {
    return refuse(429, "Too many questions at once. Wait a minute and try again.");
  }
  const parsed = askRequestSchema.safeParse(body);
  if (!parsed.success) {
    return refuse(400, "Send a question of up to 300 characters with the report rows");
  }
  const request = parsed.data;
  if (request.rows.length === 0) {
    return refuse(400, "Add some receipts first, then ask about them");
  }
  const attempts = dependencies.agents.map((agent): ProviderAttempt<AgentRun, ProviderName> => ({
    name: agent.name,
    run: (signal) => agent.run(request, signal),
  }));
  const result = await runWithFallback(attempts, dependencies.timeoutMs);
  if (!result.ok) {
    return refuse(502, "No AI provider could answer right now. Try again in a minute.");
  }
  const knownIds = new Set(request.rows.map((row) => row.id));
  const evidence = [...result.value.evidence, request.question];
  return {
    status: 200,
    body: {
      ok: true,
      answer: checkAnswer(result.value.answer, { knownIds, evidence }),
      provider: result.provider,
      tools: [...result.value.tools],
      failures: [...result.failures],
    },
  };
}

function refuse(status: number, error: string): AskOutcome {
  return { status, body: { ok: false, error } };
}
