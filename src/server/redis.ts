/** One shared Upstash client, or null when it is not configured (local runs without Redis). */
import "server-only";
import { Redis } from "@upstash/redis";
import { serverEnv } from "./env";

const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = serverEnv;

export const redis: Redis | null =
  url !== undefined && token !== undefined ? new Redis({ url, token }) : null;
