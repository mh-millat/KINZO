import "server-only";

import { ObjectId, type ClientSession, type Document } from "mongodb";
import { getCollection } from "@/lib/database";

type AdminAuditLogInput = {
  actorUserId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  description: string;
  request?: Request;
  metadata?: Record<string, unknown>;
  session?: ClientSession;
};

export async function writeAdminAuditLog(input: AdminAuditLogInput) {
  if (!ObjectId.isValid(input.actorUserId)) {
    throw new Error("Invalid audit actor ID");
  }

  const logs = await getCollection<Document>("admin_logs");
  const forwardedFor = input.request?.headers.get("x-forwarded-for");
  const ipAddress = forwardedFor?.split(",")[0]?.trim()
    || input.request?.headers.get("x-real-ip")
    || null;

  await logs.insertOne({
    _id: new ObjectId(),
    adminId: new ObjectId(input.actorUserId),
    action: input.action.slice(0, 80),
    resourceType: input.resourceType.slice(0, 80),
    resourceId: input.resourceId.slice(0, 120),
    description: input.description.slice(0, 500),
    ipAddress: ipAddress?.slice(0, 100) ?? null,
    userAgent: input.request?.headers.get("user-agent")?.slice(0, 300) ?? null,
    metadata: input.metadata ?? {},
    createdAt: new Date(),
  }, input.session ? { session: input.session } : {});
}