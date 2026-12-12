/** The AI summary chosen for the PDF, kept in this browser with the report it was written for. */
import { z } from "zod";
import { db } from "@/features/intake/db";
import type { StoredSummary } from "@/lib/report/ai-summary";

const SUMMARY_KEY = "aiSummary";
const storedSummarySchema = z.object({
  text: z.string().max(1200),
  fingerprint: z.string().max(100_000),
});

export async function readAiSummary(): Promise<StoredSummary | null> {
  const stored = await db.settings.get(SUMMARY_KEY);
  if (stored === undefined) {
    return null;
  }
  try {
    const parsed = storedSummarySchema.safeParse(JSON.parse(stored.value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function saveAiSummary(summary: StoredSummary): Promise<void> {
  await db.settings.put({ key: SUMMARY_KEY, value: JSON.stringify(summary) });
}

export async function clearAiSummary(): Promise<void> {
  await db.settings.delete(SUMMARY_KEY);
}
