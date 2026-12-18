
import crypto from "node:crypto";

import { redis } from "../../config/redis.js";
import { env } from "../../config/env.js";

const OTP_TTL_SECONDS = 5 * 60;
const MAX_VERIFY_ATTEMPTS = 5;

const OTP_KEY_PREFIX = "smm:otp:phone:";

function normalizePhone(phone) {
  if (typeof phone !== "string") {
    throw new Error("INVALID_PHONE");
  }

  // This initial implementation supports Indian mobile numbers.
  const normalized = phone.replace(/[\s-]/g, "");

  if (!/^\+91[6-9]\d{9}$/.test(normalized)) {
    throw new Error("INVALID_PHONE");
  }

  return normalized;
}

function hashOtp(phone, otp) {
  return crypto
    .createHmac("sha256", env.OTP_HASH_SECRET)
    .update(`${phone}:${otp}`)
    .digest("hex");
}

function getOtpKey(phone) {
  return `${OTP_KEY_PREFIX}${phone}`;
}

export async function generateOtp(phoneNumber) {
  const phone = normalizePhone(phoneNumber);
  const otp = crypto.randomInt(100000, 1000000).toString();
  const key = getOtpKey(phone);

  const transaction = redis.multi();

  transaction.hset(key, {
    otpHash: hashOtp(phone, otp),
    attempts: "0",
  });

  transaction.expire(key, OTP_TTL_SECONDS);

  const result = await transaction.exec();

  if (!result || result.some(([error]) => error)) {
    throw new Error("OTP_STORAGE_FAILED");
  }

  // Internal use only. Never return this value from a production API.
  return {
    phone,
    otp,
    expiresIn: OTP_TTL_SECONDS,
  };
}

export async function verifyOtp(phoneNumber, submittedOtp) {
  const phone = normalizePhone(phoneNumber);

  if (
    typeof submittedOtp !== "string" ||
    !/^\d{6}$/.test(submittedOtp)
  ) {
    return { verified: false, reason: "INVALID_OTP" };
  }

  const key = getOtpKey(phone);
  const submittedHash = hashOtp(phone, submittedOtp);

  // Verification and attempt counting happen atomically in Redis.
  const script = `
    local storedHash = redis.call("HGET", KEYS[1], "otpHash")

    if not storedHash then
      return -1
    end

    local attempts = tonumber(redis.call("HGET", KEYS[1], "attempts") or "0")

    if attempts >= tonumber(ARGV[2]) then
      redis.call("DEL", KEYS[1])
      return -2
    end

    if storedHash == ARGV[1] then
      redis.call("DEL", KEYS[1])
      return 1
    end

    attempts = redis.call("HINCRBY", KEYS[1], "attempts", 1)

    if attempts >= tonumber(ARGV[2]) then
      redis.call("DEL", KEYS[1])
      return -2
    end

    return 0
  `;

  const result = await redis.eval(
    script,
    1,
    key,
    submittedHash,
    MAX_VERIFY_ATTEMPTS
  );

  if (result === 1) {
    return { verified: true };
  }

  if (result === -1) {
    return { verified: false, reason: "OTP_EXPIRED_OR_NOT_FOUND" };
  }

  if (result === -2) {
    return { verified: false, reason: "TOO_MANY_ATTEMPTS" };
  }

  return { verified: false, reason: "INVALID_OTP" };
}
