import { describe, expect, it } from "vitest";
import { describeRule, rulesFromDraft } from "./draft";
import { ALCOHOL_KEYWORDS } from "./rules";

const blank = { category: null, maxAmount: null, per: null, keywords: null };

describe("rules from the model's draft", () => {
  it("accepts valid rules, assigns ids and widens alcohol to every language", () => {
    const { rules, rejected } = rulesFromDraft({
      rules: [
        {
          ...blank,
          kind: "category_limit",
          label: "Meals up to 800 a head",
          category: "meals",
          maxAmount: "800",
          per: "person",
        },
        { ...blank, kind: "forbidden_items", label: "No alcohol", keywords: ["Alcohol", "beer"] },
        {
          ...blank,
          kind: "category_not_allowed",
          label: "No entertainment",
          category: "entertainment",
        },
        { ...blank, kind: "forbidden_items", label: "No cigarettes", keywords: ["cigarettes"] },
      ],
    });
    expect(rejected).toEqual([]);
    expect(rules[0]).toEqual({
      id: "rule-1",
      kind: "category_limit",
      label: "Meals up to 800 a head",
      category: "meals",
      maxAmount: "800",
      per: "person",
    });
    expect(rules[1]).toMatchObject({ id: "rule-2", kind: "forbidden_items" });
    expect(rules[1]?.kind === "forbidden_items" && rules[1].keywords).toEqual(
      expect.arrayContaining([...ALCOHOL_KEYWORDS]),
    );
    expect(rules[3]?.kind === "forbidden_items" && rules[3].keywords).toEqual(["cigarettes"]);
  });

  it("rejects rules missing what their kind needs, instead of guessing", () => {
    const { rules, rejected } = rulesFromDraft({
      rules: [
        {
          ...blank,
          kind: "category_limit",
          label: "Taxis capped",
          category: "local_transport",
          maxAmount: "-5",
        },
        { ...blank, kind: "category_not_allowed", label: "", category: null },
        { ...blank, kind: "forbidden_items", label: "Nothing", keywords: [" "] },
      ],
    });
    expect(rules).toEqual([]);
    expect(rejected).toEqual(["Taxis capped", "category_not_allowed", "Nothing"]);
  });
});

describe("rule descriptions", () => {
  it("says what the code checks, independent of the model's label", () => {
    const { rules } = rulesFromDraft({
      rules: [
        {
          ...blank,
          kind: "category_limit",
          label: "x",
          category: "meals",
          maxAmount: "800",
          per: "person",
        },
        { ...blank, kind: "category_not_allowed", label: "y", category: "entertainment" },
        { ...blank, kind: "forbidden_items", label: "z", keywords: ["beer"] },
        { ...blank, kind: "forbidden_items", label: "w", keywords: ["cigarettes"] },
      ],
    });
    const words = rules.map((rule) => describeRule(rule, "INR"));
    expect(words[0]).toBe("Meals: at most 800 INR per person");
    expect(words[1]).toMatch(/never reimbursed$/);
    expect(words[2]).toMatch(/more$/);
    expect(words[3]).toBe("Flag items mentioning: cigarettes");
  });
});
