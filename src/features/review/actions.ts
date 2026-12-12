/**
 * Everything a person can change while reviewing. Each change is one IndexedDB transaction on
 * the latest stored record, so it never overwrites what the agent saved a moment earlier.
 */
import { DEFAULT_REPORT_CURRENCY } from "@/lib/money/currencies";
import {
  validateCorrection,
  withConfirmation,
  withCorrection,
  type ReceiptRecord,
} from "@/lib/pipeline/record";
import type { ReviewedField } from "@/lib/receipt/types";
import { declaredRecord, type DeclaredInput } from "@/lib/pipeline/declared";
import { validateSplit } from "@/lib/settle/people";
import { localIsoDate } from "@/lib/shared/dates";
import type { Result } from "@/lib/shared/result";
import { db } from "@/features/intake/db";
import { rememberCategory } from "@/features/intake/category-memory";
import { enqueueReceipts } from "@/features/intake/queue";

const CURRENCY_KEY = "reportCurrency";

async function updateRecord(id: string, change: (record: ReceiptRecord) => ReceiptRecord) {
  await db.transaction("rw", db.receipts, async () => {
    const record = await db.receipts.get(id);
    if (record !== undefined) {
      await db.receipts.put(change(record));
    }
  });
}

export async function correctField(
  id: string,
  field: ReviewedField,
  text: string,
): Promise<Result<string>> {
  const checked = validateCorrection(field, text, localIsoDate(new Date()));
  if (checked.ok) {
    await updateRecord(id, (record) => withCorrection(record, field, checked.value));
    const record = field === "category" ? await db.receipts.get(id) : undefined;
    if (record !== undefined) {
      await rememberCategory(record, checked.value);
    }
  }
  return checked;
}

export async function confirmField(id: string, field: ReviewedField): Promise<void> {
  await updateRecord(id, (record) => withConfirmation(record, field));
}

export async function keepDespiteDuplicate(id: string): Promise<void> {
  await updateRecord(id, (record) => ({ ...record, keepDespiteDuplicate: true }));
}

export async function removeReceipt(id: string): Promise<void> {
  await db.transaction("rw", db.receipts, db.images, async () => {
    await db.receipts.delete(id);
    await db.images.delete(id);
  });
}

/** Clears the agent's steps after the quality check and runs the receipt again. */
export async function retryReceipt(id: string, reportCurrency: string): Promise<void> {
  await updateRecord(id, (record) => ({
    ...record,
    steps: record.steps.filter((step) => step.id === "quality"),
  }));
  enqueueReceipts([id], reportCurrency);
}

/** Saves who paid and who shares a receipt, after checking the names. */
export async function setSplit(
  id: string,
  paidByText: string,
  sharedByText: string,
): Promise<Result<unknown>> {
  const split = validateSplit(paidByText, sharedByText);
  if (split.ok) {
    await updateRecord(id, (record) => ({ ...record, ...split.value }));
  }
  return split;
}

export async function readReportCurrency(): Promise<string> {
  const stored = await db.settings.get(CURRENCY_KEY);
  return stored?.value ?? DEFAULT_REPORT_CURRENCY;
}

export async function setReportCurrency(code: string): Promise<void> {
  await db.settings.put({ key: CURRENCY_KEY, value: code });
}

/** Adds an expense whose receipt was lost; returns why it was refused, if it was. */
export async function addDeclaredExpense(input: DeclaredInput): Promise<Result<string>> {
  const result = declaredRecord(crypto.randomUUID(), input, new Date());
  if (!result.ok) {
    return result;
  }
  await db.receipts.put(result.value);
  return { ok: true, value: result.value.id };
}
