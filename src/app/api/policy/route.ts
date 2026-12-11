/** POST /api/policy: turn a policy written in plain words into checked rules. */
import { handlePolicy } from "@/lib/policy/handle-policy";
import { policyParsers } from "@/server/ai/policy-parsers";
import { clientKeyFrom, isAllowed } from "@/server/rate-limit";

export const maxDuration = 30;

const MAX_BODY_BYTES = 8 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) {
    return Response.json({ ok: false, error: "Request is too large" }, { status: 413 });
  }
  const body: unknown = await request.json().catch(() => null);
  const outcome = await handlePolicy(body, clientKeyFrom(request.headers), {
    isAllowed,
    parsers: policyParsers(),
    timeoutMs: 15_000,
  });
  return Response.json(outcome.body, { status: outcome.status });
}
