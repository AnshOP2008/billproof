import { describe, expect, it } from "vitest";
import { z } from "zod";
import "./zod-config";

describe("zod under a strict Content-Security-Policy (security)", () => {
  it("runs jitless, so it never tries eval, and still validates", () => {
    expect(z.config().jitless).toBe(true);
    expect(z.object({ total: z.string() }).safeParse({ total: 5 }).success).toBe(false);
  });
});
