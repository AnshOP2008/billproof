import { describe, expect, it } from "vitest";
import { buildReport, rateKey } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import { perDiemRecord } from "../pipeline/per-diem";
import { evaluatePolicies } from "./evaluate";
import { policyReceiptsFrom } from "./inputs";

const RATES = new Map([
  [
    rateKey("EUR", "INR", "2026-03-07"),
    { base: "EUR", quote: "INR", date: "2026-03-07", rate: "100" },
  ],
]);

describe("policy inputs from the report", () => {
  it("counts the people at a meal when more attended than share the cost", () => {
    const dinner = { ...readRecord("d"), attendees: ["Asha", "Priya (Acme)", "Ken (Acme)"] };
    const report = buildReport([dinner], RATES, "INR");
    expect(policyReceiptsFrom([dinner], report.rows)[0]?.headcount).toBe(3);
  });

  it("reads the nights a hotel bill is for from its line items", () => {
    const hotel = readRecord("h", {
      lineItems: [
        {
          description: "2 Nächte Doppelzimmer",
          quantity: "2",
          unitPrice: "132,00",
          amount: "264,00",
        },
      ],
    });
    const plain = readRecord("p");
    const report = buildReport([hotel, plain], RATES, "INR");
    const byId = new Map(policyReceiptsFrom([hotel, plain], report.rows).map((r) => [r.id, r]));
    expect(byId.get("h")?.nights).toBe(2);
    expect(byId.get("p")?.nights).toBeUndefined();
    expect(byId.get("h")?.date).toBe("2026-03-07");
  });

  it("uses the converted amount per head and the receipt's line items", () => {
    const shared = readRecord("a", {}, { paidBy: "Asha", sharedBy: ["Asha", "Ravi"] });
    const doubtful = readRecord("b", { total: { text: "23,80", legibility: "unreadable" } });
    const report = buildReport([shared, doubtful], RATES, "INR");
    const receipts = policyReceiptsFrom([shared, doubtful], report.rows);
    expect(receipts[0]).toMatchObject({
      convertedTotal: "2380.00",
      headcount: 2,
      category: "meals",
    });
    expect(receipts[0]?.lineItems.length).toBeGreaterThan(0);
    expect(receipts[1]).toMatchObject({ convertedTotal: null, headcount: 1 });
    const violations = evaluatePolicies(
      [
        {
          id: "r",
          kind: "category_limit",
          label: "Meals",
          category: "meals",
          maxAmount: "1000",
          per: "person",
        },
      ],
      receipts,
      "INR",
    );
    expect(violations.map((violation) => violation.receiptId)).toEqual(["a"]);
    expect(policyReceiptsFrom([], report.rows)[0]).toMatchObject({ headcount: 1, lineItems: [] });
  });

  it("leaves a per diem out, so a daily meal limit does not read it as one day's meals", () => {
    const perDiem = perDiemRecord(
      "pd",
      { place: "Pune", first: "2026-03-02", last: "2026-03-04", rate: "1500", currency: "INR" },
      new Date("2026-12-12T10:00:00Z"),
    );
    expect(perDiem.ok).toBe(true);
    if (!perDiem.ok) return;
    const report = buildReport([perDiem.value], RATES, "INR");
    expect(report.rows).toHaveLength(1);
    expect(policyReceiptsFrom([perDiem.value], report.rows)).toEqual([]);
  });
});
