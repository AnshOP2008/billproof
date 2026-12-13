"use client";
/**
 * A bar at the bottom of the screen after a receipt is removed or a field corrected, with an
 * Undo button. Ctrl+Z (Cmd+Z) does the same when the cursor is not in a text box, where it
 * keeps undoing typing as usual.
 */
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/features/i18n/language";
import { errorMessage } from "@/lib/shared/guards";
import { clearUndo, undoLast, useLatestUndo } from "./undo";

export function UndoBar() {
  const t = useT();
  const latest = useLatestUndo();
  const [message, setMessage] = useState("");

  const undo = useCallback(async () => {
    try {
      const undone = await undoLast();
      setMessage(undone === null ? "" : t("undo.done", { what: undone }));
    } catch (error) {
      setMessage(t("undo.failed", { error: errorMessage(error) }));
    }
  }, [t]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !typing) {
        event.preventDefault();
        void undo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [undo]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <p role="status" className="sr-only">
        {message}
      </p>
      {latest === null ? null : (
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-950">
          <span>{latest}.</span>
          <button
            type="button"
            onClick={() => void undo()}
            className="rounded-md bg-white px-3 py-1 font-semibold text-neutral-950 dark:bg-neutral-900 dark:text-white"
          >
            {t("undo.button")}
          </button>
          <button
            type="button"
            onClick={() => {
              clearUndo();
              setMessage("");
            }}
            className="underline underline-offset-2"
          >
            {t("undo.dismiss")}
          </button>
        </div>
      )}
    </div>
  );
}
