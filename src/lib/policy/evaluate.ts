/** Runs structured policy rules against receipts. Pure code: no model is involved here. */
import Decimal from "decimal.js";
import { toMoneyString } from "../money/money";
import type { Category } from "../receipt/types";
import type { PolicyRule } from "./rules";

export interface PolicyReceipt {
  readonly id: string;
  readonly category: Category | null;
  /** Total already converted to the report currency; null while unknown or unconfirmed. */
  readonly convertedTotal: string | null;
  /** How many people the receipt was for (at least 1). */
  readonly headcount: number;
  /** Nights printed on a lodging receipt; absent when no line says. */
  readonly nights?: number;
  readonly lineItems: readonly { readonly description: string; readonly amount: string | null }[];
}

export interface PolicyViolation {
  readonly ruleId: string;
  readonly receiptId: string;
  readonly message: string;
}

export function evaluatePolicies(
  rules: readonly PolicyRule[],
  receipts: readonly PolicyReceipt[],
  reportCurrency: string,
): PolicyViolation[] {
  return receipts.flatMap((receipt) =>
    rules.flatMap((rule) => checkRule(rule, receipt, reportCurrency)),
  );
}

/** Each receipt's violation messages, for the receipt cards and the exports. */
export function messagesByReceipt(
  violations: readonly PolicyViolation[],
): ReadonlyMap<string, readonly string[]> {
  const grouped = new Map<string, string[]>();
  for (const violation of violations) {
    grouped.set(violation.receiptId, [
      ...(grouped.get(violation.receiptId) ?? []),
      violation.message,
    ]);
  }
  return grouped;
}

function checkRule(
  rule: PolicyRule,
  receipt: PolicyReceipt,
  reportCurrency: string,
): PolicyViolation[] {
  const violation = (message: string) => [{ ruleId: rule.id, receiptId: receipt.id, message }];
  switch (rule.kind) {
    case "category_limit": {
      const message = overLimitMessage(rule, receipt, reportCurrency);
      return message === null ? [] : violation(message);
    }
    case "category_not_allowed":
      return receipt.category === rule.category ? violation(`${rule.label}`) : [];
    case "forbidden_items":
      return receipt.lineItems
        .filter((item) => mentionsAny(item.description, rule.keywords))
        .flatMap((item) => violation(`${rule.label}: "${item.description}"`));
  }
}

function overLimitMessage(
  rule: Extract<PolicyRule, { kind: "category_limit" }>,
  receipt: PolicyReceipt,
  reportCurrency: string,
): string | null {
  if (receipt.category !== rule.category || receipt.convertedTotal === null) {
    return null;
  }
  const spent = new Decimal(receipt.convertedTotal).dividedBy(divisor(rule.per, receipt));
  const limit = new Decimal(rule.maxAmount);
  if (spent.lte(limit)) {
    return null;
  }
  const unit = rule.per === "receipt" ? "" : ` per ${rule.per}`;
  const over = toMoneyString(spent.minus(limit), reportCurrency);
  return `${rule.label}: ${toMoneyString(spent, reportCurrency)} ${reportCurrency}${unit}, ${over} over the limit${assumption(rule.per, receipt)}`;
}

function divisor(per: "receipt" | "person" | "night", receipt: PolicyReceipt): number {
  if (per === "person") {
    return Math.max(1, receipt.headcount);
  }
  return per === "night" ? (receipt.nights ?? 1) : 1;
}

/** Says when the divisor was assumed, and what fixes it. */
function assumption(per: "receipt" | "person" | "night", receipt: PolicyReceipt): string {
  if (per === "person" && receipt.headcount <= 1) {
    return " (counted as one person: if others ate, add who was there)";
  }
  if (per === "night" && receipt.nights === undefined) {
    return " (no night count found on the receipt: checked as one night)";
  }
  return "";
}

/** Whole-word match for Latin scripts; substring match for scripts written without spaces. */
export function mentionsAny(text: string, keywords: readonly string[]): boolean {
  const lowered = text.toLowerCase();
  return keywords.some((keyword) => {
    const word = keyword.toLowerCase();
    if (!/^[\p{Script=Latin}\d\s-]+$/u.test(word)) {
      return lowered.includes(word);
    }
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}])${escaped}($|[^\\p{L}])`, "u").test(lowered);
  });
}
