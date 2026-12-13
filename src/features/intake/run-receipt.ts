/**
 * The agent for one receipt: each step is logged on the record as it runs, so the review table
 * can show exactly what happened (read by which model, what the checks found, which rate).
 */
import { PROVIDER_LABELS } from "@/lib/extract/api";
import { normaliseExtraction, type ReadReceipt } from "@/lib/extract/normalise";
import { describeRateDate } from "@/lib/fx/frankfurter";
import { checkedValue, withStep, type ReceiptRecord, type StepLog } from "@/lib/pipeline/record";
import { localIsoDate } from "@/lib/shared/dates";
import { needsSecondRead, verifyReading, type Verification } from "@/lib/pipeline/verify";
import { applyRememberedCategory } from "./category-memory";
import { db } from "./db";
import { requestExtraction } from "./extract-client";
import { readTextWithOcr } from "./ocr";
import { ensureRate } from "./rates";

const today = () => localIsoDate(new Date());

/**
 * Saves the agent's own fields and the step onto the latest stored record, so a correction the
 * person makes while the agent is still working is kept.
 */
async function save(record: ReceiptRecord, step: StepLog): Promise<ReceiptRecord> {
  return db.transaction("rw", db.receipts, async () => {
    const latest = (await db.receipts.get(record.id)) ?? record;
    const next = withStep(
      {
        ...latest,
        read: record.read,
        provider: record.provider,
        verification: record.verification,
        ...(record.ocrWords === undefined ? {} : { ocrWords: record.ocrWords }),
      },
      step,
    );
    await db.receipts.put(next);
    return next;
  });
}

export async function runReceipt(id: string, reportCurrency: string): Promise<void> {
  const stored = await db.receipts.get(id);
  const image = await db.images.get(id);
  if (stored === undefined) {
    return;
  }
  if (image === undefined || stored.quality?.verdict !== "ok") {
    await save(stored, { id: "read", status: "skipped", detail: "Not sent to the AI: unreadable" });
    return;
  }
  const afterRead = await readStep(stored, image.blob);
  if (afterRead === null) {
    return;
  }
  const remembered = await applyRememberedCategory(id);
  const latest = remembered === null ? afterRead.record : await db.receipts.get(id);
  const verified = await verifyStep(latest ?? afterRead.record, afterRead.read, image.blob);
  const converted = await convertStep(verified, reportCurrency);
  await save(converted, {
    id: "checks",
    status: "done",
    detail: "Checked duplicates, gaps and totals",
  });
}

async function readStep(
  record: ReceiptRecord,
  image: Blob,
): Promise<{ record: ReceiptRecord; read: ReadReceipt } | null> {
  const running = await save(record, { id: "read", status: "running", detail: "Reading…" });
  const response = await requestExtraction({ image, sha256: record.sha256, pass: "first" });
  if (!response.ok) {
    const tried = response.failures.map((entry) => `${entry.provider}: ${entry.reason}`);
    await save(running, {
      id: "read",
      status: "failed",
      detail: [response.error, ...tried].join("; "),
    });
    return null;
  }
  const read = normaliseExtraction(response.extraction, today());
  const fallbacks =
    response.failures.length > 0 ? ` after ${response.failures.length} fallback(s)` : "";
  const detail = `Read by ${PROVIDER_LABELS[response.provider]}${response.cached ? " (cached)" : ""}${fallbacks}`;
  const next = { ...running, read, provider: response.provider };
  return { record: await save(next, { id: "read", status: "done", detail }), read };
}

async function verifyStep(record: ReceiptRecord, read: ReadReceipt, image: Blob) {
  const running = await save(record, {
    id: "verify",
    status: "running",
    detail: "Cross-checking with OCR and arithmetic…",
  });
  const ocr = await readTextWithOcr(image).catch(() => null);
  const ocrText = ocr?.text ?? null;
  let verification = verifyReading({ read, ocrText, secondRead: null });
  let secondNote = "";
  if (needsSecondRead(verification)) {
    const second = await requestExtraction({
      image,
      sha256: record.sha256,
      pass: "second",
      ...(record.provider === null ? {} : { avoidProvider: record.provider }),
    });
    if (second.ok) {
      const secondRead = normaliseExtraction(second.extraction, today());
      verification = verifyReading({ read, ocrText, secondRead });
      secondNote = `; second read by ${PROVIDER_LABELS[second.provider]}`;
    }
  }
  const detail = `${summarise(verification, ocrText !== null)}${secondNote}`;
  const status = verification.totals.status === "mismatch" ? "warning" : "done";
  const located = ocr === null ? {} : { ocrWords: ocr.words };
  return save({ ...running, verification, ...located }, { id: "verify", status, detail });
}

function summarise(verification: Verification, ocrRan: boolean): string {
  const lowFields = Object.entries(verification.fields)
    .filter(([, confidence]) => confidence.level === "low")
    .map(([field]) => field);
  const parts = [
    verification.totals.explanation,
    ocrRan ? "OCR cross-check ran" : "OCR unavailable",
    lowFields.length === 0 ? "no low-confidence fields" : `low: ${lowFields.join(", ")}`,
  ];
  return parts.join("; ");
}

async function convertStep(record: ReceiptRecord, reportCurrency: string) {
  const currency = checkedValue(record, "currency");
  const date = checkedValue(record, "date");
  if (currency === null || date === null) {
    return save(record, {
      id: "convert",
      status: "warning",
      detail: "Needs a date and currency first",
    });
  }
  if (currency === reportCurrency) {
    return save(record, { id: "convert", status: "done", detail: `Already in ${reportCurrency}` });
  }
  const rate = await ensureRate({ base: currency, quote: reportCurrency, date });
  if (!rate.ok) {
    return save(record, { id: "convert", status: "warning", detail: rate.error });
  }
  const dateNote =
    describeRateDate(date, rate.value.date, today()) ?? "Rate for the receipt's date";
  const detail = `1 ${currency} = ${rate.value.rate} ${reportCurrency}. ${dateNote}`;
  return save(record, { id: "convert", status: "done", detail });
}
