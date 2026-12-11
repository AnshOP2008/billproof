import { describe, expect, it } from "vitest";
import { buildReport, rateKey } from "../pipeline/build-report";
import { readRecord } from "../pipeline/fixtures";
import { evaluatePolicies } from "./evaluate";
import { policyReceiptsFrom } from "./inputs";

const RATES = new Map([
  [
    rateKey("EUR", "INR", "2026-03-07"),
    { base: "EUR", quote: "INR", date: "2026-03-07", rate: "100" },
  ],
]);

describe("policy inputs from the report", () => {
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
});
