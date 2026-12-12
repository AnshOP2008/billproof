/** The report details, kept in this browser and re-validated on every read. */
import { db } from "@/features/intake/db";
import { parseDetails, type ReportDetails } from "@/lib/report/details";

export const DETAILS_KEY = "reportDetails";

export async function readDetails(): Promise<ReportDetails> {
  const stored = await db.settings.get(DETAILS_KEY);
  return parseDetails(stored === undefined ? null : safeJson(stored.value));
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function saveDetails(details: ReportDetails): Promise<void> {
  await db.settings.put({ key: DETAILS_KEY, value: JSON.stringify(parseDetails(details)) });
}
