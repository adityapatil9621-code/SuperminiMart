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

export default router;