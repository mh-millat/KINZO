import "server-only";

import type { Document } from "mongodb";
import { getCollection } from "@/lib/database";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";

const DEFAULT_SETTINGS = {
  insideDhakaChargeMinor: 7000,
  outsideDhakaChargeMinor: 13000,
};

type DeliverySettingsDocument = Document & {
  _id: "default";
  insideDhakaChargeMinor: number;
  outsideDhakaChargeMinor: number;
  updatedAt: Date;
};

export type DeliverySettings = typeof DEFAULT_SETTINGS;

type DeliverySettingsAuditContext = {
  actorUserId: string;
  request?: Request;
};

export async function getDeliverySettings(): Promise<DeliverySettings> {
  const collection =
    await getCollection<DeliverySettingsDocument>("delivery_settings");

  const settings = await collection.findOne({ _id: "default" });

  return {
    insideDhakaChargeMinor:
      settings?.insideDhakaChargeMinor ?? DEFAULT_SETTINGS.insideDhakaChargeMinor,
    outsideDhakaChargeMinor:
      settings?.outsideDhakaChargeMinor ?? DEFAULT_SETTINGS.outsideDhakaChargeMinor,
  };
}

export async function updateDeliverySettings(
  values: Partial<DeliverySettings>,
  audit?: DeliverySettingsAuditContext
): Promise<DeliverySettings> {
  const collection =
    await getCollection<DeliverySettingsDocument>("delivery_settings");

  const setData: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  const setOnInsert: Record<string, unknown> = {};

  if (values.insideDhakaChargeMinor !== undefined) {
    setData.insideDhakaChargeMinor = values.insideDhakaChargeMinor;
  } else {
    setOnInsert.insideDhakaChargeMinor = DEFAULT_SETTINGS.insideDhakaChargeMinor;
  }

  if (values.outsideDhakaChargeMinor !== undefined) {
    setData.outsideDhakaChargeMinor = values.outsideDhakaChargeMinor;
  } else {
    setOnInsert.outsideDhakaChargeMinor = DEFAULT_SETTINGS.outsideDhakaChargeMinor;
  }

  const updated = await collection.findOneAndUpdate(
    { _id: "default" },
    {
      $set: setData,
      ...(Object.keys(setOnInsert).length > 0 ? { $setOnInsert: setOnInsert } : {}),
    },
    { upsert: true, returnDocument: "after" }
  );

  const result: DeliverySettings = {
    insideDhakaChargeMinor:
      updated?.insideDhakaChargeMinor ?? DEFAULT_SETTINGS.insideDhakaChargeMinor,
    outsideDhakaChargeMinor:
      updated?.outsideDhakaChargeMinor ?? DEFAULT_SETTINGS.outsideDhakaChargeMinor,
  };

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "DELIVERY_SETTINGS_UPDATED",
      resourceType: "DELIVERY_SETTINGS",
      resourceId: "default",
      description: "Updated delivery charge settings",
      request: audit.request,
      metadata: {
        updatedFields: Object.keys(values),
        insideDhakaChargeMinor: result.insideDhakaChargeMinor,
        outsideDhakaChargeMinor: result.outsideDhakaChargeMinor,
      },
    });
  }

  return result;
}

export async function getDeliveryCharge(district: string) {
  const settings = await getDeliverySettings();
  const isDhaka = district.trim().toLowerCase() === "dhaka";

  return {
    chargeMinor: isDhaka
      ? settings.insideDhakaChargeMinor
      : settings.outsideDhakaChargeMinor,
    zoneName: isDhaka ? "Inside Dhaka" : "Outside Dhaka",
  };
}
