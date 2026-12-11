// Points the Telegram bot at a deployed site: node scripts/telegram-webhook.mjs https://your-site
// Reads TELEGRAM_BOT_TOKEN from the environment and never prints it.
import { createHash } from "node:crypto";

const token = process.env.TELEGRAM_BOT_TOKEN;
const site = process.argv[2];
if (!token || !site?.startsWith("https://")) {
  console.error(
    "Usage: TELEGRAM_BOT_TOKEN=... node scripts/telegram-webhook.mjs https://your-site",
  );
  process.exit(1);
}
const secret = createHash("sha256").update(`webhook:${token}`).digest("hex").slice(0, 48);
const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    url: new URL("/api/telegram/webhook", site).href,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  }),
});
const reply = await response.json();
console.log(reply.ok ? "Webhook set." : `Telegram refused: ${reply.description}`);
