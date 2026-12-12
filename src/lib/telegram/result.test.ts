import { describe, expect, it } from "vitest";
import { readRecord } from "../pipeline/fixtures";
import type { ReportRow } from "../report/totals";
import { formatReply, handleResult, summaryFor, TELEGRAM_FILE } from "./result";
import { memoryPairingStore } from "./store";

const row = (overrides: Partial<ReportRow> = {}): ReportRow => ({
  id: "a",
  merchant: "Café Einstein",
  date: "2026-03-07",
  category: "meals",
  originalTotal: "23.80",
  originalCurrency: "EUR",
  originalTax: "3.80",
  rate: "90.5",
  rateDate: "2026-03-06",
  convertedTotal: "2153.9",
  counted: true,
  flags: [],
  ...overrides,
});

describe("the reply to a receipt sent from Telegram", () => {
  it("says what was counted, in the report currency", () => {
    const summary = summaryFor(readRecord("a"), row(), "INR");
    expect(formatReply(summary)).toBe("Read and counted: Café Einstein, 2026-03-07, 2153.90 INR.");
  });

  it("says why a receipt needs a look, from its flag or its failed step", () => {
    const flagged = summaryFor(
      readRecord("a"),
      row({ counted: false, flags: ["Line items do not add up to the total."] }),
      "INR",
    );
    expect(formatReply(flagged)).toBe(
      "Needs a look in the app: Café Einstein, 2026-03-07. Line items do not add up to the total.",
    );
    const blurry = readRecord(
      "b",
      {},
      {
        read: null,
        steps: [{ id: "quality", status: "failed", detail: "Too blurry: retake the photo" }],
      },
    );
    expect(formatReply(summaryFor(blurry, undefined, "INR"))).toBe(
      "Needs a look in the app: your receipt. Too blurry: retake the photo.",
    );
  });

  it("recognises the files the bot names", () => {
    expect(TELEGRAM_FILE.test("telegram-900002.jpg")).toBe(true);
    expect(TELEGRAM_FILE.test("03-gasthaus-berlin-eur.jpg")).toBe(false);
  });
});

describe("handleResult", () => {
  it("replies only to the chat that holds the code, and only with its own words", async () => {
    const store = memoryPairingStore();
    await store.createCode("ABC234");
    const sent: [number, string][] = [];
    const dependencies = {
      chatForCode: store.chatForCode,
      reply: async (chatId: number, text: string) => {
        sent.push([chatId, text]);
      },
    };
    const body = {
      code: "ABC234",
      merchant: "Café\nEinstein",
      date: "2026-03-07",
      amount: "2153.90",
      currency: "INR",
      counted: true,
      note: null,
    };
    expect(await handleResult(body, dependencies)).toEqual({ status: 404, body: { ok: false } });
    await store.claimCode("ABC234", 42);
    expect(await handleResult(body, dependencies)).toEqual({ status: 200, body: { ok: true } });
    expect(sent).toEqual([[42, "Read and counted: Café Einstein, 2026-03-07, 2153.90 INR."]]);
    const forged = { ...body, amount: "<b>1</b>" };
    expect(await handleResult(forged, dependencies)).toEqual({ status: 400, body: { ok: false } });
    expect(await handleResult(null, dependencies)).toEqual({ status: 400, body: { ok: false } });
  });
});
