import {Router} from "express";
import multer from "multer";

import {
  previewBulkImport,
  commitBulkImport,
} from "./admin-import.controller.js";
import {requireAuth,requireAdmin} from "../auth/auth.middleware.js";
import {overview,products,orders,createProduct,toggleProduct,inventory,updateStock} from "./admin.controller.js";
const router=Router();
const bulkUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowed = /\.(xlsx|csv|numbers)$/i.test(file.originalname);
    if (!allowed) {
      return cb(new Error("Only .xlsx, .csv and .numbers files are allowed."));
    }

    cb(null, true);
  },
});

router.post(
  "/products/bulk/preview",
  bulkUpload.single("file"),
  previewBulkImport
);

router.post(
  "/products/bulk/commit",
  commitBulkImport
);
router.use(requireAuth,requireAdmin);
router.get("/overview",overview);
router.get("/products",products);
router.get("/orders",orders);
router.post("/products",createProduct);
router.patch("/products/:productId/status",toggleProduct);
router.get("/inventory",inventory);
router.patch("/inventory/:variantId",updateStock);
export default router;
