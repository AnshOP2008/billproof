/**
 * AI readings cached by the image's verified SHA-256 for 30 days, so a repeat upload costs no
 * AI quota. Without Redis the cache is a small in-memory map, bounded so it cannot grow forever.
 */
import "server-only";
import type { ExtractCache } from "@/lib/extract/handle-extract";
import { redis } from "./redis";

const TTL_SECONDS = 30 * 24 * 60 * 60;
const MEMORY_LIMIT = 200;

function memoryCache(): ExtractCache {
  const entries = new Map<string, unknown>();
  return {
    get: (key) => Promise.resolve(entries.get(key)),
    set: (key, value) => {
      if (entries.size >= MEMORY_LIMIT) {
        const oldest = entries.keys().next();
        if (oldest.done !== true) {
          entries.delete(oldest.value);
        }
      }
      entries.set(key, value);
      return Promise.resolve();
    },
  };
}

function redisCache(client: NonNullable<typeof redis>): ExtractCache {
  return {
    get: (key) => client.get(key),
    set: async (key, value) => {
      await client.set(key, value, { ex: TTL_SECONDS });
    },
  };
}

export const extractCache: ExtractCache = redis === null ? memoryCache() : redisCache(redis);
