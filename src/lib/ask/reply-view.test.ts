import { describe, expect, it } from "vitest";
import type { AskResponse } from "./api";
import { describeAnswerSource, readReply, STALE_REPLY } from "./reply-view";

const answered: Extract<AskResponse, { ok: true }> = {
  ok: true,
  answer: {
    text: "Meals: 23.80 EUR.",
    receiptIds: ["r1"],
    answerable: true,
    unverifiedNumbers: [],
  },
  provider: "groq",
  tools: [{ name: "sum", summary: "meals" }],
  failures: [],
};

describe("ask panel reply (judge test 5)", () => {
  it("passes a well-formed reply through unchanged", () => {
    expect(readReply(answered)).toEqual(answered);
  });

  it("turns a reply missing its failures list into an 'ask again' message instead of crashing", () => {
    const older = { ok: true, answer: answered.answer, provider: "groq", tools: answered.tools };
    expect(readReply(older)).toEqual({ ok: false, error: STALE_REPLY });
    expect(readReply(null)).toEqual({ ok: false, error: STALE_REPLY });
    expect(readReply("text")).toEqual({ ok: false, error: STALE_REPLY });
  });

  it("names the model, the tools it used and the providers tried before it", () => {
    expect(describeAnswerSource(answered)).toBe("GPT-OSS 120B on Groq used sum.");
    expect(
      describeAnswerSource({
        ...answered,
        provider: "gemini",
        tools: [],
        failures: [{ provider: "groq", reason: "rate limited" }],
      }),
    ).toBe("Gemini 3.1 Flash-Lite answered without tools. Tried first: groq (rate limited).");
  });

  it("falls back to the provider's id when it has no question-model label", () => {
    expect(describeAnswerSource({ ...answered, provider: "cloudflare" })).toBe(
      "cloudflare used sum.",
    );
  });
});
