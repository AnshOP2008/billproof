/** POST /api/telegram/result: tell the paired chat what was read from the receipt it sent. */
import { handleResult } from "@/lib/telegram/result";
import { sendMessage } from "@/server/telegram/bot-api";
import { pairingStore } from "@/server/telegram/redis-store";

export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const outcome = await handleResult(body, {
    chatForCode: pairingStore.chatForCode,
    reply: sendMessage,
  }).catch(() => ({ status: 502, body: { ok: false } }));
  return Response.json(outcome.body, { status: outcome.status });
}
