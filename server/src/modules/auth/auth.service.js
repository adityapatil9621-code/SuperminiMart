import crypto from "node:crypto";
import { prisma } from "../../config/database.js";
import { firebaseAuth } from "../../config/firebase.js";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createUserSession(idToken, metadata = {}) {
  const decoded = await firebaseAuth.verifyIdToken(idToken, true);

  const phone = decoded.phone_number;

  if (!phone) {
     const error = new Error("A verified phone number is required.");
     error.status = 400;
     error.code = "PHONE_NUMBER_REQUIRED";
     throw error;
  }

  const user = await prisma.user.upsert({
    where: { firebaseUid: decoded.uid },
    update: {
      phone,
      ...(decoded.name ? { name: decoded.name } : {}),
      ...(decoded.email ? { email: decoded.email } : {}),
    },
    create: {
      firebaseUid: decoded.uid,
      phone,
      name: decoded.name ?? null,
      email: decoded.email ?? null,
      role: "CUSTOMER",
    },
  });

  if (!user.isActive) {
    throw new Error("USER_DISABLED");
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.authSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt,
      userAgent: metadata.userAgent ?? null,
      ipAddress: metadata.ipAddress ?? null,
    },
  });

  return {
    user: {
      id: user.id,
      phone: user.phone,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token: rawToken,
    expiresAt,
  };
}
export async function createPhoneUserSession(phone, metadata = {}) {
  const user = await prisma.user.upsert({
    where: { phone },
    update: {},
    create: {
      phone,
      firebaseUid: null,
      role: "CUSTOMER",
    },
  });

  if (!user.isActive) {
    throw new Error("USER_DISABLED");
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.authSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt,
      userAgent: metadata.userAgent ?? null,
      ipAddress: metadata.ipAddress ?? null,
    },
  });

  return {
    user: {
      id: user.id,
      phone: user.phone,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token: rawToken,
    expiresAt,
  };
}

export async function findSession(rawToken) {
  const tokenHash = hashToken(rawToken);

  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !session.user.isActive
  ) {
    return null;
  }

  return session;
}

export async function revokeSession(rawToken) {
  await prisma.authSession.updateMany({
    where: {
      tokenHash: hashToken(rawToken),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}