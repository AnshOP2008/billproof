/** A small trip's report rows for Q&A tests. */
import type { AskRow } from "./api";

export function askRow(id: string, overrides: Partial<AskRow> = {}): AskRow {
  return {
    id,
    merchant: "Café Einstein",
    date: "2026-03-07",
    category: "meals",
    amount: "2126.80",
    originalAmount: "20.00",
    originalCurrency: "EUR",
    counted: true,
    paidBy: null,
    ...overrides,
  };
}

export const TRIP: readonly AskRow[] = [
  askRow("cafe"),
  askRow("train", {
    merchant: "Deutsche Bahn",
    date: "2026-03-08",
    category: "travel",
    amount: "8507.20",
    originalAmount: "80.00",
    paidBy: "Asha",
  }),
  askRow("hotel", {
    merchant: "Hotel Adlon",
    date: "2026-03-09",
    category: "lodging",
    amount: "15951.00",
    originalAmount: "150.00",
    paidBy: "Ravi",
  }),
  askRow("lunch", { merchant: "Curry 36", date: "2026-03-09", amount: "1063.40", paidBy: "Asha" }),
  askRow("blurry", { merchant: null, date: null, category: null, amount: null, counted: false }),
];
