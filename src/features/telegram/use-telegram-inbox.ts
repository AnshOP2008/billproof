"use client";
/** While this browser is paired, collect receipts sent to the bot and run them like a drop. */
import { useEffect, useState } from "react";
import { addFiles } from "@/features/intake/add-files";
import { enqueueReceipts } from "@/features/intake/queue";
import { checkInbox, fileFromBase64, forgetPairing } from "./telegram-client";

const POLL_MS = 4000;
const MAX_FILES_PER_ROUND = 10;

export type InboxState = "waiting_for_pairing" | "paired" | "expired" | "error";

export function useTelegramInbox(code: string | null, reportCurrency: string) {
  const [state, setState] = useState<InboxState>("waiting_for_pairing");
  const [received, setReceived] = useState(0);

  useEffect(() => {
    if (code === null) {
      return;
    }
    let stopped = false;
    async function round(pairCode: string) {
      for (let taken = 0; taken < MAX_FILES_PER_ROUND && !stopped; taken += 1) {
        const reply = await checkInbox(pairCode);
        if (!reply.ok) {
          setState(reply.error.includes("expired") ? "expired" : "error");
          if (reply.error.includes("expired")) {
            stopped = true;
            await forgetPairing();
          }
          return;
        }
        setState(reply.paired ? "paired" : "waiting_for_pairing");
        if (reply.file === null) {
          return;
        }
        const ids = await addFiles([fileFromBase64(reply.file)]);
        enqueueReceipts(ids, reportCurrency);
        setReceived((count) => count + 1);
      }
    }
    const tick = () => {
      if (!stopped && document.visibilityState === "visible") {
        void round(code);
      }
    };
    tick();
    const timer = window.setInterval(tick, POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [code, reportCurrency]);

  return { state, received };
}
