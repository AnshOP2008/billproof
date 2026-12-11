import { describe, expect, it } from "vitest";
import type { AskRequest } from "./api";
import { TRIP } from "./fixtures";
import { handleAsk, type QuestionAgent } from "./handle-ask";
import { sumReceipts } from "./tools";

const request: AskRequest = {
  question: "How much did I spend on meals?",
  currency: "INR",
  today: "2026-12-12",
  rows: [...TRIP],
};

const mealsAgent: QuestionAgent = {
  name: "groq",
  run: async () => {
    const meals = sumReceipts(TRIP, { category: "meals" }, "INR");
    return {
      answer: {
        text: `Meals came to ${meals.total} INR.`,
        receiptIds: meals.receiptIds,
        answerable: true,
      },
      tools: [{ name: "sumReceipts", summary: '{"category":"meals"}' }],
      evidence: [JSON.stringify(meals)],
    };
  },
};

const failing: QuestionAgent = {
  name: "gemini",
  run: async () => {
    throw new Error("rate limited");
  },
};

const allow = async () => true;

describe("POST /api/ask flow", () => {
  it("judge test 5: answers from tool results with links to the receipts", async () => {
    const outcome = await handleAsk(request, "ip", {
      isAllowed: allow,
      agents: [failing, mealsAgent],
      timeoutMs: 1000,
    });
    expect(outcome.status).toBe(200);
    expect(outcome.body).toEqual({
      ok: true,
      provider: "groq",
      answer: {
        text: "Meals came to 3190.20 INR.",
        receiptIds: ["cafe", "lunch"],
        answerable: true,
        unverifiedNumbers: [],
      },
      tools: [{ name: "sumReceipts", summary: '{"category":"meals"}' }],
      failures: [{ provider: "gemini", reason: "rate limited" }],
    });
  });

  it("refuses when rate limited, malformed, empty, or no provider answers", async () => {
    const deps = { isAllowed: allow, agents: [failing], timeoutMs: 1000 };
    expect((await handleAsk(request, "ip", { ...deps, isAllowed: async () => false })).status).toBe(
      429,
    );
    expect((await handleAsk({ question: "" }, "ip", deps)).status).toBe(400);
    expect((await handleAsk({ ...request, rows: [] }, "ip", deps)).body).toEqual({
      ok: false,
      error: "Add some receipts first, then ask about them",
    });
    expect((await handleAsk(request, "ip", deps)).status).toBe(502);
  });
});
