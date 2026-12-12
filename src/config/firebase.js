import { initializeApp, getApps, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

import { env } from "./env.js";
import { logger } from "../shared/logger.js";

const firebaseApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: applicationDefault(),
        projectId: env.FIREBASE_PROJECT_ID,
      });

export const firebaseAuth = getAuth(firebaseApp);

logger.info("Firebase Admin initialized");