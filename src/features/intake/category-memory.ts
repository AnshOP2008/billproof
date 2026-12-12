/** The category memory, kept in this browser's settings and re-validated on every read. */
import { effectiveField, withRememberedCategory, type ReceiptRecord } from "@/lib/pipeline/record";
import { parseMemory, recall, remember, type CategoryMemory } from "@/lib/receipt/memory";
import { validCategory } from "@/lib/extract/normalise";
import { db } from "./db";

const MEMORY_KEY = "categoryMemory";

async function readMemory(): Promise<CategoryMemory> {
  const stored = await db.settings.get(MEMORY_KEY);
  if (stored === undefined) {
    return {};
  }
  try {
    return parseMemory(JSON.parse(stored.value));
  } catch {
    return {};
  }
}

/** Called when a person files a receipt under a category by hand. */
export async function rememberCategory(record: ReceiptRecord, categoryText: string): Promise<void> {
  const merchant = effectiveField(record, "merchant").value;
  const category = validCategory(categoryText);
  if (merchant === null || category === null) {
    return;
  }
  const memory = remember(await readMemory(), merchant, category);
  await db.settings.put({ key: MEMORY_KEY, value: JSON.stringify(memory) });
}

/** After a read: applies the merchant's remembered category if it differs from the reading. */
export async function applyRememberedCategory(id: string): Promise<string | null> {
  const memory = await readMemory();
  return db.transaction("rw", db.receipts, async () => {
    const latest = await db.receipts.get(id);
    if (latest === undefined) {
      return null;
    }
    const category = recall(memory, effectiveField(latest, "merchant").value);
    if (category === null || category === latest.read?.fields.category.value) {
      return null;
    }
    await db.receipts.put(withRememberedCategory(latest, category));
    return category;
  });
}
