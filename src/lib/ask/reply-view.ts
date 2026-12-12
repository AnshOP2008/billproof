/**
 * What the ask panel shows for a reply. The panel's state can outlive a code change (a hot
 * reload) or hold a reply from an older server, so it is checked again here, never trusted.
 */
import { askResponseSchema, QUESTION_MODEL_LABELS, type AskResponse } from "./api";

export const STALE_REPLY = "This answer is out of date. Please ask again.";

export function readReply(value: unknown): AskResponse {
  const parsed = askResponseSchema.safeParse(value);
  return parsed.success ? parsed.data : { ok: false, error: STALE_REPLY };
}

type AnsweredReply = Extract<AskResponse, { ok: true }>;

/** "GPT-OSS 120B on Groq used sum. Tried first: gemini (rate limited)." */
export function describeAnswerSource(reply: AnsweredReply): string {
  const model = QUESTION_MODEL_LABELS[reply.provider] ?? reply.provider;
  const tools =
    reply.tools.length > 0
      ? ` used ${reply.tools.map((used) => used.name).join(", ")}`
      : " answered without tools";
  const earlier = reply.failures.map((failed) => failed.provider + " (" + failed.reason + ")");
  const tried = earlier.length > 0 ? ` Tried first: ${earlier.join(", ")}.` : "";
  return `${model}${tools}.${tried}`;
}
