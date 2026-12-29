import { Router } from "express";
import multer from "multer";
import { z } from "zod";

import {
  previewBulkImport,
  commitBulkImport,
} from "./admin-import.controller.js";

import {
  whatsappSummary,
  whatsappMessages,
  whatsappEvents,
} from "./admin-whatsapp.controller.js";
import {
  requireAuth,
  requireAdmin,
} from "../auth/auth.middleware.js";

import {
  overview,
  products,
  productById,
  orders,
  createProduct,
  toggleProduct,
  inventory,
  updateOrderStatus,
  updateStock,
} from "./admin.controller.js";

const router = Router();

const bulkUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowed = /\.(xlsx|csv|numbers)$/i.test(
      file.originalname
    );

    if (!allowed) {
      return cb(
        new Error("Only .xlsx, .csv and .numbers files are allowed.")
      );
    }

    cb(null, true);
  },
});

// All admin endpoints, including bulk import, require authentication.
router.use(requireAuth, requireAdmin);
// WhatsApp notification monitoring — admin only.
router.get("/whatsapp/summary", whatsappSummary);

router.get("/whatsapp/messages", whatsappMessages);

router.get("/whatsapp/events", whatsappEvents);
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
function validateOrderId(req, res, next) {
  const result = z.string().uuid().safeParse(req.params.orderId);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid order ID.",
    });
  }

  next();
}
router.get("/overview", overview);

router.get("/products", products);

router.get(
  "/products/:productId",
  validateProductId,
  productById
);

router.get("/orders", orders);

router.post(
  "/products/bulk/preview",
  bulkUpload.single("file"),
  previewBulkImport
);

router.post(
  "/products/bulk/commit",
  commitBulkImport
);

router.post("/products", createProduct);

router.patch(
  "/products/:productId/status",
  validateProductId,
  toggleProduct
);

router.get("/inventory", inventory);

router.patch("/inventory/:variantId", updateStock);
router.patch(
  "/orders/:orderId/status",
  validateOrderId,
  updateOrderStatus
);
export default router;