/** Browser side of the Telegram bot: get a pairing code, then pull queued receipt files. */
import { z } from "zod";
import { inboxResponseSchema, type InboxResponse } from "@/lib/telegram/handle-inbox";
import { errorMessage } from "@/lib/shared/guards";
import { db } from "@/features/intake/db";

const CODE_KEY = "telegramCode";
const BOT_KEY = "telegramBot";

const pairResponseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), code: z.string(), bot: z.string().nullable() }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type PairResponse = z.infer<typeof pairResponseSchema>;

async function post(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  return response.json();
}

export async function requestPairing(): Promise<PairResponse> {
  try {
    const parsed = pairResponseSchema.safeParse(await post("/api/telegram/pair", {}));
    if (parsed.success && parsed.data.ok) {
      await db.settings.bulkPut([
        { key: CODE_KEY, value: parsed.data.code },
        { key: BOT_KEY, value: parsed.data.bot ?? "" },
      ]);
    }
    return parsed.success ? parsed.data : { ok: false, error: "The reply came back malformed" };
  } catch (error) {
    return { ok: false, error: `Could not reach the server: ${errorMessage(error)}` };
  }
}

export async function readPairing(): Promise<{ code: string; bot: string | null } | null> {
  const [code, bot] = await db.settings.bulkGet([CODE_KEY, BOT_KEY]);
  if (code === undefined) {
    return null;
  }
  return { code: code.value, bot: bot === undefined || bot.value === "" ? null : bot.value };
}

export async function forgetPairing(): Promise<void> {
  await db.settings.bulkDelete([CODE_KEY, BOT_KEY]);
}

export async function checkInbox(code: string): Promise<InboxResponse> {
  try {
    const parsed = inboxResponseSchema.safeParse(await post("/api/telegram/inbox", { code }));
    return parsed.success ? parsed.data : { ok: false, error: "The reply came back malformed" };
  } catch (error) {
    return { ok: false, error: `Could not reach the server: ${errorMessage(error)}` };
  }
}

export function fileFromBase64(file: { name: string; mimeType: string; base64: string }): File {
  const bytes = Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0));
  return new File([bytes], file.name, { type: file.mimeType });
}
