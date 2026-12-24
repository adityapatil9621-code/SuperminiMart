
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
          return reject(
            new Error("Invalid Cloudinary upload response.")
          );
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

async function validateImageFile(file) {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    throw createHttpError("Valid image file is required.", 400);
  }

  const detectedType = await fileTypeFromBuffer(file.buffer);

  if (
    !detectedType ||
    !ALLOWED_FILE_TYPES.has(detectedType.mime) ||
    detectedType.mime !== file.mimetype
  ) {
    throw createHttpError("Invalid image file.", 400);
  }
}

export async function uploadProductImageService(
  productId,
  file,
  altText
) {
  await validateImageFile(file);

  // Admins can manage images even when a product is inactive.
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });

  if (!product) {
    throw createHttpError("Product not found.", 404);
  }

  const lastImage = await prisma.productImage.findFirst({
    where: { productId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  const nextSortOrder = (lastImage?.sortOrder ?? -1) + 1;

  const uploaded = await uploadToCloudinary(file.buffer);

  try {
    return await prisma.productImage.create({
      data: {
        productId,
        imageUrl: uploaded.secure_url,
        publicId: uploaded.public_id,
        altText: altText || null,
        sortOrder: nextSortOrder,
      },
    });
  } catch (error) {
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

// Delete one image belonging to the specified product.
export async function deleteProductImageService(
  productId,
  imageId
) {
  const image = await prisma.productImage.findFirst({
    where: {
      id: imageId,
      productId,
    },
  });

  if (!image) {
    throw createHttpError("Product image not found.", 404);
  }

  // Delete database record first. Cloudinary cleanup is retried
  // operationally if the remote deletion fails.
  await prisma.productImage.delete({
    where: { id: imageId },
  });

  try {
    const result = await cloudinary.uploader.destroy(
      image.publicId,
      {
        resource_type: "image",
        invalidate: true,
      }
    );

    if (
      result.result !== "ok" &&
      result.result !== "not found"
    ) {
      logger.error(
        {
          publicId: image.publicId,
          result: result.result,
        },
        "Cloudinary image cleanup was not confirmed"
      );
    }
  } catch (error) {
    logger.error(
      {
        publicId: image.publicId,
        error: error.message,
      },
      "Failed to delete image from Cloudinary"
    );
  }

  // Re-index remaining images so the first image is primary.
  const remainingImages = await prisma.productImage.findMany({
    where: { productId },
    orderBy: [
      { sortOrder: "asc" },
      { createdAt: "asc" },
    ],
    select: { id: true },
  });

  await prisma.$transaction(
    remainingImages.map((image, index) =>
      prisma.productImage.update({
        where: { id: image.id },
        data: { sortOrder: index },
      })
    )
  );

  return {
    deletedImageId: imageId,
    remainingImages: remainingImages.length,
  };
}

// Reorder images. The first ID becomes the primary image.
export async function reorderProductImagesService(
  productId,
  imageIds
) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });

  if (!product) {
    throw createHttpError("Product not found.", 404);
  }

  if (
    !Array.isArray(imageIds) ||
    imageIds.length === 0 ||
    new Set(imageIds).size !== imageIds.length
  ) {
    throw createHttpError(
      "Provide a non-empty list of unique image IDs.",
      400
    );
  }

  const existingImages = await prisma.productImage.findMany({
    where: { productId },
    select: { id: true },
  });

  const existingIds = new Set(
    existingImages.map((image) => image.id)
  );

  if (
    imageIds.length !== existingIds.size ||
    imageIds.some((id) => !existingIds.has(id))
  ) {
    throw createHttpError(
      "Image IDs must include every image belonging to this product exactly once.",
      400
    );
  }

  await prisma.$transaction(
    imageIds.map((id, index) =>
      prisma.productImage.update({
        where: { id },
        data: { sortOrder: index },
      })
    )
  );

  return prisma.productImage.findMany({
    where: { productId },
    orderBy: { sortOrder: "asc" },
  });
}
