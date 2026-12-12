"use client";
/**
 * Send receipts from a phone: pair this browser with the Telegram bot once, then every photo
 * sent to the bot lands here and goes through the same checks as a dropped file.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { forgetPairing, readPairing, requestPairing } from "./telegram-client";
import { useTelegramInbox, type InboxState } from "./use-telegram-inbox";

const STATE_TEXT: Record<InboxState, string> = {
  waiting_for_pairing: "Waiting for the code in Telegram…",
  paired: "Paired. Photos sent to the bot appear here.",
  expired: "The pairing expired. Connect again.",
  error: "Could not check Telegram just now; retrying.",
};

export function TelegramPanel({ reportCurrency }: { readonly reportCurrency: string }) {
  const pairing = useLiveQuery(readPairing) ?? null;
  const code = pairing?.code ?? null;
  const bot = pairing?.bot ?? null;
  const [error, setError] = useState("");
  const { state, received } = useTelegramInbox(code, reportCurrency);

  async function connect() {
    setError("");
    const reply = await requestPairing();
    if (!reply.ok) {
      setError(reply.error);
    }
  }

  const botName = bot === null ? "the bot" : `@${bot}`;
  return (
    <section
      data-tour="telegram"
      aria-labelledby="telegram-heading"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id="telegram-heading" className="text-lg font-semibold">
        Send from your phone
      </h2>
      {code === null ? (
        <>
          <p className="mt-1 text-sm">Forward receipt photos to a Telegram bot.</p>
          <button
            type="button"
            onClick={() => void connect()}
            className="mt-2 rounded-md border border-current px-3 py-1.5 text-sm font-medium"
          >
            Connect Telegram
          </button>
        </>
      ) : (
        <div className="mt-1 space-y-2 text-sm">
          {state === "paired" ? null : (
            <p>
              Send{" "}
              <code className="rounded bg-neutral-200 px-1.5 py-0.5 font-semibold dark:bg-neutral-800">
                /start {code}
              </code>{" "}
              to{" "}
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
          <p role="status">
            {STATE_TEXT[state]}
            {received > 0 ? ` ${received} received this visit.` : ""}
          </p>
          <button
            type="button"
            onClick={() => void forgetPairing()}
            className="text-xs underline underline-offset-2"
          >
            Disconnect
          </button>
        </div>
      )}
      <p role="alert" className="text-xs">
        {error}
      </p>
      <p className="text-muted mt-2 text-xs">
        Telegram holds the photo; this server keeps only its file id until your browser collects it.
      </p>
    </section>
  );
}
