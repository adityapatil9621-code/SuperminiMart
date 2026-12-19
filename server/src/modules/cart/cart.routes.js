
import { Router } from "express";

import { requireAuth } from "../auth/auth.middleware.js";

import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "./cart.controller.js";

const router = Router();

router.use(requireAuth);

function validateItemId(req, res, next) {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      req.params.id
    );

  if (!isUuid) {
    return res.status(400).json({
      success: false,
      message: "Invalid cart item ID.",
    });
  }

  next();
}

router.get("/", getCart);

router.post("/items", addCartItem);

router.patch("/items/:id", validateItemId, updateCartItem);

router.delete("/items/:id", validateItemId, removeCartItem);

router.delete("/", clearCart);

export default router;
