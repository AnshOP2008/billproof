import { describe, expect, it } from "vitest";
import { handlePolicy, type PolicyParser } from "./handle-policy";

const request = { text: "Meals up to 800 rupees per person. No alcohol.", currency: "INR" };
const allow = async () => true;

const parser: PolicyParser = {
  name: "gemini",
  parse: async () => ({
    rules: [
      {
        kind: "category_limit",
        label: "Meals ≤ 800 per person",
        category: "meals",
        maxAmount: "800",
        per: "person",
        keywords: null,
      },
      {
        kind: "category_limit",
        label: "Broken",
        category: null,
        maxAmount: null,
        per: null,
        keywords: null,
      },
    ],
  }),
};

describe("POST /api/policy flow", () => {
  it("returns the rules that pass the schema and names the ones that did not", async () => {
    const outcome = await handlePolicy(request, "ip", {
      isAllowed: allow,
      parsers: [parser],
      timeoutMs: 1000,
    });
    expect(outcome.status).toBe(200);
    expect(outcome.body).toMatchObject({ ok: true, provider: "gemini", rejected: ["Broken"] });
    expect(outcome.body.ok && outcome.body.rules).toHaveLength(1);
  });

  it("refuses when rate limited, malformed, or when the model's reply has the wrong shape", async () => {
    const deps = { isAllowed: allow, parsers: [parser], timeoutMs: 1000 };
    expect(
      (await handlePolicy(request, "ip", { ...deps, isAllowed: async () => false })).status,
    ).toBe(429);
    expect((await handlePolicy({ text: "" }, "ip", deps)).status).toBe(400);
    const wrong: PolicyParser = { name: "groq", parse: async () => ({ rules: "none" }) };
    expect((await handlePolicy(request, "ip", { ...deps, parsers: [wrong] })).status).toBe(502);
  });
});
