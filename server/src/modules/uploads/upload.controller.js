import { uploadProductImageService } from "./upload.service.js";

export async function uploadProductImageController(req, res) {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Product image is required.",
    });
  }

  const altText =
    typeof req.body.altText === "string"
      ? req.body.altText.trim().slice(0, 200)
      : null;

  const image = await uploadProductImageService(
    req.params.productId,
    req.file,
    altText
  );

  return res.status(201).json({
    success: true,
    message: "Product image uploaded successfully.",
    data: image,
  });
}