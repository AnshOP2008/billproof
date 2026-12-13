"use client";
/**
 * Send receipts from a phone: pair this browser with the Telegram bot once, then every photo
 * sent to the bot lands here and goes through the same checks as a dropped file.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { useT } from "@/features/i18n/language";
import { forgetPairing, readPairing, requestPairing } from "./telegram-client";
import { useTelegramInbox, type InboxState } from "./use-telegram-inbox";

const STATE_TEXT = {
  waiting_for_pairing: "telegram.waiting",
  paired: "telegram.paired",
  expired: "telegram.expired",
  error: "telegram.error",
} as const satisfies Record<InboxState, string>;

export function TelegramPanel({ reportCurrency }: { readonly reportCurrency: string }) {
  const t = useT();
  const pairing = useLiveQuery(readPairing) ?? null;
  const code = pairing?.code ?? null;
  const bot = pairing?.bot ?? null;
  const email = pairing?.email ?? null;
  const [error, setError] = useState("");
  const { state, received } = useTelegramInbox(code, reportCurrency);

  async function connect() {
    setError("");
    const reply = await requestPairing();
    if (!reply.ok) {
      setError(reply.error);
    }
  }

  const botName = bot === null ? t("telegram.theBot") : `@${bot}`;
  return (
    <section data-tour="telegram" aria-labelledby="telegram-heading" className="surface-card p-4">
      <h2 id="telegram-heading" className="text-lg font-semibold">
        {t("telegram.heading")}
      </h2>
      {code === null ? (
        <>
          <p className="mt-1 text-sm">{t("telegram.help")}</p>
          <button
            type="button"
            onClick={() => void connect()}
            className="mt-2 rounded-md border border-current px-3 py-1.5 text-sm font-medium"
          >
            {t("telegram.connect")}
          </button>
        </>
      ) : (
        <div className="mt-1 space-y-2 text-sm">
          {state === "paired" ? null : (
            <p>
              {t("telegram.send")}{" "}
              <code className="rounded bg-neutral-200 px-1.5 py-0.5 font-semibold dark:bg-neutral-800">
                /start {code}
              </code>{" "}
              {t("telegram.to")}{" "}
              {bot === null ? (
                botName
              ) : (
                <a
                  href={`https://t.me/${bot}?start=${code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {botName}
                </a>
              )}
              .
            </p>
          )}
          {email === null ? null : (
            <p>
              {t("email.send")}{" "}
              <a
                href={`mailto:${email}`}
                className="font-semibold break-all underline underline-offset-2"
              >
                {email}
              </a>
              . {t("email.limit")}
            </p>
          )}
          <p role="status">
            {t(STATE_TEXT[state])}
            {received > 0 ? t("telegram.received", { count: received }) : ""}
          </p>
          <button
            type="button"
            onClick={() => void forgetPairing()}
            className="text-xs underline underline-offset-2"
          >
            {t("telegram.disconnect")}
          </button>
        </div>
      )}
      <p role="alert" className="text-xs">
        {error}
      </p>
      <p className="text-muted mt-2 text-xs">{t("telegram.privacy")}</p>
    </section>
  );
}
