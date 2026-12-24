

import {
  uploadProductImageService,
  deleteProductImageService,
  reorderProductImagesService,
} from "./upload.service.js";

export async function deleteProductImageController(req, res) {
  const result = await deleteProductImageService(
    req.params.productId,
    req.params.imageId
  );

  return res.status(200).json({
    success: true,
    message: "Product image deleted successfully.",
    data: result,
  });
}

export async function reorderProductImagesController(req, res) {
  const images = await reorderProductImagesService(
    req.params.productId,
    req.body.imageIds
  );

  return res.status(200).json({
    success: true,
    message: "Product images reordered successfully.",
    data: images,
  });
}

export async function uploadProductImageController(req, res) {
  const files = [
    ...(req.files?.image || []),
    ...(req.files?.images || []),
  ];

  if (files.length === 0) {
    return res.status(400).json({
      success: false,
      message: "At least one product image is required.",
    });
  }

  if (files.length > 6) {
    return res.status(400).json({
      success: false,
      message: "You can upload a maximum of 6 images.",
    });
  }

  const altText =
    typeof req.body.altText === "string"
      ? req.body.altText.trim().slice(0, 200)
      : null;

  const uploadedImages = [];

  for (const file of files) {
    const image = await uploadProductImageService(
      req.params.productId,
      file,
      altText
    );

    uploadedImages.push(image);
  }

  return res.status(201).json({
    success: true,
    message: `${uploadedImages.length} image(s) uploaded successfully.`,
    data: uploadedImages,
  });
}