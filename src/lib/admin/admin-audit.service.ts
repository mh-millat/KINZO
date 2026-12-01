import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import type { AdminAuditListInput } from "./admin-audit-validation.schema";

const SENSITIVE_METADATA_KEY_PATTERN =
  /password|secret|token|cookie|auth|ip|useragent|hash|key|credential|sessionid/i;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeAuditMetadata(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (SENSITIVE_METADATA_KEY_PATTERN.test(key)) {
      continue;
    }

    if (
      value === null ||
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      result[key] = typeof value === "string" ? value.slice(0, 300) : value;
    } else if (Array.isArray(value)) {
      result[key] = value
        .slice(0, 25)
        .filter(
          (item) =>
            item === null ||
            typeof item === "string" ||
            typeof item === "number" ||
            typeof item === "boolean",
        )
        .map((item) => (typeof item === "string" ? item.slice(0, 120) : item));
    }
  }

  return result;
}

export async function getAdminAuditLogs(filters: AdminAuditListInput) {
  const logs = await getCollection<Document>("admin_logs");
  const users = await getCollection<Document>("users");

  const filter: Record<string, unknown> = {};
  if (filters.action) filter.action = filters.action;
  if (filters.resourceType) filter.resourceType = filters.resourceType;

  if (filters.fromDate || filters.toDate) {
    const createdAtFilter: Record<string, Date> = {};

    if (filters.fromDate) {
      createdAtFilter.$gte = new Date(`${filters.fromDate}T00:00:00.000Z`);
    }

    if (filters.toDate) {
      const [y, m, d] = filters.toDate.split("-").map(Number);
      createdAtFilter.$lt = new Date(Date.UTC(y, m - 1, d + 1));
    }

    filter.createdAt = createdAtFilter;
  }

  if (filters.search) {
    const pattern = new RegExp(escapeRegex(filters.search), "i");
    filter.$or = [
      { action: pattern },
      { description: pattern },
      { resourceType: pattern },
      { resourceId: pattern },
    ];
  }

  const skip = (filters.page - 1) * filters.limit;
  const [items, total] = await Promise.all([
    logs
      .find(filter, {
        projection: {
          adminId: 1,
          action: 1,
          resourceType: 1,
          resourceId: 1,
          description: 1,
          metadata: 1,
          createdAt: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(filters.limit)
      .toArray(),
    logs.countDocuments(filter),
  ]);

  const adminIds = items
    .map((item) => item.adminId)
    .filter((id): id is ObjectId => id instanceof ObjectId);

  const actors = adminIds.length
    ? await users
        .find(
          { _id: { $in: adminIds } },
          { projection: { firstName: 1, lastName: 1, email: 1 } }
        )
        .toArray()
    : [];

  const actorMap = new Map(
    actors.map((actor) => [
      String(actor._id),
      {
        name: [actor.firstName, actor.lastName].filter(Boolean).join(" "),
        email: actor.email,
      },
    ])
  );

  return {
    data: items.map((item) => ({
      id: String(item._id),
      action: String(item.action ?? "UNKNOWN"),
      resourceType: String(item.resourceType ?? "UNKNOWN"),
      resourceId:
        item.resourceId instanceof ObjectId
          ? item.resourceId.toString()
          : String(item.resourceId ?? ""),
      description: String(item.description ?? ""),
      actor: actorMap.get(String(item.adminId)) ?? null,
      metadata: sanitizeAuditMetadata(item.metadata),
      createdAt: item.createdAt,
    })),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}
