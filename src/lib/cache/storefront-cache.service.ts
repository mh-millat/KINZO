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
const localCache = new Map<
  string,
  { expiresAt: number; staleUntil: number; value: unknown }
>();
const inFlightLoads = new Map<string, Promise<unknown>>();

function rememberLocally<T>(key: string, value: T, ttlSeconds: number) {
  localCache.delete(key);
  const now = Date.now();
  localCache.set(key, {
    value,
    expiresAt: now + ttlSeconds * 1000,
    staleUntil: now + ttlSeconds * 4000,
  });
  while (localCache.size > 256) {
    const oldestKey = localCache.keys().next().value;
    if (oldestKey === undefined) break;
    localCache.delete(oldestKey);
  }
}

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
  const cachedInProcess = localCache.get(key);
  const now = Date.now();
  if (cachedInProcess && cachedInProcess.staleUntil > now) {
    if (cachedInProcess.expiresAt <= now) {
      // Serve the last good value now and refresh it without delaying render.
      void refreshStorefrontData(key, ttlSeconds, loader, redis);
    }
    return cachedInProcess.value as T;
  }
  if (cachedInProcess) localCache.delete(key);

  const existingLoad = inFlightLoads.get(key);
  if (existingLoad) return existingLoad as Promise<T>;

  const load = async () => {
    if (redis) {
      try {
        const cached = await redis.get<T>(key);
        if (cached !== null && cached !== undefined) {
          rememberLocally(key, cached, ttlSeconds);
          return cached;
        }
      } catch {
        // Fall back to the loader if cache read fails.
      }
    }

    const fresh = await loader();
    rememberLocally(key, fresh, ttlSeconds);

    if (redis) {
      try {
        await redis.set(key, fresh, { ex: ttlSeconds });
      } catch {
        // Ignore cache write errors.
      }
    }

    return fresh;
  };

  const pending = load();
  inFlightLoads.set(key, pending);
  try {
    return await pending;
  } finally {
    if (inFlightLoads.get(key) === pending) inFlightLoads.delete(key);
  }
}

async function refreshStorefrontData<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  redis: Redis | null,
): Promise<void> {
  if (inFlightLoads.has(key)) return;

  const pending = (async () => {
    const fresh = await loader();
    rememberLocally(key, fresh, ttlSeconds);
    if (redis) {
      try {
        await redis.set(key, fresh, { ex: ttlSeconds });
      } catch {
        // Keep the fresh in-process value when the shared cache is unavailable.
      }
    }
  })();

  inFlightLoads.set(key, pending);
  try {
    await pending;
  } catch {
    // Keep serving the last good cached value; a later request retries.
  } finally {
    if (inFlightLoads.get(key) === pending) inFlightLoads.delete(key);
  }
}

export async function invalidateStorefrontCache(...keys: string[]): Promise<void> {
  for (const key of keys) localCache.delete(key);
  const redis = getCacheRedis();
  if (!redis || keys.length === 0) return;

  try {
    await redis.del(...keys);
  } catch {
    // Ignore cache invalidation errors; short TTL will expire naturally.
  }
}
