import { describe, expect, it, vi } from "vitest";
import { sha256Hex } from "../shared/sha256";
import type { ProviderName } from "./api";
import { germanReceipt } from "./fixtures";
import { handleExtract, type ExtractDependencies, type ReceiptReader } from "./handle-extract";

const BYTES = new Uint8Array([1, 2, 3, 4]);

async function receiptForm(extra: Record<string, string> = {}): Promise<FormData> {
  const form = new FormData();
  form.append("image", new Blob([BYTES], { type: "image/png" }));
  form.append("sha256", await sha256Hex(BYTES.buffer));
  for (const [key, value] of Object.entries(extra)) {
    form.append(key, value);
  }
  return form;
}

const reader = (name: ProviderName, answer: ReceiptReader["read"]): ReceiptReader => ({
  name,
  read: answer,
});

function memoryCache() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: (key: string) => Promise.resolve(store.get(key)),
    set: (key: string, value: unknown) => {
      store.set(key, value);
      return Promise.resolve();
    },
  };
}

function dependencies(overrides: Partial<ExtractDependencies> = {}): ExtractDependencies {
  return {
    isAllowed: () => Promise.resolve(true),
    cache: memoryCache(),
    readers: [reader("gemini", () => Promise.resolve(germanReceipt()))],
    timeoutMs: 1000,
    ...overrides,
  };
}

describe("POST /api/extract", () => {
  it("reads a receipt, then serves the same file from the cache without calling the AI again", async () => {
    const read = vi.fn(() => Promise.resolve(germanReceipt()));
    const deps = dependencies({ readers: [reader("gemini", read)] });
    const first = await handleExtract(await receiptForm(), "ip-1", deps);
    const second = await handleExtract(await receiptForm(), "ip-1", deps);
    expect(first.status).toBe(200);
    expect(first.body.ok && first.body.cached).toBe(false);
    expect(second.body.ok && second.body.cached).toBe(true);
    expect(second.body.ok && second.body.extraction.total.text).toBe("23,80");
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("sends the person's note with the image and caches that read apart", async () => {
    const read = vi.fn<ReceiptReader["read"]>(() => Promise.resolve(germanReceipt()));
    const deps = dependencies({ readers: [reader("gemini", read)] });
    await handleExtract(await receiptForm(), "ip-1", deps);
    const noted = await handleExtract(
      await receiptForm({ pass: "second", hint: "  the total is in yen " }),
      "ip-1",
      deps,
    );
    expect(noted.body.ok && noted.body.cached).toBe(false);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[0]?.[3]).toBe("Read this receipt.");
    expect(String(read.mock.calls[1]?.[3])).toContain('note: "the total is in yen"');
    const again = await handleExtract(
      await receiptForm({ pass: "second", hint: "the total is in yen" }),
      "ip-1",
      deps,
    );
    expect(again.body.ok && again.body.cached).toBe(true);
  });

  it("answers 429 when the caller is over the rate limit", async () => {
    const outcome = await handleExtract(
      await receiptForm(),
      "ip-1",
      dependencies({ isAllowed: () => Promise.resolve(false) }),
    );
    expect(outcome.status).toBe(429);
  });

  it("answers 400 for invalid input and for a hash that does not match (no cache poisoning)", async () => {
    expect((await handleExtract(new FormData(), "ip", dependencies())).status).toBe(400);
    const forged = await receiptForm();
    forged.set("sha256", "b".repeat(64));
    const outcome = await handleExtract(forged, "ip", dependencies());
    expect(outcome.status).toBe(400);
    expect(!outcome.body.ok && outcome.body.error).toContain("does not match");
  });

  it("falls back when a provider returns JSON that breaks the schema", async () => {
    const deps = dependencies({
      readers: [
        reader("gemini", () => Promise.resolve({ total: 12 })),
        reader("groq", () => Promise.resolve(germanReceipt())),
      ],
    });
    const outcome = await handleExtract(await receiptForm(), "ip", deps);
    expect(outcome.body.ok && outcome.body.provider).toBe("groq");
    expect(outcome.body.failures[0]?.provider).toBe("gemini");
  });

  it("asks a different provider for the second read", async () => {
    const gemini = vi.fn(() => Promise.resolve(germanReceipt()));
    const deps = dependencies({
      readers: [reader("gemini", gemini), reader("groq", () => Promise.resolve(germanReceipt()))],
    });
    const form = await receiptForm({ pass: "second", avoidProvider: "gemini" });
    const outcome = await handleExtract(form, "ip", deps);
    expect(outcome.body.ok && outcome.body.provider).toBe("groq");
    expect(gemini).not.toHaveBeenCalled();
  });

  it("answers 502 with every reason when no provider can read it", async () => {
    const deps = dependencies({
      readers: [reader("gemini", () => Promise.reject(new Error("quota")))],
    });
    const outcome = await handleExtract(await receiptForm(), "ip", deps);
    expect(outcome.status).toBe(502);
    expect(outcome.body.failures).toEqual([{ provider: "gemini", reason: "quota" }]);
  });

  it("keeps working when the cache is down", async () => {
    const broken = {
      get: () => Promise.reject(new Error("down")),
      set: () => Promise.reject(new Error("down")),
    };
    const outcome = await handleExtract(await receiptForm(), "ip", dependencies({ cache: broken }));
    expect(outcome.status).toBe(200);
  });
});
