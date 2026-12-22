import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  createOrder,
  getOrder,
  listCustomerOrders,
} from "./checkout.controller.js";

const router = Router();

router.use(requireAuth);

router.post("/", createOrder);
router.get("/orders", listCustomerOrders);
router.get("/:orderId", getOrder);

export default router;