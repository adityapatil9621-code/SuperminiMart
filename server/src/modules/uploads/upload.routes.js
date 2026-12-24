import { Router } from "express";
import { z } from "zod";

import {
  requireAuth,
  requireAdmin,
} from "../auth/auth.middleware.js";

import {
  uploadProductImage,
} from "./upload.middleware.js";

import {
  uploadProductImageController,
  deleteProductImageController,
  reorderProductImagesController,
} from "./upload.controller.js";
const router = Router();

function validateProductId(req, res, next) {
  const result = z.string().uuid().safeParse(req.params.productId);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid product ID.",
    });
  }

  next();
}

router.post(
  "/products/:productId/images",
  requireAuth,
  requireAdmin,
  validateProductId,
  uploadProductImage,
  uploadProductImageController
);
router.delete(
  "/products/:productId/images/:imageId",
  requireAuth,
  requireAdmin,
  validateProductId,
  (req, res, next) => {
    const result = z.string().uuid().safeParse(req.params.imageId);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid image ID.",
      });
    }

    next();
  },
  deleteProductImageController
);

router.patch(
  "/products/:productId/images/reorder",
  requireAuth,
  requireAdmin,
  validateProductId,
  (req, res, next) => {
    const result = z.object({
      imageIds: z.array(z.string().uuid()).min(1).max(6),
    }).safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid image order.",
        errors: result.error.issues,
      });
    }

    next();
  },
  reorderProductImagesController
);
export default router;