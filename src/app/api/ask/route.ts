/** POST /api/ask: answer a question about the report with the tool-calling agent. */
import { handleAsk } from "@/lib/ask/handle-ask";
import { questionAgents } from "@/server/ai/ask-agents";
import { clientKeyFrom, isAllowed } from "@/server/rate-limit";

export const maxDuration = 60;

const AGENT_TIMEOUT_MS = 25_000;
/** 500 compact rows fit well within this. */
const MAX_BODY_BYTES = 256 * 1024;

export async function POST(request: Request): Promise<Response> {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return Response.json({ ok: false, error: "Request is too large" }, { status: 413 });
  }
  const body: unknown = await request.json().catch(() => null);
  const outcome = await handleAsk(body, clientKeyFrom(request.headers), {
    isAllowed,
    agents: questionAgents(),
    timeoutMs: AGENT_TIMEOUT_MS,
  });
  return Response.json(outcome.body, { status: outcome.status });
}
