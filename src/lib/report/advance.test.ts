import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { advanceLine, advanceSettlement, EMPTY_DETAILS, parseDetails } from "./details";

describe("cash advance", () => {
  it("says the company owes the rest when the trip cost more than the advance", () => {
    const settlement = advanceSettlement("43528.11", "20000", "INR");
    expect(settlement).toEqual({
      advance: "20000.00",
      balance: "23528.11",
      direction: "company-owes",
    });
    if (settlement === null) return;
    expect(advanceLine(settlement, "INR")).toBe(
      "Advance received: 20000.00 INR. The company owes you 23528.11 INR.",
    );
  });

  it("says what to return when less was spent, and when it is exactly even", () => {
    const back = advanceSettlement("180.40", "250", "EUR");
    expect(back).toMatchObject({ balance: "69.60", direction: "return" });
    if (back === null) return;
    expect(advanceLine(back, "EUR")).toBe(
      "Advance received: 250.00 EUR. You return 69.60 EUR to the company.",
    );
    const even = advanceSettlement("250.00", "250", "EUR");
    expect(even).toMatchObject({ balance: "0.00", direction: "settled" });
    if (even === null) return;
    expect(advanceLine(even, "EUR")).toContain("nothing to pay either way");
    expect(advanceSettlement("5000", "3000", "JPY")).toMatchObject({ balance: "2000" });
  });

  it("is off when no advance or a zero advance is typed", () => {
    expect(advanceSettlement("100", "", "USD")).toBeNull();
    expect(advanceSettlement("100", "0", "USD")).toBeNull();
  });

  it("is read from stored details, blank when missing or broken", () => {
    expect(parseDetails({ ...EMPTY_DETAILS, advance: "20,000.00" }).advance).toBe("20000");
    expect(parseDetails({ ...EMPTY_DETAILS, advance: "lots" }).advance).toBe("");
    const older: Record<string, string> = { ...EMPTY_DETAILS };
    delete older["advance"];
    expect(parseDetails(older).advance).toBe("");
  });

  it("always balances: advance plus what the company owes, or minus what is returned, is the total", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: 1, max: 10_000_000 }),
        (totalCents, advanceCents) => {
          const total = (totalCents / 100).toFixed(2);
          const advance = (advanceCents / 100).toFixed(2);
          const settlement = advanceSettlement(total, advance, "USD");
          expect(settlement).not.toBeNull();
          if (settlement === null) return;
          const balance = Math.round(Number(settlement.balance) * 100);
          const signed = settlement.direction === "return" ? -balance : balance;
          expect(advanceCents + signed).toBe(totalCents);
          expect(settlement.direction === "settled").toBe(totalCents === advanceCents);
        },
      ),
    );
  });
});
