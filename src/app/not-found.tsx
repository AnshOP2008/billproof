import Link from "next/link";

/** A friendly page for any address that does not exist. */
export default function NotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted mt-4">
        There is nothing at this address. Your receipts are safe: they are stored in this browser.
      </p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
      >
        Back to your report
      </Link>
    </main>
  );
}
