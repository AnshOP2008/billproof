import { describe, expect, it } from "vitest";
import { buildReport } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import { billableByClient, billableLine, parseClient } from "./billable";
import { buildCsv } from "./csv";

const at = (merchant: string) => ({ merchant: { text: merchant, legibility: "clear" as const } });

describe("billable to a client", () => {
  it("adds counted receipts per client, in exact decimals, clients in order", () => {
    const records = [
      readRecord("a", at("Café Adler"), { billableTo: "Zeta Ltd" }),
      readRecord("b", at("Café Blau"), { billableTo: "Acme GmbH" }),
      readRecord("c", at("Café Central"), { billableTo: "Acme GmbH" }),
      readRecord("d", at("Café Dom")),
    ];
    const report = buildReport(records, new Map(), "EUR");
    expect(report.rows.every((row) => row.counted)).toBe(true);
    const totals = billableByClient(report.rows, "EUR");
    expect(totals).toEqual([
      { client: "Acme GmbH", amount: "47.60", receipts: 2 },
      { client: "Zeta Ltd", amount: "23.80", receipts: 1 },
    ]);
    expect(totals.map((total) => billableLine(total, "EUR"))).toEqual([
      "Bill to Acme GmbH: 47.60 EUR (2 receipts)",
      "Bill to Zeta Ltd: 23.80 EUR (1 receipt)",
    ]);
    const csv = buildCsv(report.rows, report.totals);
    expect(csv.split("\n")[0]).toContain("Billable to");
    expect(csv).toContain("Acme GmbH");
  });

  it("leaves out a receipt that is not counted yet", () => {
    const same = [
      readRecord("a", {}, { billableTo: "Acme GmbH" }),
      readRecord("b", {}, { billableTo: "Acme GmbH" }),
    ];
    const report = buildReport(same, new Map(), "EUR");
    expect(report.rows.filter((row) => row.counted)).toHaveLength(1);
    expect(billableByClient(report.rows, "EUR")).toEqual([
      { client: "Acme GmbH", amount: "23.80", receipts: 1 },
    ]);
  });

  it("tidies a typed client name, clears on empty text and refuses a very long one", () => {
    expect(parseClient("  Acme   GmbH ")).toEqual({ ok: true, value: "Acme GmbH" });
    expect(parseClient("   ")).toEqual({ ok: true, value: null });
    expect(parseClient("x".repeat(61)).ok).toBe(false);
  });
});
