/**
 * Server-only configuration, read once and checked with zod. Every key is optional so the app
 * still starts with fewer providers; a missing key simply removes that provider from the chain.
 */
import "server-only";
import { z } from "zod";

const optionalSecret = z.string().trim().min(1).optional().catch(undefined);

const serverEnvSchema = z.object({
  GOOGLE_GENERATIVE_AI_API_KEY: optionalSecret,
  GROQ_API_KEY: optionalSecret,
  CLOUDFLARE_ACCOUNT_ID: optionalSecret,
  CLOUDFLARE_API_TOKEN: optionalSecret,
  OPENROUTER_API_KEY: optionalSecret,
  UPSTASH_REDIS_REST_URL: z.url().optional().catch(undefined),
  UPSTASH_REDIS_REST_TOKEN: optionalSecret,
  TELEGRAM_BOT_TOKEN: optionalSecret,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export const serverEnv: ServerEnv = serverEnvSchema.parse(process.env);
