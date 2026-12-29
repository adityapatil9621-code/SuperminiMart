import { Router } from "express";
import express from "express";
import {
  verifyWhatsAppWebhook,
  receiveWhatsAppWebhook,
} from "./whatsapp.webhook.controller.js";

const router = Router();

router.get("/", verifyWhatsAppWebhook);

router.post(
  "/",
  express.raw({
    type: "application/json",
    limit: "1mb",
  }),
  receiveWhatsAppWebhook
);

export default router;