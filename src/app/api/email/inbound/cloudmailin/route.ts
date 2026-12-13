/** POST /api/email/inbound/cloudmailin: an emailed receipt, forwarded by CloudMailin as JSON. */
import { handleInboundEmail } from "@/lib/email/handle-inbound";
import { sameSecret } from "@/server/email/secret";
import { serverEnv } from "@/server/env";
import { pairingStore } from "@/server/telegram/redis-store";

export const maxDuration = 30;

/** The free plan caps an email at 512 KB; base64 and JSON add about a third. */
const MAX_BODY_BYTES = 1024 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) {
    return new Response("BillProof: the email is too large", { status: 413 });
  }
  const body: unknown = await request.json().catch(() => null);
  const outcome = await handleInboundEmail(body, request.headers.get("authorization"), {
    secret: serverEnv.INBOUND_EMAIL_SECRET,
    sameSecret,
    claimForEmail: pairingStore.claimForEmail,
    queueEmailFile: pairingStore.queueEmailFile,
  });
  return new Response(outcome.message, {
    status: outcome.status,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
