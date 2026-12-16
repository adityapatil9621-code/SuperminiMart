import { Router } from "express";

import {
  listProducts,
  getProduct,
} from "./product.controller.js";

import {
  validateProductQuery,
  validateProductSlug,
} from "./product.validation.js";

const router = Router();

router.get("/", validateProductQuery, listProducts);

router.get("/:slug", validateProductSlug, getProduct);

export default router;