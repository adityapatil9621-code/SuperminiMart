
import { fileTypeFromBuffer } from "file-type";

import { prisma } from "../../config/database.js";
import { cloudinary } from "../../config/cloudinary.js";
import { logger } from "../../shared/logger.js";

const ALLOWED_FILE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function createHttpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "super-mini-mart/products",
        resource_type: "image",
        unique_filename: true,
      },
      (error, result) => {
        if (error) return reject(error);

        if (!result?.secure_url || !result?.public_id) {
          return reject(new Error("Invalid Cloudinary upload response."));
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export async function uploadProductImageService(
  productId,
  file,
  altText
) {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    throw createHttpError("Valid image file is required.", 400);
  }

  // Verify actual file signature.
  const detectedType = await fileTypeFromBuffer(file.buffer);

  if (
    !detectedType ||
    !ALLOWED_FILE_TYPES.has(detectedType.mime) ||
    detectedType.mime !== file.mimetype
  ) {
    throw createHttpError("Invalid image file.", 400);
  }

  // Verify product exists and is active.
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      isActive: true,
    },
    select: {
      id: true,
    },
  });

  if (!product) {
    throw createHttpError("Active product not found.", 404);
  }

  // Upload image to Cloudinary.
  const uploaded = await uploadToCloudinary(file.buffer);

  try {
    // Persist image metadata in PostgreSQL.
    const image = await prisma.productImage.create({
      data: {
        productId,
        imageUrl: uploaded.secure_url,
        publicId: uploaded.public_id,
        altText: altText || null,
      },
    });

    return image;
  } catch (error) {
    // Roll back Cloudinary asset if database persistence fails.
    try {
      await cloudinary.uploader.destroy(uploaded.public_id, {
        resource_type: "image",
        invalidate: true,
      });
    } catch (cleanupError) {
      logger.error(
        {
          publicId: uploaded.public_id,
          error: cleanupError.message,
        },
        "Failed to clean up Cloudinary image after database failure"
      );
    }

    throw error;
  }
}
