import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
  ProductImageUploadError,
  uploadProductImage,
  deleteUploadedProductImage,
  type UploadFolderKey,
} from "@/lib/upload/cloudinary.service";

export const runtime = "nodejs";

const MAX_UPLOAD_REQUEST_BYTES = 6 * 1024 * 1024;

async function readBoundedFormData(
  request: NextRequest,
  maxBytes: number,
): Promise<FormData> {
  if (!request.body) {
    throw new ProductImageUploadError("Empty upload request.", 400);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new ProductImageUploadError(
          "Upload request is too large. Maximum request size is 6 MB.",
          413,
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const contentType = request.headers.get("content-type") ?? "";
  return new Request("http://localhost/upload", {
    method: "POST",
    headers: { "content-type": contentType },
    body: combined,
  }).formData();
}

async function authorizeAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      error: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      ),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      error: NextResponse.json(
        { success: false, message: "Admin access required." },
        { status: 403 },
      ),
    };
  }

  return { user };
}

export async function POST(request: NextRequest) {
  const auth = await authorizeAdmin(request);

  if ("error" in auth) {
    return auth.error;
  }

  try {
    const contentLength = request.headers.get("content-length");

    if (contentLength !== null) {
      const requestSize = Number(contentLength);

      if (!Number.isSafeInteger(requestSize) || requestSize < 0) {
        return NextResponse.json(
          { success: false, message: "Invalid request size." },
          { status: 400 },
        );
      }

      if (requestSize > MAX_UPLOAD_REQUEST_BYTES) {
        return NextResponse.json(
          { success: false, message: "Upload request is too large. Maximum request size is 6 MB." },
          { status: 413 },
        );
      }
    }

    const formData = await readBoundedFormData(request, MAX_UPLOAD_REQUEST_BYTES);
    const file = formData.get("file");
    const rawFolder = formData.get("folder");
    const folder: UploadFolderKey =
      rawFolder === "banners" || rawFolder === "categories"
        ? rawFolder
        : "products";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Please select an image file." },
        { status: 400 },
      );
    }

    const result = await uploadProductImage(file, auth.user.id, folder);

    return NextResponse.json(
      {
        success: true,
        message: "Product image uploaded successfully.",
        data: result,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ProductImageUploadError) {
      const response = NextResponse.json(
        {
          success: false,
          message: error.message,
          ...(error.retryAfterSeconds
            ? { retryAfterSeconds: error.retryAfterSeconds }
            : {}),
        },
        { status: error.statusCode },
      );

      if (error.retryAfterSeconds) {
        response.headers.set(
          "Retry-After",
          String(error.retryAfterSeconds),
        );
      }

      return response;
    }

    return apiErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authorizeAdmin(request);

  if ("error" in auth) {
    return auth.error;
  }

  try {
    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      !("publicId" in body) ||
      typeof body.publicId !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid image reference." },
        { status: 400 },
      );
    }

    await deleteUploadedProductImage(body.publicId, auth.user.id);

    return NextResponse.json({
      success: true,
      message: "Product image cleaned up successfully.",
    });
  } catch (error) {
    if (error instanceof ProductImageUploadError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.statusCode },
      );
    }

    return apiErrorResponse(error);
  }
}


