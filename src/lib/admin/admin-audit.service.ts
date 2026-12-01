import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import type { AdminAuditListInput } from "./admin-audit-validation.schema";

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getAdminAuditLogs(filters: AdminAuditListInput) {
  const logs = await getCollection<Document>("admin_logs");
  const users = await getCollection<Document>("users");

  const filter: Record<string, unknown> = {};
  if (filters.action) filter.action = filters.action;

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
    logs.find(filter, {
      projection: {
        adminId: 1,
        action: 1,
        resourceType: 1,
        resourceId: 1,
        description: 1,
        metadata: 1,
        createdAt: 1,
      },
    }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(filters.limit).toArray(),
    logs.countDocuments(filter),
  ]);

  const adminIds = items
    .map((item) => item.adminId)
    .filter((id): id is ObjectId => id instanceof ObjectId);

  const actors = adminIds.length
    ? await users.find(
        { _id: { $in: adminIds } },
        { projection: { firstName: 1, lastName: 1, email: 1 } }
      ).toArray()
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
    data: items.map((item) => {
      const metadata = item.metadata && typeof item.metadata === "object"
        ? item.metadata as Record<string, unknown>
        : {};

      return {
        id: String(item._id),
        action: String(item.action ?? "UNKNOWN"),
        resourceType: String(item.resourceType ?? "UNKNOWN"),
        resourceId: item.resourceId instanceof ObjectId
          ? item.resourceId.toString()
          : String(item.resourceId ?? ""),
        description: String(item.description ?? ""),
        actor: actorMap.get(String(item.adminId)) ?? null,
        metadata: {
          previousRole: typeof metadata.previousRole === "string" ? metadata.previousRole : null,
          newRole: typeof metadata.newRole === "string" ? metadata.newRole : null,
          revokedSessionCount: typeof metadata.revokedSessionCount === "number" ||
            typeof metadata.revokedSessionCount === "string"
            ? metadata.revokedSessionCount
            : null,
        },
        createdAt: item.createdAt,
      };
    }),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}