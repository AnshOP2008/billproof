import { describe, expect, it } from "vitest";
import { describe as describeError, runWithFallback, type ProviderAttempt } from "./fallback";

const succeed = (name: string, value: string): ProviderAttempt<string> => ({
  name,
  run: () => Promise.resolve(value),
});
const fail = (name: string, error: unknown): ProviderAttempt<string> => ({
  name,
  run: () => Promise.reject(error instanceof Error ? error : new Error(String(error))),
});
const hang = (name: string): ProviderAttempt<string> => ({
  name,
  run: (signal) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("aborted")));
    }),
});

describe("AI provider fallback chain", () => {
  it("uses the first provider when it answers", async () => {
    const result = await runWithFallback([succeed("gemini", "a"), succeed("groq", "b")], 1000);
    expect(result).toEqual({ ok: true, value: "a", provider: "gemini", failures: [] });
  });

  it("falls back on a rate limit and on a timeout, and records why", async () => {
    const rateLimited = Object.assign(new Error("Too many requests"), { statusCode: 429 });
    const result = await runWithFallback(
      [fail("gemini", rateLimited), hang("groq"), succeed("cloudflare", "c")],
      20,
    );
    expect(result).toEqual({
      ok: true,
      value: "c",
      provider: "cloudflare",
      failures: [
        { provider: "gemini", reason: "rate limited (429)" },
        { provider: "groq", reason: "timed out after 20 ms" },
      ],
    });
  });

  it("reports every failure when no provider answers", async () => {
    const result = await runWithFallback([fail("gemini", new Error("schema mismatch"))], 1000);
    expect(result).toEqual({
      ok: false,
      failures: [{ provider: "gemini", reason: "schema mismatch" }],
    });
  });

  it("describes errors without leaking request details", () => {
    expect(describeError({ statusCode: 503 })).toBe("provider answered 503");
    const body = JSON.stringify({ error: { message: "tool call validation failed" } });
    expect(describeError({ statusCode: 400, responseBody: body })).toBe(
      "provider answered 400: tool call validation failed",
    );
    expect(describeError({ statusCode: 400, responseBody: "not json" })).toBe(
      "provider answered 400",
    );
    expect(describeError({ statusCode: 400, responseBody: '{"error":"plain"}' })).toBe(
      "provider answered 400",
    );
    expect(describeError("plain")).toBe("plain");
    expect(describeError(42)).toBe("unknown error");
    expect(describeError(new Error("x".repeat(500)))).toHaveLength(160);
  });
});
