
import { Router } from "express";

import { requireAuth } from "../auth/auth.middleware.js";

import {
  getAddresses,
  createAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} from "./address.controller.js";

const router = Router();

// All address routes require authentication
router.use(requireAuth);

// Get all addresses belonging to the logged-in user
router.get("/", getAddresses);

// Add a new address
router.post("/", createAddress);

// Update an existing address
router.patch("/:id", updateAddress);

// Set an address as default
router.patch("/:id/default", setDefaultAddress);

// Delete an address
router.delete("/:id", deleteAddress);

export default router;
