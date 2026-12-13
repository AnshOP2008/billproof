"use client";
/**
 * Registers the service worker (public/sw.js) so the app opens again without a network, and
 * tells the person when they are offline: saved receipts, corrections and reports still work;
 * reading a new receipt waits for the connection, since the AI runs on the server.
 */
import { useEffect, useSyncExternalStore } from "react";
import { useT } from "@/features/i18n/language";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflineSupport() {
  const t = useT();
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

  useEffect(() => {
    // Only the production build: in development a cached page would hide fresh edits.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  return online ? null : (
    <p
      role="status"
      className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"
    >
      {t("offline.notice")}
    </p>
  );
}
