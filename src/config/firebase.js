import admin from "firebase-admin";
import { logger } from "../shared/logger.js";
import { env } from "./env.js";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: env.FIREBASE_PROJECT_ID,
  });
}

export const firebaseAuth = admin.auth();

logger.info("Firebase Admin initialized");