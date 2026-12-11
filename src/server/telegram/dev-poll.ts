/**
 * In local development there is no public URL for Telegram's webhook, so each inbox request
 * first pulls waiting updates and runs them through the same handler. Off in production.
 */
import "server-only";
import { handleUpdate } from "@/lib/telegram/handle-update";
import { pollUpdates, sendMessage, telegramEnabled } from "./bot-api";
import { pairingStore } from "./redis-store";

let offset = 0;

export async function pollForDevelopment(): Promise<void> {
  if (process.env.NODE_ENV !== "development" || !telegramEnabled) {
    return;
  }
  const updates = await pollUpdates(offset).catch(() => []);
  for (const update of updates) {
    offset = Math.max(offset, update.id + 1);
    await handleUpdate(update.body, { store: pairingStore, reply: sendMessage }).catch(
      () => undefined,
    );
  }
}
