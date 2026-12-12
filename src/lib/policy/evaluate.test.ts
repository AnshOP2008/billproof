import { describe, expect, it } from "vitest";
import { evaluatePolicies, mentionsAny, messagesByReceipt, type PolicyReceipt } from "./evaluate";
import { ALCOHOL_KEYWORDS, policySchema, type PolicyRule } from "./rules";

const mealLimit: PolicyRule = {
  kind: "category_limit",
  id: "meal-limit",
  label: "Meals max ₹800 per person",
  category: "meals",
  maxAmount: "800",
  per: "person",
};
const noAlcohol: PolicyRule = {
  kind: "forbidden_items",
  id: "no-alcohol",
  label: "No alcohol",
  keywords: [...ALCOHOL_KEYWORDS],
};

const dinner: PolicyReceipt = {
  id: "r1",
  category: "meals",
  convertedTotal: "4000.00",
  headcount: 4,
  lineItems: [
    { description: "Schnitzel", amount: "18.50" },
    { description: "Weizen 0,5l", amount: "5.20" },
  ],
};

describe("spending policies (bonus: user-set policies)", () => {
  it("flags a meal over the per-person limit and says by how much", () => {
    const violations = evaluatePolicies([mealLimit], [dinner], "INR");
    expect(violations).toEqual([
      {
        ruleId: "meal-limit",
        receiptId: "r1",
        message: "Meals max ₹800 per person: 1000.00 INR per person, 200.00 over the limit",
      },
    ]);
  });

  it("passes a meal within the limit, other categories, and unconfirmed totals", () => {
    const cheap = { ...dinner, convertedTotal: "3000.00" };
    const taxi = { ...dinner, category: "local_transport" as const };
    const unknown = { ...dinner, convertedTotal: null };
    expect(evaluatePolicies([mealLimit], [cheap, taxi, unknown], "INR")).toEqual([]);
  });

  it("tells a lone diner over a per-person limit to add who was there", () => {
    const alone = { ...dinner, headcount: 1 };
    expect(evaluatePolicies([mealLimit], [alone], "INR")[0]?.message).toBe(
      "Meals max ₹800 per person: 4000.00 INR per person, 3200.00 over the limit (counted as one person: if others ate, add who was there)",
    );
    const perReceipt = { ...mealLimit, per: "receipt" as const, maxAmount: "3500" };
    expect(evaluatePolicies([perReceipt], [alone], "INR")[0]?.message).not.toContain(
      "who was there",
    );
  });

  it("divides a hotel bill by the nights printed on it for a per-night limit", () => {
    const hotelLimit: PolicyRule = {
      ...mealLimit,
      id: "hotel",
      label: "Hotels up to 12000 a night",
      category: "lodging",
      maxAmount: "12000",
      per: "night",
    };
    const hotel: PolicyReceipt = {
      ...dinner,
      category: "lodging",
      convertedTotal: "31476.64",
      headcount: 1,
      nights: 2,
    };
    expect(evaluatePolicies([hotelLimit], [hotel], "INR")[0]?.message).toBe(
      "Hotels up to 12000 a night: 15738.32 INR per night, 3738.32 over the limit",
    );
    expect(evaluatePolicies([hotelLimit], [{ ...hotel, nights: 3 }], "INR")).toEqual([]);
    const noCount: PolicyReceipt = { ...dinner, category: "lodging", convertedTotal: "31476.64" };
    expect(evaluatePolicies([hotelLimit], [noCount], "INR")[0]?.message).toBe(
      "Hotels up to 12000 a night: 31476.64 INR per night, 19476.64 over the limit (no night count found on the receipt: checked as one night)",
    );
  });

  it("adds up a day's spending in the category for a per-day limit", () => {
    const daily: PolicyRule = {
      ...mealLimit,
      id: "day",
      label: "Meals 3000 a day",
      maxAmount: "3000",
      per: "day",
    };
    const meal = (id: string, total: string, date?: string): PolicyReceipt => ({
      ...dinner,
      id,
      convertedTotal: total,
      ...(date === undefined ? {} : { date }),
    });
    const sameDay = [
      meal("b", "800.00", "2026-03-07"),
      meal("l", "1200.00", "2026-03-07"),
      meal("d", "1500.00", "2026-03-07"),
    ];
    const violations = evaluatePolicies([daily], sameDay, "INR");
    expect(violations.map((violation) => violation.receiptId)).toEqual(["b", "l", "d"]);
    expect(violations[0]?.message).toBe(
      "Meals 3000 a day: 3500.00 INR on 2026-03-07, 500.00 over the limit",
    );
    expect(
      evaluatePolicies(
        [daily],
        [meal("b", "800.00", "2026-03-07"), meal("n", "2500.00", "2026-03-08")],
        "INR",
      ),
    ).toEqual([]);
    expect(evaluatePolicies([daily], [meal("u", "3100.00")], "INR")[0]?.message).toBe(
      "Meals 3000 a day: 3100.00 INR per day, 100.00 over the limit (no date yet: checked on its own)",
    );
  });

  it("applies a per-receipt limit to the whole receipt", () => {
    const perReceipt = { ...mealLimit, per: "receipt" as const, maxAmount: "3500" };
    expect(evaluatePolicies([perReceipt], [dinner], "INR")[0]?.message).toContain(
      "4000.00 INR, 500.00 over",
    );
  });

  it("finds alcohol on German and Japanese receipts, naming the line", () => {
    const tokyo: PolicyReceipt = {
      ...dinner,
      id: "r2",
      lineItems: [{ description: "生ビール 中", amount: "600" }],
    };
    const violations = evaluatePolicies([noAlcohol], [dinner, tokyo], "INR");
    expect(violations.map((violation) => violation.message)).toEqual([
      'No alcohol: "Weizen 0,5l"',
      'No alcohol: "生ビール 中"',
    ]);
  });

  it("flags a category that is not allowed at all", () => {
    const rule: PolicyRule = {
      kind: "category_not_allowed",
      id: "no-fun",
      label: "Entertainment is not reimbursed",
      category: "entertainment",
    };
    const show = { ...dinner, category: "entertainment" as const };
    expect(evaluatePolicies([rule], [show, dinner], "INR")).toHaveLength(1);
  });
});

describe("keyword matching", () => {
  it("matches whole words only, so 'gin' does not hit 'ginger' or 'Engine'", () => {
    expect(mentionsAny("Ginger ale", ["gin"])).toBe(false);
    expect(mentionsAny("Gin & tonic", ["gin"])).toBe(true);
    expect(mentionsAny("Hauswein rot", ["wein"])).toBe(false);
    expect(mentionsAny("Wein, rot", ["wein"])).toBe(true);
  });
});

describe("policy schema (AI output is validated before use)", () => {
  it("accepts well-formed rules and rejects invented shapes", () => {
    expect(policySchema.safeParse([mealLimit, noAlcohol]).success).toBe(true);
    expect(policySchema.safeParse([{ ...mealLimit, maxAmount: "-5" }]).success).toBe(false);
    expect(policySchema.safeParse([{ ...mealLimit, category: "snacks" }]).success).toBe(false);
    expect(policySchema.safeParse([{ kind: "vibes", id: "x", label: "x" }]).success).toBe(false);
  });
});

describe("policy flags per receipt (shown on cards and in exports)", () => {
  it("groups every violation message under its receipt, in order", () => {
    const grouped = messagesByReceipt([
      { ruleId: "no-alcohol", receiptId: "r1", message: "No alcohol: beer" },
      { ruleId: "meal-limit", receiptId: "r2", message: "Over the meal limit" },
      { ruleId: "no-alcohol", receiptId: "r1", message: "No alcohol: wine" },
    ]);
    expect(grouped.get("r1")).toEqual(["No alcohol: beer", "No alcohol: wine"]);
    expect(grouped.get("r2")).toEqual(["Over the meal limit"]);
    expect(grouped.get("r3")).toBeUndefined();
  });
});
