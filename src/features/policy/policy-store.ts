/** The saved policy (its words and checked rules), kept in this browser and re-validated on read. */
import { z } from "zod";
import { db } from "@/features/intake/db";
import { policySchema, type PolicyRule } from "@/lib/policy/rules";
import { policyResponseSchema, type PolicyResponse } from "@/lib/policy/handle-policy";
import { errorMessage } from "@/lib/shared/guards";

const POLICY_KEY = "policy";
const storedSchema = z.object({ text: z.string(), rules: policySchema });
export type StoredPolicy = z.infer<typeof storedSchema>;

export async function readPolicy(): Promise<StoredPolicy> {
  const stored = await db.settings.get(POLICY_KEY);
  const parsed = storedSchema.safeParse(stored === undefined ? null : safeJson(stored.value));
  return parsed.success ? parsed.data : { text: "", rules: [] };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function savePolicy(text: string, rules: readonly PolicyRule[]): Promise<void> {
  await db.settings.put({ key: POLICY_KEY, value: JSON.stringify({ text, rules }) });
}

export async function requestRules(text: string, currency: string): Promise<PolicyResponse> {
  try {
    const response = await fetch("/api/policy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, currency }),
      signal: AbortSignal.timeout(40_000),
    });
    const parsed = policyResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : { ok: false, error: "The reply came back malformed" };
  } catch (error) {
    return { ok: false, error: `Could not reach the server: ${errorMessage(error)}` };
  }
}
