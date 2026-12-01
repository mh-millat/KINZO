import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { env } from "@/lib/config/env";

const limiterCache = new Map<string, Ratelimit>();
let redisClient: Redis | null = null;

function getRedisClient(): Redis | null {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return null;
  }

  if (!redisClient) {
    redisClient = new Redis({ url, token });
  }

  return redisClient;
}

function getLimiter(
  prefix: string,
  limit: number,
  window: Duration,
): Ratelimit | null {
  const redis = getRedisClient();
  if (!redis) return null;

  const key = `${prefix}:${limit}:${window}`;
  let limiter = limiterCache.get(key);

  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, window),
      prefix,
    });
    limiterCache.set(key, limiter);
  }

  return limiter;
}

export function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstForwarded = forwardedFor?.split(",")[0]?.trim();
  if (firstForwarded) return firstForwarded.slice(0, 100);

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 100);

  return "unknown";
}

function handleRateLimitUnavailable(context: string): NextResponse | null {
  if (env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Service temporarily unavailable. Please try again shortly.",
      },
      {
        status: 503,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      },
    );
  }

  console.warn(
    `[KINZO rate-limit] Upstash Redis unavailable for ${context}; bypassing rate limit in ${env.NODE_ENV}.`,
  );
  return null;
}

export async function enforceRateLimit(
  request: NextRequest,
  options: {
    prefix: string;
    limit: number;
    window: Duration;
    identifier?: string;
  },
): Promise<NextResponse | null> {
  const limiter = getLimiter(options.prefix, options.limit, options.window);

  if (!limiter) {
    return handleRateLimitUnavailable(options.prefix);
  }

  const key = options.identifier ?? `ip:${getClientIp(request)}`;

  try {
    const result = await limiter.limit(key);

    if (!result.success) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((result.reset - Date.now()) / 1000),
      );

      return NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again later.",
          retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSeconds),
            "Cache-Control": "private, no-store, max-age=0",
          },
        },
      );
    }

    return null;
  } catch (error) {
    console.warn(`[KINZO rate-limit] Redis error for ${options.prefix}:`, error);
    return handleRateLimitUnavailable(options.prefix);
  }
}
