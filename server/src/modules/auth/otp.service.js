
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

const OTP_PENDING_KEY_PREFIX = "smm:otp:pending:";
const OTP_COOLDOWN_KEY_PREFIX = "smm:otp:cooldown:";

export async function createOtpChallenge(phoneNumber) {
  const phone = normalizePhone(phoneNumber);
  const otp = crypto.randomInt(100000, 1000000).toString();

  return {
    phone,
    otp,
    expiresIn: OTP_TTL_SECONDS,
  };
}

export async function reserveOtpRequest(phoneNumber) {
  const phone = normalizePhone(phoneNumber);
  const result = await redis.set(
    `${OTP_COOLDOWN_KEY_PREFIX}${phone}`,
    "1",
    "EX",
    60,
    "NX"
  );

  return result === "OK";
}

export async function releaseOtpRequest(phoneNumber) {
  const phone = normalizePhone(phoneNumber);
  await redis.del(`${OTP_COOLDOWN_KEY_PREFIX}${phone}`);
}

export async function stageOtp(phoneNumber, otp) {
  const phone = normalizePhone(phoneNumber);
  if (typeof otp !== "string" || !/^\\d{6}$/.test(otp)) {
    throw new Error("INVALID_OTP_FORMAT");
  }

  const key = `${OTP_PENDING_KEY_PREFIX}${phone}`;
  const transaction = redis.multi();
  transaction.hset(key, {
    otpHash: hashOtp(phone, otp),
    attempts: "0",
  });
  transaction.expire(key, 60);

  const result = await transaction.exec();
  if (!result || result.some(([error]) => error)) {
    throw new Error("OTP_STORAGE_FAILED");
  }
}

export async function activateStagedOtp(phoneNumber) {
  const phone = normalizePhone(phoneNumber);
  const pendingKey = `${OTP_PENDING_KEY_PREFIX}${phone}`;
  const activeKey = getOtpKey(phone);

  const exists = await redis.exists(pendingKey);
  if (!exists) throw new Error("OTP_STAGE_MISSING");

  await redis.rename(pendingKey, activeKey);
  await redis.expire(activeKey, OTP_TTL_SECONDS);
}

export async function discardStagedOtp(phoneNumber) {
  const phone = normalizePhone(phoneNumber);
  await redis.del(`${OTP_PENDING_KEY_PREFIX}${phone}`);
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
