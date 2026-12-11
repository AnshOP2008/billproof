/** Sends a question to /api/ask and checks the reply's shape before the UI uses it. */
import { askResponseSchema, type AskRequest, type AskResponse } from "@/lib/ask/api";
import { errorMessage } from "@/lib/shared/guards";

const TIMEOUT_MS = 60_000;

export async function askQuestion(request: AskRequest): Promise<AskResponse> {
  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const parsed = askResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : { ok: false, error: "The answer came back malformed" };
  } catch (error) {
    return { ok: false, error: `Could not reach the server: ${errorMessage(error)}` };
  }
}
