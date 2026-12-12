/**
 * Category memory: when a person files a merchant under a category by hand, the next receipt
 * from the same merchant gets that category, labelled as remembered. The AI's mistake is fixed
 * once, not every month. Keys are normalised merchant names; the memory is bounded.
 */
import { z } from "zod";
import { normaliseMerchant } from "./duplicates";
import { CATEGORIES, type Category } from "./types";

export type CategoryMemory = Readonly<Record<string, Category>>;

export const MAX_REMEMBERED = 200;

const memorySchema = z.record(z.string(), z.enum(CATEGORIES));

export function parseMemory(value: unknown): CategoryMemory {
  const parsed = memorySchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

/** The memory with this merchant's category set; the oldest entries go first when full. */
export function remember(
  memory: CategoryMemory,
  merchant: string,
  category: Category,
): CategoryMemory {
  const key = normaliseMerchant(merchant);
  if (key === "") {
    return memory;
  }
  const entries = Object.entries(memory).filter(([existing]) => existing !== key);
  entries.push([key, category]);
  return Object.fromEntries(entries.slice(-MAX_REMEMBERED));
}

export function recall(memory: CategoryMemory, merchant: string | null): Category | null {
  if (merchant === null) {
    return null;
  }
  return memory[normaliseMerchant(merchant)] ?? null;
}
