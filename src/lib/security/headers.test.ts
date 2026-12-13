import { describe, expect, it } from "vitest";
import { API_HEADERS, buildContentSecurityPolicy, buildPageHeaders } from "./headers";

function headerValue(headers: readonly { key: string; value: string }[], key: string): string {
  return headers.find((header) => header.key === key)?.value ?? "";
}

describe("security headers", () => {
  it("forbids framing, plugins and foreign form targets in production", () => {
    const policy = buildContentSecurityPolicy(false);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).toContain("default-src 'self'");
  });

  it("never allows eval in production, only in development", () => {
    expect(buildContentSecurityPolicy(false)).not.toContain("'unsafe-eval'");
    expect(buildContentSecurityPolicy(true)).toContain("'unsafe-eval'");
  });

  it("lets the browser reach only its own origin and the exchange-rate API", () => {
    const connect = buildContentSecurityPolicy(false)
      .split("; ")
      .find((directive) => directive.startsWith("connect-src"));
    expect(connect).toBe("connect-src 'self' https://api.frankfurter.dev");
  });

  it("sends HSTS, nosniff and DENY on every page", () => {
    const headers = buildPageHeaders(false);
    expect(headerValue(headers, "Strict-Transport-Security")).toContain("preload");
    expect(headerValue(headers, "X-Content-Type-Options")).toBe("nosniff");
    expect(headerValue(headers, "X-Frame-Options")).toBe("DENY");
  });

  it("locks API responses down to no content loading and no caching", () => {
    expect(headerValue(API_HEADERS, "Content-Security-Policy")).toContain("default-src 'none'");
    expect(headerValue(API_HEADERS, "Cache-Control")).toBe("no-store");
  });
});

describe("browser features", () => {
  it("lets only this site use the camera and microphone, and nothing use location", () => {
    expect(headerValue(buildPageHeaders(false), "Permissions-Policy")).toBe(
      "camera=(self), microphone=(self), geolocation=()",
    );
  });
});
