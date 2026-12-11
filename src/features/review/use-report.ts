"use client";
/**
 * Live view of the stored receipts as a report. Any change in IndexedDB (the agent finishing a
 * step, a correction, a new rate) rebuilds the report, so totals are always current.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef } from "react";
import { db } from "@/features/intake/db";
import { enqueueReceipts } from "@/features/intake/queue";
import { ensureRates } from "@/features/intake/rates";
import { DEFAULT_REPORT_CURRENCY } from "@/lib/money/currencies";
import { buildReport, neededRates, type Report } from "@/lib/pipeline/build-report";
import { progressOf, unfinishedIds, type Progress } from "@/lib/pipeline/progress";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { readReportCurrency } from "./actions";

export interface LiveReport {
  readonly loaded: boolean;
  readonly records: readonly ReceiptRecord[];
  readonly currency: string;
  readonly report: Report;
  readonly progress: Progress;
}

const NO_RECORDS: readonly ReceiptRecord[] = [];

export function useLiveReport(): LiveReport {
  const records = useLiveQuery(() => db.receipts.orderBy("addedAt").toArray());
  const currency = useLiveQuery(readReportCurrency) ?? DEFAULT_REPORT_CURRENCY;
  const storedRates = useLiveQuery(() => db.rates.toArray());
  const list = records ?? NO_RECORDS;

  const report = useMemo(() => {
    const rates = new Map((storedRates ?? []).map((entry) => [entry.key, entry.quote]));
    return buildReport(list, rates, currency);
  }, [list, storedRates, currency]);

  useEffect(() => {
    void ensureRates(neededRates(list, currency));
  }, [list, currency]);

  useResumeUnfinished(records, currency);

  return {
    loaded: records !== undefined,
    records: list,
    currency,
    report,
    progress: progressOf(list),
  };
}

/** Receipts left waiting when the tab closed are picked up once, after the first load. */
function useResumeUnfinished(records: readonly ReceiptRecord[] | undefined, currency: string) {
  const resumed = useRef(false);
  useEffect(() => {
    if (records !== undefined && !resumed.current) {
      resumed.current = true;
      enqueueReceipts(unfinishedIds(records), currency);
    }
  }, [records, currency]);
}
