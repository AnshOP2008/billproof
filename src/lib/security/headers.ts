/**
 * HTTP security headers for every response. Kept as pure data so a unit test can check them
 * and next.config.ts can apply them without logic of its own.
 */

export interface HeaderEntry {
  readonly key: string;
  readonly value: string;
}

/** Hosts the browser itself talks to. AI providers are called only from the server. */
const BROWSER_CONNECT_HOSTS = ["https://api.frankfurter.dev"] as const;

/**
 * Pages are prerendered statically, so a per-request nonce is impossible; inline scripts from
 * the framework's bootstrap need 'unsafe-inline'. Script files are pinned by Subresource
 * Integrity hashes instead (experimental.sri in next.config.ts).
 */
export function buildContentSecurityPolicy(isDevelopment: boolean): string {
  const scriptSources = ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'"];
  if (isDevelopment) {
    scriptSources.push("'unsafe-eval'");
  }
  const directives: readonly string[] = [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${BROWSER_CONNECT_HOSTS.join(" ")}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ];
  return directives.join("; ");
}

export function buildPageHeaders(isDevelopment: boolean): readonly HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(isDevelopment) },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ];
}

/** API routes return data only: nothing may be loaded or framed, and nothing is cached. */
export const API_HEADERS: readonly HeaderEntry[] = [
  { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" },
  { key: "Cache-Control", value: "no-store" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];
