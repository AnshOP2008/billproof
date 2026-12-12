"use client";
/**
 * Shown if the page itself fails to render. Receipts live in IndexedDB, so nothing is lost; the
 * user can retry, and the message says what happened in plain words.
 */
import { errorMessage } from "@/lib/shared/guards";

interface ErrorPageProps {
  readonly error: unknown;
  readonly retry: () => void;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  return (
    <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-muted mt-4">
        The page could not be shown ({errorMessage(error)}). Your receipts are still saved in this
        browser.
      </p>
      <button
        type="button"
        onClick={retry}
        className="mt-6 rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
      >
        Try again
      </button>
    </main>
  );
}
