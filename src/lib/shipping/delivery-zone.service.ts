
import "server-only";

import { ObjectId, type Document } from "mongodb";

import { getCollection } from "@/lib/database";

import type {
  CreateDeliveryZoneInput,
  UpdateDeliveryZoneInput,
} from "./delivery-zone-validation.schema";

type DeliveryZoneDocument = Document & {
  _id: ObjectId;
  zoneName: string;
  district: string;
  area: string | null;
  chargeMinor: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export class DeliveryZoneError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "DeliveryZoneError";
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export async function createDeliveryZone(
  input: CreateDeliveryZoneInput
) {
  const zones =
    await getCollection<DeliveryZoneDocument>("delivery_zones");

  const now = new Date();

  const zone: DeliveryZoneDocument = {
    _id: new ObjectId(),
    zoneName: input.zoneName,
    district: input.district,
    area: input.area ?? null,
    chargeMinor: input.chargeMinor,
    isActive: input.isActive,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await zones.insertOne(zone);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new DeliveryZoneError(
        "A delivery zone already exists for this district and area",
        409
      );
    }

    throw error;
  }

  return {
    ...zone,
    _id: zone._id.toString(),
  };
}

export async function getDeliveryZones() {
  const zones =
    await getCollection<DeliveryZoneDocument>("delivery_zones");

  const result = await zones
    .find({})
    .sort({
      district: 1,
      area: 1,
    })
    .toArray();

  return result.map((zone) => ({
    ...zone,
    _id: zone._id.toString(),
  }));
}

export async function updateDeliveryZone(
  zoneId: string,
  input: UpdateDeliveryZoneInput
) {
  if (!ObjectId.isValid(zoneId)) {
    throw new DeliveryZoneError("Invalid delivery zone ID");
  }

  const zones =
    await getCollection<DeliveryZoneDocument>("delivery_zones");

  const id = new ObjectId(zoneId);

  const existingZone = await zones.findOne({
    _id: id,
  });

  if (!existingZone) {
    throw new DeliveryZoneError(
      "Delivery zone not found",
      404
    );
  }

  const updateData: Partial<DeliveryZoneDocument> = {
    updatedAt: new Date(),
  };

  if (input.zoneName !== undefined) {
    updateData.zoneName = input.zoneName;
  }

  if (input.district !== undefined) {
    updateData.district = input.district;
  }

  if (input.area !== undefined) {
    updateData.area = input.area;
  }

  if (input.chargeMinor !== undefined) {
    updateData.chargeMinor = input.chargeMinor;
  }

  if (input.isActive !== undefined) {
    updateData.isActive = input.isActive;
  }

  try {
    await zones.updateOne(
      { _id: id },
      { $set: updateData }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new DeliveryZoneError(
        "A delivery zone already exists for this district and area",
        409
      );
    }

    throw error;
  }

  const updatedZone = await zones.findOne({
    _id: id,
  });

  if (!updatedZone) {
    throw new DeliveryZoneError(
      "Unable to retrieve updated delivery zone",
      500
    );
  }

  return {
    ...updatedZone,
    _id: updatedZone._id.toString(),
  };
}



export async function getDeliveryCharge(
  district: string,
  area: string
) {
  const normalizedDistrict = district.trim();
  const normalizedArea = area.trim();

  if (!normalizedDistrict || !normalizedArea) {
    throw new DeliveryZoneError(
      "District and area are required"
    );
  }

  const zones =
    await getCollection<DeliveryZoneDocument>("delivery_zones");

  // First priority: Active area-specific delivery zone
  const areaZone = await zones.findOne({
    district: normalizedDistrict,
    area: normalizedArea,
    isActive: true,
  });

  if (areaZone) {
    return {
      deliveryZoneId: areaZone._id.toString(),
      zoneName: areaZone.zoneName,
      district: areaZone.district,
      area: areaZone.area,
      chargeMinor: areaZone.chargeMinor,
    };
  }

  // Second priority: Active district default delivery zone
  const districtZone = await zones.findOne({
    district: normalizedDistrict,
    area: null,
    isActive: true,
  });

  if (districtZone) {
    return {
      deliveryZoneId: districtZone._id.toString(),
      zoneName: districtZone.zoneName,
      district: districtZone.district,
      area: null,
      chargeMinor: districtZone.chargeMinor,
    };
  }

  throw new DeliveryZoneError(
    "Delivery is not available for the selected location",
    422
  );
}
