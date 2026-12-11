/** The receipt domain: what the AI reads, what code derives, and what the user confirms. */

export const CATEGORIES = [
  "travel",
  "local_transport",
  "lodging",
  "meals",
  "entertainment",
  "office",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  travel: "Travel (flights, trains)",
  local_transport: "Local transport",
  lodging: "Lodging",
  meals: "Meals",
  entertainment: "Entertainment",
  office: "Office and supplies",
  other: "Other",
};

/** How clearly the model says it could see a field. */
export type Legibility = "clear" | "partial" | "unreadable";

export type ConfidenceLevel = "high" | "medium" | "low";

/** Fields that carry a per-field confidence and can be corrected by hand. */
export const REVIEWED_FIELDS = [
  "merchant",
  "date",
  "currency",
  "total",
  "tax",
  "category",
] as const;
export type ReviewedField = (typeof REVIEWED_FIELDS)[number];

export interface LineItem {
  readonly description: string;
  readonly quantity: string | null;
  readonly unitPrice: string | null;
  /** Line amount as an exact decimal string. */
  readonly amount: string | null;
}

/** Builds a value for every reviewed field; the compiler checks that none is missing. */
export function mapReviewedFields<T>(build: (field: ReviewedField) => T): Record<ReviewedField, T> {
  return {
    merchant: build("merchant"),
    date: build("date"),
    currency: build("currency"),
    total: build("total"),
    tax: build("tax"),
    category: build("category"),
  };
}
