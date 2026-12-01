
import "server-only";

import { ObjectId, type Document } from "mongodb";

import { getCollection } from "@/lib/database";

import type {
  CreateDeliveryAreaInput,
  UpdateDeliveryAreaInput,
} from "./delivery-area-validation.schema";

type DeliveryAreaDocument = Document & {
  _id: ObjectId;
  district: string;
  area: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export class DeliveryAreaError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "DeliveryAreaError";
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

export async function createDeliveryArea(
  input: CreateDeliveryAreaInput
) {
  const areas =
    await getCollection<DeliveryAreaDocument>("delivery_areas");

  const now = new Date();

  const area: DeliveryAreaDocument = {
    _id: new ObjectId(),
    district: input.district,
    area: input.area,
    isActive: input.isActive,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await areas.insertOne(area);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new DeliveryAreaError(
        "This area already exists in the selected district",
        409
      );
    }

    throw error;
  }

  return {
    ...area,
    _id: area._id.toString(),
  };
}

export async function getDeliveryAreas() {
  const areas =
    await getCollection<DeliveryAreaDocument>("delivery_areas");

  const result = await areas
    .find({})
    .sort({
      district: 1,
      area: 1,
    })
    .toArray();

  return result.map((item) => ({
    ...item,
    _id: item._id.toString(),
  }));
}

export async function updateDeliveryArea(
  areaId: string,
  input: UpdateDeliveryAreaInput
) {
  if (!ObjectId.isValid(areaId)) {
    throw new DeliveryAreaError("Invalid delivery area ID");
  }

  const areas =
    await getCollection<DeliveryAreaDocument>("delivery_areas");

  const id = new ObjectId(areaId);

  const existingArea = await areas.findOne({
    _id: id,
  });

  if (!existingArea) {
    throw new DeliveryAreaError(
      "Delivery area not found",
      404
    );
  }

  const updateData: Partial<DeliveryAreaDocument> = {
    updatedAt: new Date(),
  };

  if (input.district !== undefined) {
    updateData.district = input.district;
  }

  if (input.area !== undefined) {
    updateData.area = input.area;
  }

  if (input.isActive !== undefined) {
    updateData.isActive = input.isActive;
  }

  try {
    await areas.updateOne(
      { _id: id },
      { $set: updateData }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new DeliveryAreaError(
        "This area already exists in the selected district",
        409
      );
    }

    throw error;
  }

  const updatedArea = await areas.findOne({
    _id: id,
  });

  if (!updatedArea) {
    throw new DeliveryAreaError(
      "Unable to retrieve updated delivery area",
      500
    );
  }

  return {
    ...updatedArea,
    _id: updatedArea._id.toString(),
  };
}

export async function getActiveDeliveryAreasGrouped() {
  const areas =
    await getCollection<DeliveryAreaDocument>("delivery_areas");

  const result = await areas
    .aggregate<{
      _id: string;
      areas: string[];
    }>([
      {
        $match: {
          isActive: true,
        },
      },
      {
        $sort: {
          district: 1,
          area: 1,
        },
      },
      {
        $group: {
          _id: "$district",
          areas: {
            $push: "$area",
          },
        },
      },
      {
        $sort: {
          _id: 1,
        },
      },
    ])
    .toArray();

  return result.map((item) => ({
    district: item._id,
    areas: item.areas,
  }));
}