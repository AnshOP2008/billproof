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
import { validateCharged } from "@/lib/pipeline/charged";
import { declaredRecord, type DeclaredInput } from "@/lib/pipeline/declared";
import { parseAttendees } from "@/lib/receipt/attendees";
import { parseClient } from "@/lib/report/billable";
import { mileageRecord, type MileageInput } from "@/lib/pipeline/mileage";
import { perDiemRecord, type PerDiemInput } from "@/lib/pipeline/per-diem";
import { validateSplit } from "@/lib/settle/people";
import { localIsoDate } from "@/lib/shared/dates";
import type { Result } from "@/lib/shared/result";
import { db } from "@/features/intake/db";
import { rememberCategory } from "@/features/intake/category-memory";
import { enqueueReceipts } from "@/features/intake/queue";
import { FIELD_LABELS } from "@/lib/pipeline/issues";
import { receiptTitle } from "@/lib/pipeline/continuation";
import { rememberForUndo } from "./undo";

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
    const before = await db.receipts.get(id);
    await updateRecord(id, (record) => withCorrection(record, field, checked.value));
    if (before !== undefined) {
      rememberForUndo(`${FIELD_LABELS[field]} corrected on ${receiptTitle(before)}`, {
        record: before,
      });
    }
    const record = field === "category" ? await db.receipts.get(id) : undefined;
    if (record !== undefined) {
      await rememberCategory(record, checked.value);
    }
  }
  return checked;
}

/** Saves who was at a meal or event; an empty list clears it. */
export async function setAttendees(id: string, text: string): Promise<Result<unknown>> {
  const parsed = parseAttendees(text);
  if (parsed.ok) {
    await updateRecord(id, (record) => {
      const next = { ...record };
      delete next.attendees;
      return parsed.value.length === 0 ? next : { ...next, attendees: parsed.value };
    });
  }
  return parsed;
}

/** Marks the receipt as billed on to a client; empty text clears the mark. */
export async function setBillable(id: string, text: string): Promise<Result<string | null>> {
  const parsed = parseClient(text);
  if (parsed.ok) {
    const client = parsed.value;
    await updateRecord(id, (record) => {
      const next = { ...record };
      delete next.billableTo;
      return client === null ? next : { ...next, billableTo: client };
    });
  }
  return parsed;
}

/** Uses the amount from the person's bank statement for this receipt, in the report currency. */
export async function setCharged(
  id: string,
  text: string,
  reportCurrency: string,
): Promise<Result<unknown>> {
  const checked = validateCharged(text, reportCurrency);
  if (checked.ok) {
    await updateRecord(id, (record) => ({ ...record, charged: checked.value }));
  }
  return checked;
}

/** Goes back to the ECB rate for this receipt. */
export async function clearCharged(id: string): Promise<void> {
  await updateRecord(id, (record) => {
    const next = { ...record };
    delete next.charged;
    return next;
  });
}

export async function confirmField(id: string, field: ReviewedField): Promise<void> {
  await updateRecord(id, (record) => withConfirmation(record, field));
}

export async function keepDespiteDuplicate(id: string): Promise<void> {
  await updateRecord(id, (record) => ({ ...record, keepDespiteDuplicate: true }));
}

export async function removeReceipt(id: string): Promise<void> {
  const [record, image] = await db.transaction("rw", db.receipts, db.images, async () => {
    const removed = await Promise.all([db.receipts.get(id), db.images.get(id)]);
    await db.receipts.delete(id);
    await db.images.delete(id);
    return removed;
  });
  if (record !== undefined) {
    const label = `Removed ${receiptTitle(record)}`;
    rememberForUndo(label, image === undefined ? { record } : { record, image });
  }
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

/** Adds a mileage entry; its total is distance × rate, worked out in code. */
export async function addMileage(input: MileageInput): Promise<Result<string>> {
  const result = mileageRecord(crypto.randomUUID(), input, new Date());
  if (!result.ok) {
    return result;
  }
  await db.receipts.put(result.value);
  return { ok: true, value: result.value.id };
}

/** Adds a per diem; its total is days × daily rate, worked out in code. */
export async function addPerDiem(input: PerDiemInput): Promise<Result<string>> {
  const result = perDiemRecord(crypto.randomUUID(), input, new Date());
  if (!result.ok) {
    return result;
  }
  await db.receipts.put(result.value);
  return { ok: true, value: result.value.id };
}
