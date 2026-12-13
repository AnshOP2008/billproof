/** POST /api/telegram/inbox: hand the paired browser its next receipt file, from Telegram or email. */
import { downloadAny } from "@/lib/email/inbound";
import { handleInbox } from "@/lib/telegram/handle-inbox";
import { downloadFile } from "@/server/telegram/bot-api";
import { pollForDevelopment } from "@/server/telegram/dev-poll";
import { pairingStore } from "@/server/telegram/redis-store";

export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  await pollForDevelopment();
  const body: unknown = await request.json().catch(() => null);
  const outcome = await handleInbox(body, {
    status: pairingStore.status,
    takeFile: pairingStore.takeFile,
    download: downloadAny(pairingStore.takeEmailBytes, downloadFile),
  }).catch(() => ({
    status: 502,
    body: { ok: false as const, error: "Could not fetch the next receipt file" },
  }));
  return Response.json(outcome.body, { status: outcome.status });
}
