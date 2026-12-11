/** A readable German restaurant receipt as a model would return it. Shared by tests. */
import type { Extraction } from "./schema";

export function germanReceipt(overrides: Partial<Extraction> = {}): Extraction {
  return {
    isReceipt: true,
    merchant: { text: "Café Einstein", legibility: "clear" },
    date: { text: "2026-03-07", legibility: "clear" },
    printedDate: "07.03.2026",
    currency: { text: "EUR", legibility: "clear" },
    total: { text: "23,80", legibility: "clear" },
    tax: { text: "3,80", legibility: "partial" },
    subtotal: "20,00",
    tip: null,
    discount: null,
    category: { text: "meals", legibility: "clear" },
    language: "German",
    lineItems: [
      { description: "Schnitzel", quantity: "1", unitPrice: "14,50", amount: "14,50" },
      { description: "Apfelschorle", quantity: "1", unitPrice: "5,50", amount: "5,50" },
    ],
    ...overrides,
  };
}
