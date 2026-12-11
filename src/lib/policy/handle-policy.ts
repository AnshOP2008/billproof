/** POST /api/policy: plain-words policy → model draft → validated rules. Tested without keys. */
import { z } from "zod";
import { PROVIDER_NAMES, type ProviderName } from "../extract/api";
import { runWithFallback, type ProviderAttempt } from "../extract/fallback";
import { MAX_POLICY_TEXT, policyDraftSchema, rulesFromDraft, type PolicyDraft } from "./draft";
import { policyRuleSchema } from "./rules";

export const policyRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_POLICY_TEXT),
  currency: z.string().length(3),
});
export type PolicyRequest = z.infer<typeof policyRequestSchema>;

export const policyResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    rules: z.array(policyRuleSchema),
    rejected: z.array(z.string()),
    provider: z.enum(PROVIDER_NAMES),
  }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type PolicyResponse = z.infer<typeof policyResponseSchema>;

export interface PolicyParser {
  readonly name: ProviderName;
  readonly parse: (request: PolicyRequest, signal: AbortSignal) => Promise<unknown>;
}

export interface PolicyDependencies {
  readonly isAllowed: (clientKey: string) => Promise<boolean>;
  readonly parsers: readonly PolicyParser[];
  readonly timeoutMs: number;
}

export async function handlePolicy(
  body: unknown,
  clientKey: string,
  dependencies: PolicyDependencies,
): Promise<{ status: number; body: PolicyResponse }> {
  if (!(await dependencies.isAllowed(clientKey))) {
    return { status: 429, body: { ok: false, error: "Too many requests. Wait a minute." } };
  }
  const parsed = policyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400,
      body: { ok: false, error: `Write the policy in up to ${MAX_POLICY_TEXT} characters` },
    };
  }
  const request = parsed.data;
  const attempts = dependencies.parsers.map(
    (parser): ProviderAttempt<PolicyDraft, ProviderName> => ({
      name: parser.name,
      run: async (signal) => policyDraftSchema.parse(await parser.parse(request, signal)),
    }),
  );
  const result = await runWithFallback(attempts, dependencies.timeoutMs);
  if (!result.ok) {
    return { status: 502, body: { ok: false, error: "No AI provider could read the policy" } };
  }
  const { rules, rejected } = rulesFromDraft(result.value);
  return { status: 200, body: { ok: true, rules, rejected, provider: result.provider } };
}
