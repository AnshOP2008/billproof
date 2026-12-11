import { describe, expect, it, vi } from "vitest";
import { buildRateUrl, describeRateDate, fetchRate, parseRateResponse } from "./frankfurter";

const TODAY = "2026-12-12";
const EUR_INR = { date: "2026-03-06", base: "EUR", quote: "INR", rate: 106.1745 };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("exchange rates at each receipt's own date (must-have 3)", () => {
  it("asks the API for the receipt's date, not today's rate", () => {
    expect(buildRateUrl({ base: "EUR", quote: "INR", date: "2026-03-07" })).toBe(
      "https://api.frankfurter.dev/v2/rate/EUR/INR?date=2026-03-07",
    );
  });

  it("keeps the rate as an exact decimal string and records the date the API used", () => {
    const parsed = parseRateResponse(EUR_INR);
    expect(parsed).toEqual({ ...EUR_INR, rate: "106.1745" });
  });

  it("rejects malformed or non-positive rates instead of trusting them", () => {
    expect(parseRateResponse({ ...EUR_INR, rate: -1 })).toBeNull();
    expect(parseRateResponse({ ...EUR_INR, date: "06/03/2026" })).toBeNull();
    expect(parseRateResponse("106")).toBeNull();
  });

  it("explains when the rate comes from an earlier date than the receipt", () => {
    expect(describeRateDate("2026-03-06", "2026-03-06", TODAY)).toBeNull();
    expect(describeRateDate("2026-03-07", "2026-03-06", TODAY)).toBe(
      "Rate from 2026-03-06, the nearest earlier date with a published rate",
    );
    expect(describeRateDate("2026-12-25", "2026-12-11", TODAY)).toBe(
      "Rate from 2026-12-11, the latest published rate",
    );
  });
});

describe("fetchRate", () => {
  const request = { base: "EUR", quote: "INR", date: "2026-03-07" };

  it("returns a rate of exactly 1 for the same currency without calling the API", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const result = await fetchRate({ ...request, base: "INR" }, { fetcher });
    expect(result).toEqual({
      ok: true,
      value: { base: "INR", quote: "INR", date: "2026-03-07", rate: "1" },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns the parsed quote on success", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(EUR_INR));
    const result = await fetchRate(request, { fetcher });
    expect(result.ok && result.value.rate).toBe("106.1745");
  });

  it("reports API errors, bad bodies and network failures as readable failures", async () => {
    const rejected = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 422));
    expect(await fetchRate(request, { fetcher: rejected })).toEqual({
      ok: false,
      error: "Exchange-rate API answered 422",
    });
    const garbled = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ rate: "x" }));
    expect((await fetchRate(request, { fetcher: garbled })).ok).toBe(false);
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
    const odd = vi.fn<typeof fetch>().mockRejectedValue("boom");
    expect(await fetchRate(request, { fetcher: odd })).toEqual({
      ok: false,
      error: "Exchange-rate API unreachable: unknown error",
    });
    expect(await fetchRate(request, { fetcher: offline })).toEqual({
      ok: false,
      error: "Exchange-rate API unreachable: fetch failed",
    });
  });

  it("gives up after the timeout instead of hanging", async () => {
    const hanging = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const result = await fetchRate(request, { fetcher: hanging, timeoutMs: 10 });
    expect(result).toEqual({ ok: false, error: "Exchange-rate API unreachable: aborted" });
  });
});
