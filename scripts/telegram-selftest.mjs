/**
 * End-to-end check of the Telegram path on the live site, without a phone:
 *   node --env-file=.env.local scripts/telegram-selftest.mjs <pairing code> [image]
 * Get the pairing code from "Connect Telegram" in a browser on the live site, then run this.
 *
 * 1. The bot sends a generated receipt image to the first paired chat, which gives a real
 *    Telegram file id (a bot cannot message itself, and a file id cannot be made up).
 * 2. A forged webhook call with a wrong secret must be refused.
 * 3. Signed updates from a separate test chat pair it with the code and send that photo, so the
 *    real user's pairing is left alone.
 * The browser that showed the code then collects the photo and reads it like any receipt.
 * Prints statuses only: never the token, the secret or a chat id.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Redis } from "@upstash/redis";

const SITE = "https://bill-proof.vercel.app/api/telegram/webhook";
const TEST_CHAT = -1009999999001;
const code = process.argv[2];
const image = process.argv[3] ?? "eval/stress/s03-diner-tip-and-discount.jpg";
const token = process.env.TELEGRAM_BOT_TOKEN;

if (code === undefined || token === undefined) {
  console.error("Usage: node --env-file=.env.local scripts/telegram-selftest.mjs <code> [image]");
  process.exit(2);
}

const secret = createHash("sha256").update(`webhook:${token}`).digest("hex").slice(0, 48);
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

async function realFileId() {
  const chatKey = (await redis.keys("tg:chat:*")).find((key) => !key.endsWith(String(TEST_CHAT)));
  if (chatKey === undefined) {
    throw new Error("No paired chat: send /start <code> to the bot from a phone once first");
  }
  const form = new FormData();
  form.set("chat_id", chatKey.split(":")[2]);
  form.set("caption", "BillProof self-test: checking the Telegram path. No action needed.");
  form.set("photo", new Blob([await readFile(image)], { type: "image/jpeg" }), "receipt.jpg");
  const reply = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST",
    body: form,
  });
  const sent = await reply.json();
  if (!sent.ok) {
    throw new Error(`sendPhoto failed (${reply.status})`);
  }
  return sent.result.photo.map(({ file_id, width, file_size }) => ({ file_id, width, file_size }));
}

function post(update, header = secret) {
  return fetch(SITE, {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": header },
    body: JSON.stringify(update),
  });
}

const checks = [];
const photo = await realFileId();
checks.push(["bot uploaded the receipt", photo.length > 0]);
checks.push(["forged webhook call refused", (await post({}, "wrong")).status === 401]);
const chat = { id: TEST_CHAT };
const pair = await post({
  update_id: 900001,
  message: { message_id: 1, chat, text: `/start ${code}` },
});
checks.push(["pairing update accepted", pair.status === 200]);
checks.push(["test chat paired to the code", (await redis.get(`tg:chat:${TEST_CHAT}`)) === code]);
const sent = await post({ update_id: 900002, message: { message_id: 2, chat, photo } });
checks.push(["photo update accepted", sent.status === 200]);

for (const [name, passed] of checks) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}`);
}
console.log("Now watch the browser that showed the code: telegram-900002.jpg should be read.");
process.exit(checks.every(([, passed]) => passed) ? 0 : 1);
