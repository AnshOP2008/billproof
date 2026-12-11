/** POST /api/telegram/webhook: Telegram delivers bot messages here (set up after deploy). */
import { timingSafeEqual } from "node:crypto";
import { handleUpdate } from "@/lib/telegram/handle-update";
import { sendMessage, webhookSecret } from "@/server/telegram/bot-api";
import { pairingStore } from "@/server/telegram/redis-store";

function sameSecret(given: string | null, expected: string): boolean {
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request): Promise<Response> {
  const secret = webhookSecret();
  if (
    secret === null ||
    !sameSecret(request.headers.get("x-telegram-bot-api-secret-token"), secret)
  ) {
    return new Response(null, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  await handleUpdate(body, { store: pairingStore, reply: sendMessage }).catch(() => undefined);
  return new Response(null, { status: 200 });
}
