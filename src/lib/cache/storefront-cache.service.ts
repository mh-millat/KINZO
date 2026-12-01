import "server-only";

import { Redis } from "@upstash/redis";
import { env } from "@/lib/config/env";

export const STOREFRONT_CACHE_KEYS = {
  BRANDS: "kinzo:cache:storefront:brands",
  CATEGORIES: "kinzo:cache:storefront:categories",
  DELIVERY_AREAS: "kinzo:cache:storefront:delivery-areas",
  BANNERS: "kinzo:cache:storefront:banners",
} as const;

let cacheRedisClient: Redis | null = null;

function getCacheRedis(): Redis | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  if (!cacheRedisClient) {
    cacheRedisClient = new Redis({ url, token });
  }
  return cacheRedisClient;
}

export async function getCachedStorefrontData<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const redis = getCacheRedis();
  if (!redis) {
    return loader();
  }

  try {
    const cached = await redis.get<T>(key);
    if (cached !== null && cached !== undefined) {
      return cached;
    }
  } catch {
    // Fall back to live DB query if cache read fails.
  }

  const fresh = await loader();

  try {
    await redis.set(key, fresh, { ex: ttlSeconds });
  } catch {
    // Ignore cache write errors.
  }

  return fresh;
}

export async function invalidateStorefrontCache(...keys: string[]): Promise<void> {
  const redis = getCacheRedis();
  if (!redis || keys.length === 0) return;

  try {
    await redis.del(...keys);
  } catch {
    // Ignore cache invalidation errors; short TTL will expire naturally.
  }
}
