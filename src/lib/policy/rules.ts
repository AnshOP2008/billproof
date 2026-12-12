/**
 * Spending policies as structured rules. The AI turns plain words ("meals max ₹800 a head,
 * no alcohol") into these objects; the zod schema decides what is accepted, and only code
 * runs the rules.
 */
import { z } from "zod";
import { parseAmount } from "../money/money";
import { CATEGORIES } from "../receipt/types";

const amountText = z
  .string()
  .refine((value) => parseAmount(value)?.isPositive() === true, "Must be a positive amount");

export const policyRuleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("category_limit"),
    id: z.string().min(1),
    label: z.string().min(1).max(120),
    category: z.enum(CATEGORIES),
    /** In the report currency. */
    maxAmount: amountText,
    per: z.enum(["receipt", "person", "night", "day"]),
  }),
  z.object({
    kind: z.literal("forbidden_items"),
    id: z.string().min(1),
    label: z.string().min(1).max(120),
    keywords: z.array(z.string().min(1).max(40)).min(1).max(60),
  }),
  z.object({
    kind: z.literal("category_not_allowed"),
    id: z.string().min(1),
    label: z.string().min(1).max(120),
    category: z.enum(CATEGORIES),
  }),
]);

export type PolicyRule = z.infer<typeof policyRuleSchema>;

export const policySchema = z.array(policyRuleSchema).max(20);

/** Words for alcoholic drinks in the languages of the sample trip (English, German, Japanese). */
export const ALCOHOL_KEYWORDS: readonly string[] = [
  "alcohol",
  "beer",
  "wine",
  "whisky",
  "whiskey",
  "vodka",
  "gin",
  "rum",
  "cocktail",
  "champagne",
  "prosecco",
  "bier",
  "pils",
  "weizen",
  "wein",
  "sekt",
  "sake",
  "highball",
  "ビール",
  "生ビール",
  "ハイボール",
  "日本酒",
  "酒",
  "ワイン",
];
