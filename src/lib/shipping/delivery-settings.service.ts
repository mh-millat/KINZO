import "server-only";

import type { Document } from "mongodb";
import { getCollection } from "@/lib/database";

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
  values: DeliverySettings
): Promise<DeliverySettings> {
  const collection =
    await getCollection<DeliverySettingsDocument>("delivery_settings");

  await collection.updateOne(
    { _id: "default" },
    {
      $set: {
        ...values,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  return getDeliverySettings();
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
