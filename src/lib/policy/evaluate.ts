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
  /** The receipt's date, for limits per day. */
  readonly date?: string;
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
  const days = dayTotals(receipts);
  return receipts.flatMap((receipt) =>
    rules.flatMap((rule) => checkRule(rule, receipt, reportCurrency, days)),
  );
}

type Per = Extract<PolicyRule, { kind: "category_limit" }>["per"];

const dayKey = (category: string, date: string) => `${category}|${date}`;

/** Each category's counted spending per date, for limits per day. */
function dayTotals(receipts: readonly PolicyReceipt[]): ReadonlyMap<string, Decimal> {
  const totals = new Map<string, Decimal>();
  for (const { category, date, convertedTotal } of receipts) {
    if (category !== null && date !== undefined && convertedTotal !== null) {
      const key = dayKey(category, date);
      totals.set(key, (totals.get(key) ?? new Decimal(0)).plus(convertedTotal));
    }
  }
  return totals;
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
  days: ReadonlyMap<string, Decimal>,
): PolicyViolation[] {
  const violation = (message: string) => [{ ruleId: rule.id, receiptId: receipt.id, message }];
  switch (rule.kind) {
    case "category_limit": {
      const message = overLimitMessage(rule, receipt, reportCurrency, days);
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
  days: ReadonlyMap<string, Decimal>,
): string | null {
  if (receipt.category !== rule.category || receipt.convertedTotal === null) {
    return null;
  }
  const own = new Decimal(receipt.convertedTotal);
  const spent =
    rule.per === "day" && receipt.date !== undefined
      ? (days.get(dayKey(rule.category, receipt.date)) ?? own)
      : own.dividedBy(divisor(rule.per, receipt));
  const limit = new Decimal(rule.maxAmount);
  if (spent.lte(limit)) {
    return null;
  }
  const unit = unitText(rule.per, receipt);
  const over = toMoneyString(spent.minus(limit), reportCurrency);
  return `${rule.label}: ${toMoneyString(spent, reportCurrency)} ${reportCurrency}${unit}, ${over} over the limit${assumption(rule.per, receipt)}`;
}

function unitText(per: Per, receipt: PolicyReceipt): string {
  if (per === "receipt") {
    return "";
  }
  return per === "day" && receipt.date !== undefined ? ` on ${receipt.date}` : ` per ${per}`;
}

function divisor(per: Per, receipt: PolicyReceipt): number {
  if (per === "person") {
    return Math.max(1, receipt.headcount);
  }
  return per === "night" ? (receipt.nights ?? 1) : 1;
}

/** Says when the divisor was assumed, and what fixes it. */
function assumption(per: Per, receipt: PolicyReceipt): string {
  if (per === "person" && receipt.headcount <= 1) {
    return " (counted as one person: if others ate, add who was there)";
  }
  if (per === "night" && receipt.nights === undefined) {
    return " (no night count found on the receipt: checked as one night)";
  }
  if (per === "day" && receipt.date === undefined) {
    return " (no date yet: checked on its own)";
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
