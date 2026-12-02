import "server-only";

import { Buffer } from "node:buffer";
import { v2 as cloudinary } from "cloudinary";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { env } from "@/lib/config/env";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const ALLOWED_UPLOAD_FOLDERS = {
  products: "kinzo/products",
  banners: "kinzo/banners",
  categories: "kinzo/categories",
} as const;

export type UploadFolderKey = keyof typeof ALLOWED_UPLOAD_FOLDERS;

const ALLOWED_PUBLIC_ID_PREFIXES = [
  "kinzo/products/",
  "kinzo/banners/",
  "kinzo/categories/",
] as const;

function isAllowedPublicId(publicId: unknown): publicId is string {
  return (
    typeof publicId === "string" &&
    ALLOWED_PUBLIC_ID_PREFIXES.some((prefix) => publicId.startsWith(prefix)) &&
    !publicId.includes("..") &&
    publicId.length <= 500
  );
}

export class ProductImageUploadError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ProductImageUploadError";
  }
}

let uploadRateLimiter: Ratelimit | null = null;

function getUploadRateLimiter(): Ratelimit {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new ProductImageUploadError(
      "Image upload service is temporarily unavailable.",
      503,
    );
  }

  if (!uploadRateLimiter) {
    const redis = new Redis({ url, token });

    uploadRateLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "10 m"),
      prefix: "kinzo:admin-product-image-upload",
    });
  }

  return uploadRateLimiter;
}

function validateImageBytes(
  buffer: Buffer,
  mimeType: string,
): void {
  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isPng =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

  const isWebp =
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  const matchesMimeType =
    (mimeType === "image/jpeg" && isJpeg) ||
    (mimeType === "image/png" && isPng) ||
    (mimeType === "image/webp" && isWebp);

  if (!matchesMimeType) {
    throw new ProductImageUploadError(
      "Invalid image file. Please upload a valid JPEG, PNG, or WebP image.",
      400,
    );
  }
}

async function checkUploadLimit(userId: string): Promise<void> {
  try {
    const limiter = getUploadRateLimiter();
    const result = await limiter.limit(userId);

    if (!result.success) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((result.reset - Date.now()) / 1000),
      );

      throw new ProductImageUploadError(
        "Upload limit reached. Please try again after the cooldown.",
        429,
        retryAfterSeconds,
      );
    }
  } catch (error) {
    if (error instanceof ProductImageUploadError) {
      if (error.statusCode === 503 && env.NODE_ENV !== "production") {
        console.warn(
          `[KINZO upload] Upstash Redis unavailable; bypassing upload rate limit in ${env.NODE_ENV}.`,
        );
        return;
      }
      throw error;
    }

    if (env.NODE_ENV !== "production") {
      console.warn(
        `[KINZO upload] Upstash Redis error; bypassing upload rate limit in ${env.NODE_ENV}.`,
      );
      return;
    }

    throw new ProductImageUploadError(
      "Image upload service is temporarily unavailable.",
      503,
    );
  }
}

export async function uploadProductImage(
  file: File,
  userId: string,
  folderKey: UploadFolderKey = "products",
) {
  if (!env.CLOUDINARY_CLOUD_NAME ||
      !env.CLOUDINARY_API_KEY ||
      !env.CLOUDINARY_API_SECRET) {
    throw new ProductImageUploadError(
      "Image upload service is not configured.",
      503,
    );
  }

  if (!file.size || file.size > MAX_FILE_SIZE) {
    throw new ProductImageUploadError(
      "Image size must be greater than 0 and no more than 5 MB.",
      400,
    );
  }

  if (!ALLOWED_MIME_TYPES.includes(
    file.type as (typeof ALLOWED_MIME_TYPES)[number],
  )) {
    throw new ProductImageUploadError(
      "Only JPEG, PNG, and WebP images are allowed.",
      400,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  validateImageBytes(buffer, file.type);

  await checkUploadLimit(userId);

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  try {
    return await new Promise<{
      imageUrl: string;
      publicId: string;
      width: number;
      height: number;
      format: string;
      bytes: number;
    }>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: ALLOWED_UPLOAD_FOLDERS[folderKey] ?? "kinzo/products",
          context: { kinzo_uploader_id: userId },
          resource_type: "image",
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
          unique_filename: true,
          overwrite: false,
        },
        (error, result) => {
          if (error || !result?.secure_url) {
            reject(
              new ProductImageUploadError(
                "Image upload failed. Please try again.",
                503,
              ),
            );
            return;
          }

          resolve({
            imageUrl: result.secure_url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
            format: result.format,
            bytes: result.bytes,
          });
        },
      );

      uploadStream.end(buffer);
    });
  } catch (error) {
    if (error instanceof ProductImageUploadError) {
      throw error;
    }

    throw new ProductImageUploadError(
      "Image upload failed. Please try again.",
      503,
    );
  }
}


export async function verifyUploadedProductImage(
  publicId: string,
  imageUrl: string,
  userId: string,
): Promise<void> {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new ProductImageUploadError("Image upload service is not configured.", 503);
  }

  if (
    !isAllowedPublicId(publicId) ||
    typeof imageUrl !== "string" ||
    imageUrl.length > 2048
  ) {
    throw new ProductImageUploadError("Invalid product image reference.", 400);
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  try {
    const resource = await cloudinary.api.resource(publicId, {
      resource_type: "image",
    });

    const verified = resource as {
      secure_url?: string;
      context?: { custom?: Record<string, string> };
    };

    if (verified.context?.custom?.kinzo_uploader_id !== userId) {
      throw new ProductImageUploadError("You are not allowed to use this image.", 403);
    }

    if (!verified.secure_url || verified.secure_url !== imageUrl) {
      throw new ProductImageUploadError("Image URL verification failed.", 400);
    }
  } catch (error) {
    if (error instanceof ProductImageUploadError) throw error;
    throw new ProductImageUploadError("Unable to verify the uploaded image.", 503);
  }
}
export async function deleteUploadedProductImage(
  publicId: string,
  userId: string,
): Promise<void> {
  if (
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    throw new ProductImageUploadError(
      "Image upload service is not configured.",
      503,
    );
  }

  if (!isAllowedPublicId(publicId)) {
    throw new ProductImageUploadError(
      "Invalid product image reference.",
      400,
    );
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  try {
    const resource = await cloudinary.api.resource(publicId, {
      resource_type: "image",
    });

    const context = (
      resource as {
        context?: {
          custom?: Record<string, string>;
        };
      }
    ).context;

    if (context?.custom?.kinzo_uploader_id !== userId) {
      throw new ProductImageUploadError(
        "You are not allowed to delete this image.",
        403,
      );
    }

    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });

    if (result.result !== "ok" && result.result !== "not found") {
      throw new ProductImageUploadError(
        "Image cleanup failed. Please try again.",
        503,
      );
    }
  } catch (error) {
    if (error instanceof ProductImageUploadError) {
      throw error;
    }

    throw new ProductImageUploadError(
      "Unable to verify or delete the uploaded image.",
      503,
    );
  }
}
