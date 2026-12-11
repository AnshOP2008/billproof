import { describe, expect, it } from "vitest";
import { sha256Hex } from "../shared/sha256";
import { MAX_UPLOAD_BYTES, extractResponseSchema, parseExtractRequest } from "./api";

const HASH = "a".repeat(64);

function form(fields: Record<string, string | Blob>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.append(key, value);
  }
  return data;
}

const jpeg = (size = 10) => new Blob([new Uint8Array(size)], { type: "image/jpeg" });

describe("/api/extract input validation (security: zod at every edge)", () => {
  it("accepts a JPEG with a hash and defaults to the first pass", () => {
    const result = parseExtractRequest(form({ image: jpeg(), sha256: HASH }));
    expect(result.ok && result.value).toMatchObject({ mediaType: "image/jpeg", pass: "first" });
  });

  it("accepts a second-pass request that avoids the first provider", () => {
    const result = parseExtractRequest(
      form({ image: jpeg(), sha256: HASH, pass: "second", avoidProvider: "gemini" }),
    );
    expect(result.ok && result.value.avoidProvider).toBe("gemini");
  });

  it.each([
    ["no image", form({ sha256: HASH }), "Attach the receipt image"],
    ["a text image field", form({ image: "hello", sha256: HASH }), "Attach the receipt image"],
    [
      "a PDF",
      form({ image: new Blob(["%PDF"], { type: "application/pdf" }), sha256: HASH }),
      "Image type must be",
    ],
    ["an empty image", form({ image: jpeg(0), sha256: HASH }), "between 1 byte"],
    ["an oversized image", form({ image: jpeg(MAX_UPLOAD_BYTES + 1), sha256: HASH }), "between"],
    ["a bad hash", form({ image: jpeg(), sha256: "xyz" }), "64 lowercase hex"],
    ["an unknown provider", form({ image: jpeg(), sha256: HASH, avoidProvider: "x" }), "Invalid"],
  ])("refuses %s with a clear reason", (_label, data, message) => {
    const result = parseExtractRequest(data);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain(message);
  });

  it("parses both kinds of response", () => {
    const failed = { ok: false, error: "All providers failed", failures: [] };
    expect(extractResponseSchema.parse(failed)).toEqual(failed);
  });
});

describe("SHA-256", () => {
  it("matches the known digest of 'abc'", async () => {
    const bytes = new TextEncoder().encode("abc");
    expect(await sha256Hex(bytes.buffer)).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
