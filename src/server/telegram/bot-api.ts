/** The four Telegram Bot API calls the app needs. The token never leaves the server. */
import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { MAX_TELEGRAM_FILE_BYTES } from "@/lib/telegram/update";
import { serverEnv } from "../env";

const TIMEOUT_MS = 8000;
const token = serverEnv.TELEGRAM_BOT_TOKEN;

export const telegramEnabled = token !== undefined;

/** Telegram echoes this in a header on every webhook call, so forged calls are refused. */
export function webhookSecret(): string | null {
  return token === undefined
    ? null
    : createHash("sha256").update(`webhook:${token}`).digest("hex").slice(0, 48);
}

async function call(method: string, payload: Record<string, unknown>): Promise<unknown> {
  if (token === undefined) {
    throw new Error("Telegram is not configured");
  }
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const reply = z.object({ ok: z.boolean(), result: z.unknown() }).parse(await response.json());
  if (!reply.ok) {
    throw new Error(`Telegram ${method} failed (${response.status})`);
  }
  return reply.result;
}

export async function sendMessage(chatId: number, text: string): Promise<void> {
  await call("sendMessage", { chat_id: chatId, text });
}

let username: string | null = null;
export async function botUsername(): Promise<string | null> {
  username ??= z.object({ username: z.string() }).parse(await call("getMe", {})).username;
  return username;
}

export async function downloadFile(fileId: string): Promise<Uint8Array> {
  const file = z
    .object({ file_path: z.string(), file_size: z.number().optional() })
    .parse(await call("getFile", { file_id: fileId }));
  if ((file.file_size ?? 0) > MAX_TELEGRAM_FILE_BYTES || token === undefined) {
    throw new Error("File is too large");
  }
  const response = await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status})`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/** Local development only: no public URL for a webhook, so fetch waiting updates instead. */
export async function pollUpdates(offset: number): Promise<{ id: number; body: unknown }[]> {
  const updates = z
    .array(z.object({ update_id: z.number() }).loose())
    .parse(await call("getUpdates", { offset, timeout: 0, allowed_updates: ["message"] }));
  return updates.map((update) => ({ id: update.update_id, body: update }));
}
