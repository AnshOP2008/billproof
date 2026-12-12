"use client";
/** Tells the phone what was read from each receipt it sent, once the agent has finished it. */
import { useEffect } from "react";
import { db } from "@/features/intake/db";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import type { ReportRow } from "@/lib/report/totals";
import { repliesDue, summaryFor } from "@/lib/telegram/result";
import { readPairing } from "./telegram-client";

const REPLIED_KEY = "telegramReplied";
const MAX_REMEMBERED = 200;
/** Ids being answered right now, so two renders never send the same reply twice. */
const sending = new Set<string>();

async function readReplied(): Promise<string[]> {
  const stored = await db.settings.get(REPLIED_KEY);
  const parsed: unknown = JSON.parse(stored?.value ?? "[]");
  return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
}

async function sendReplies(
  records: readonly ReceiptRecord[],
  rows: ReadonlyMap<string, ReportRow>,
  reportCurrency: string,
): Promise<void> {
  const pairing = await readPairing();
  if (pairing === null) {
    return;
  }
  const replied = await readReplied();
  const due = repliesDue(records, rows, new Set([...replied, ...sending]), Date.now());
  if (due.length === 0) {
    return;
  }
  due.forEach((id) => sending.add(id));
  const remembered = [...replied, ...due].slice(-MAX_REMEMBERED);
  await db.settings.put({ key: REPLIED_KEY, value: JSON.stringify(remembered) });
  for (const id of due) {
    const record = records.find((candidate) => candidate.id === id);
    if (record !== undefined) {
      const summary = summaryFor(record, rows.get(id), reportCurrency);
      await fetch("/api/telegram/result", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: pairing.code, ...summary }),
      }).catch(() => undefined);
    }
    sending.delete(id);
  }
}

export function useTelegramReplies(
  records: readonly ReceiptRecord[],
  rows: readonly ReportRow[],
  reportCurrency: string,
): void {
  useEffect(() => {
    const byId = new Map(rows.map((row) => [row.id, row]));
    void sendReplies(records, byId, reportCurrency);
  }, [records, rows, reportCurrency]);
}
