/**
 * What the model returns for a policy written in plain words, and how it becomes rules. The
 * model never invents ids, and "alcohol" is widened to the drink words in every sample language.
 */
import { z } from "zod";
import { CATEGORIES, CATEGORY_LABELS } from "../receipt/types";
import { ALCOHOL_KEYWORDS, policySchema, type PolicyRule } from "./rules";

export const MAX_POLICY_TEXT = 600;

export const POLICY_INSTRUCTIONS = [
  "Turn the company's expense policy into rules. Use only these kinds:",
  "category_limit (a maximum amount for one category: per receipt, per person, per night for lodging, or per day for everything in that category on one date),",
  "forbidden_items (words that must not appear on a receipt's line items, e.g. alcohol),",
  "category_not_allowed (a category that is never reimbursed).",
  "Amounts are in the report currency given; write them as plain numbers.",
  "Give each rule a short label in plain words. Ignore anything that is not one of these kinds.",
].join(" ");

const draftRuleSchema = z.object({
  kind: z.enum(["category_limit", "forbidden_items", "category_not_allowed"]),
  label: z.string(),
  category: z.enum(CATEGORIES).nullable(),
  maxAmount: z.string().nullable(),
  per: z.enum(["receipt", "person", "night", "day"]).nullable(),
  keywords: z.array(z.string()).nullable(),
});

export const policyDraftSchema = z.object({ rules: z.array(draftRuleSchema) });
export type PolicyDraft = z.infer<typeof policyDraftSchema>;

function widenKeywords(keywords: readonly string[]): string[] {
  const lowered = keywords.map((word) => word.trim().toLowerCase()).filter((word) => word !== "");
  const aboutAlcohol = lowered.some((word) => ALCOHOL_KEYWORDS.includes(word) || word === "liquor");
  return [...new Set(aboutAlcohol ? [...lowered, ...ALCOHOL_KEYWORDS] : lowered)];
}

/** Keeps every draft rule that passes the real schema; the rest are reported, never guessed. */
export function rulesFromDraft(draft: PolicyDraft): { rules: PolicyRule[]; rejected: string[] } {
  const rules: PolicyRule[] = [];
  const rejected: string[] = [];
  draft.rules.forEach((rule, index) => {
    const candidate = {
      id: `rule-${index + 1}`,
      kind: rule.kind,
      label: rule.label.trim().slice(0, 120),
      ...(rule.category === null ? {} : { category: rule.category }),
      ...(rule.maxAmount === null ? {} : { maxAmount: rule.maxAmount }),
      per: rule.per ?? "receipt",
      keywords: widenKeywords(rule.keywords ?? []),
    };
    const parsed = policySchema.element.safeParse(candidate);
    if (parsed.success) {
      rules.push(parsed.data);
    } else {
      rejected.push(rule.label || rule.kind);
    }
  });
  return { rules, rejected };
}

/** What the code will enforce, in words, so nobody has to trust the model's label. */
export function describeRule(rule: PolicyRule, currency: string): string {
  switch (rule.kind) {
    case "category_limit":
      return `${CATEGORY_LABELS[rule.category]}: at most ${rule.maxAmount} ${currency} per ${rule.per}`;
    case "category_not_allowed":
      return `${CATEGORY_LABELS[rule.category]}: never reimbursed`;
    case "forbidden_items": {
      const extra = rule.keywords.length - 4;
      const more = extra > 0 ? ` and ${extra} more` : "";
      return `Flag items mentioning: ${rule.keywords.slice(0, 4).join(", ")}${more}`;
    }
  }
}
