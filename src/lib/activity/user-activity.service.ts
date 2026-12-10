import "server-only";

import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/database";

export type ParsedDevice = {
  deviceType: string;
  browser: string;
  os: string;
  summary: string;
};

export type ResolvedLocation = {
  country: string | null;
  city: string | null;
  region: string | null;
  source: "proxy-header" | "local" | "ip-api" | "ipapi" | "unknown";
  display: string;
};

const ipGeoCache = new Map<
  string,
  { value: ResolvedLocation; expiresAt: number }
>();

const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export function extractClientIp(
  source?: Request | Headers | null,
): string | null {
  if (!source) return null;
  const headers = source instanceof Headers ? source : source.headers;

  const candidates = [
    headers.get("cf-connecting-ip"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",")[0],
  ];

  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (trimmed) {
      return trimmed.slice(0, 100);
    }
  }

  return null;
}

export function isPrivateOrLocalIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, "").trim().toLowerCase();
  if (
    normalized === "::1" ||
    normalized === "localhost" ||
    normalized.startsWith("127.") ||
    normalized.startsWith("10.") ||
    normalized.startsWith("192.168.") ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:")
  ) {
    return true;
  }

  if (normalized.startsWith("172.")) {
    const secondOctet = Number(normalized.split(".")[1]);
    if (Number.isInteger(secondOctet) && secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }

  return false;
}

export function parseUserAgent(userAgent?: string | null): ParsedDevice {
  const ua = (userAgent ?? "").trim();
  if (!ua) {
    return {
      deviceType: "Unknown",
      browser: "Unknown",
      os: "Unknown",
      summary: "Unknown device",
    };
  }

  let deviceType = "Desktop";
  if (/ipad|tablet|playbook|silk/i.test(ua)) {
    deviceType = "Tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    deviceType = "Mobile";
  }

  let os = "Unknown OS";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Unknown Browser";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  return {
    deviceType,
    browser,
    os,
    summary: `${deviceType} · ${browser} on ${os}`,
  };
}

function formatLocationDisplay(
  city: string | null,
  region: string | null,
  country: string | null,
): string {
  const parts = [city, region, country].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  return parts.length > 0 ? parts.join(", ") : "Unknown location";
}

export async function resolveIpLocation(
  ip: string | null,
  headers?: Headers | null,
): Promise<ResolvedLocation> {
  if (headers) {
    const proxyCountry =
      headers.get("x-vercel-ip-country") ?? headers.get("cf-ipcountry");
    const proxyCity = headers.get("x-vercel-ip-city");
    const proxyRegion = headers.get("x-vercel-ip-country-region");

    if (proxyCountry || proxyCity) {
      const country = proxyCountry ? decodeURIComponent(proxyCountry).trim() : null;
      const city = proxyCity ? decodeURIComponent(proxyCity).trim() : null;
      const region = proxyRegion ? decodeURIComponent(proxyRegion).trim() : null;
      return {
        country,
        city,
        region,
        source: "proxy-header",
        display: formatLocationDisplay(city, region, country),
      };
    }
  }

  if (!ip) {
    return {
      country: null,
      city: null,
      region: null,
      source: "unknown",
      display: "Localhost / Local Network",
    };
  }

  const cleanIp = ip.replace(/^::ffff:/i, "").trim();

  if (isPrivateOrLocalIp(cleanIp)) {
    return {
      country: null,
      city: null,
      region: null,
      source: "local",
      display: "Localhost / Local Network",
    };
  }

  const cached = ipGeoCache.get(cleanIp);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(cleanIp)}?fields=status,country,regionName,city`,
      { signal: AbortSignal.timeout(1500), cache: "no-store" },
    );
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as {
        status?: string;
        country?: string;
        regionName?: string;
        city?: string;
      } | null;
      if (data?.status === "success") {
        const value: ResolvedLocation = {
          country: data.country ?? null,
          city: data.city ?? null,
          region: data.regionName ?? null,
          source: "ip-api",
          display: formatLocationDisplay(
            data.city ?? null,
            data.regionName ?? null,
            data.country ?? null,
          ),
        };
        ipGeoCache.set(cleanIp, {
          value,
          expiresAt: Date.now() + GEO_CACHE_TTL_MS,
        });
        return value;
      }
    }
  } catch {
    // Fallback below
  }

  try {
    const res = await fetch(
      `https://ipapi.co/${encodeURIComponent(cleanIp)}/json/`,
      { signal: AbortSignal.timeout(1500), cache: "no-store" },
    );
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as {
        country_name?: string;
        region?: string;
        city?: string;
        error?: boolean;
      } | null;
      if (data && !data.error && (data.country_name || data.city)) {
        const value: ResolvedLocation = {
          country: data.country_name ?? null,
          city: data.city ?? null,
          region: data.region ?? null,
          source: "ipapi",
          display: formatLocationDisplay(
            data.city ?? null,
            data.region ?? null,
            data.country_name ?? null,
          ),
        };
        ipGeoCache.set(cleanIp, {
          value,
          expiresAt: Date.now() + GEO_CACHE_TTL_MS,
        });
        return value;
      }
    }
  } catch {
    // Ignore external lookup timeouts
  }

  const fallback: ResolvedLocation = {
    country: null,
    city: null,
    region: null,
    source: "unknown",
    display: `IP ${cleanIp}`,
  };
  ipGeoCache.set(cleanIp, {
    value: fallback,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  return fallback;
}

export async function logUserActivity(input: {
  userId: string;
  action: string;
  category: "AUTH" | "PROFILE" | "CART" | "WISHLIST" | "BROWSE" | "ORDER" | "PAYMENT";
  description: string;
  path?: string | null;
  request?: Request | null;
  metadata?: Record<string, unknown> | null;
}) {
  try {
    if (!ObjectId.isValid(input.userId)) return;

    const ipAddress = extractClientIp(input.request);
    const userAgent = input.request?.headers.get("user-agent") ?? null;
    const device = parseUserAgent(userAgent);
    const location = await resolveIpLocation(
      ipAddress,
      input.request?.headers ?? null,
    );

    const collection = await getCollection("user_activities");
    await collection.insertOne({
      _id: new ObjectId(),
      userId: new ObjectId(input.userId),
      action: input.action,
      category: input.category,
      description: input.description.slice(0, 300),
      path: input.path ? input.path.slice(0, 300) : null,
      ipAddress,
      location: location.display,
      device: device.summary,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    });
  } catch {
    // Never break primary user flows if telemetry logging fails.
  }
}

export async function touchLatestSessionActivity(userId: string) {
  try {
    if (!ObjectId.isValid(userId)) return;
    const sessions = await getCollection("sessions");
    const latest = await sessions.findOne(
      { userId: new ObjectId(userId), revokedAt: null },
      { sort: { createdAt: -1 }, projection: { _id: 1 } },
    );
    if (latest) {
      await sessions.updateOne(
        { _id: latest._id },
        { $set: { lastActiveAt: new Date(), updatedAt: new Date() } },
      );
    }
  } catch {
    // Non-blocking
  }
}
