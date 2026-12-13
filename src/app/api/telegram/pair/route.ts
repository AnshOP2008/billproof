/** POST /api/telegram/pair: a fresh pairing code, the bot to send it to, and the email address. */
import { randomBytes } from "node:crypto";
import { pairedAddress } from "@/lib/email/inbound";
import { newPairCode } from "@/lib/telegram/pairing";
import { serverEnv } from "@/server/env";
import { clientKeyFrom, isAllowed } from "@/server/rate-limit";
import { botUsername, telegramEnabled } from "@/server/telegram/bot-api";
import { pairingStore } from "@/server/telegram/redis-store";

export async function POST(request: Request): Promise<Response> {
  if (!telegramEnabled) {
    return Response.json({ ok: false, error: "Telegram is not set up here" }, { status: 503 });
  }
  if (!(await isAllowed(clientKeyFrom(request.headers)))) {
    return Response.json(
      { ok: false, error: "Too many requests. Wait a minute." },
      { status: 429 },
    );
  }
  const code = newPairCode((count) => new Uint8Array(randomBytes(count)));
  await pairingStore.createCode(code);
  const bot = await botUsername().catch(() => null);
  const email = pairedAddress(serverEnv.INBOUND_EMAIL_ADDRESS, code);
  return Response.json({ ok: true, code, bot, email });
}
