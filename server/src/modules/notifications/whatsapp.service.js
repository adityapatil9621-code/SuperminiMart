import { env } from "../../config/env.js";
import { logger } from "../../shared/logger.js";

const ALLOWED_TEMPLATES = new Set([
  "order_confirmed",
  "order_preparing",
  "order_out_for_delivery",
  "order_ready_for_pickup",
  "order_delivered",
  "order_cancelled",
]);

function normalizePhoneNumber(phone) {
  if (typeof phone !== "string") {
    throw new Error("A valid WhatsApp recipient phone number is required.");
  }

  // Meta expects the country code and number without + or punctuation.
  const normalized = phone.replace(/\D/g, "");

  if (!/^[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error("Invalid WhatsApp recipient phone number.");
  }

  return normalized;
}

export async function sendWhatsAppTemplate({
  to,
  templateName,
  parameters = [],
  languageCode = "en_US",
}) {
  if (!env.WHATSAPP_ENABLED) {
    logger.info("WhatsApp sending is disabled.");
    return {
      skipped: true,
      reason: "WHATSAPP_DISABLED",
    };
  }

  if (!ALLOWED_TEMPLATES.has(templateName)) {
    throw new Error(`Unsupported WhatsApp template: ${templateName}`);
  }

  if (!Array.isArray(parameters)) {
    throw new Error("Template parameters must be an array.");
  }

  if (
    parameters.some(
      (parameter) =>
        typeof parameter !== "string" ||
        parameter.length === 0 ||
        parameter.length > 1000
    )
  ) {
    throw new Error("Invalid WhatsApp template parameter.");
  }

  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(languageCode)) {
    throw new Error("Invalid WhatsApp template language code.");
  }

  const recipient = normalizePhoneNumber(to);

  const template = {
    name: templateName,
    language: {
      code: languageCode,
    },
  };

  if (parameters.length > 0) {
    template.components = [
      {
        type: "body",
        parameters: parameters.map((value) => ({
          type: "text",
          text: value,
        })),
      },
    ];
  }

  const url =
    `https://graph.facebook.com/` +
    `${env.WHATSAPP_API_VERSION}/` +
    `${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  let response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    logger.error(
      {
        err: error,
        templateName,
      },
      "WhatsApp API request failed"
    );

    throw new Error("Could not connect to WhatsApp Cloud API.");
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("WhatsApp API returned an invalid response.");
  }

  if (!response.ok) {
    logger.error(
      {
        status: response.status,
        errorCode: result?.error?.code,
        errorType: result?.error?.type,
        templateName,
      },
      "WhatsApp message sending failed"
    );

    const error = new Error(
      result?.error?.message || "WhatsApp message sending failed."
    );

    error.statusCode = response.status;
    error.providerCode = result?.error?.code;

    throw error;
  }

  const messageId = result?.messages?.[0]?.id;

  if (!messageId) {
    throw new Error(
      "WhatsApp API did not return a message ID."
    );
  }

  logger.info(
    {
      messageId,
      templateName,
    },
    "WhatsApp template message accepted by Meta"
  );

  return {
    success: true,
    messageId,
    recipient,
    templateName,
  };
}

export async function sendWhatsAppOtp({ to, otp }) {
  if (!env.WHATSAPP_ENABLED) {
    throw new Error("WHATSAPP_DISABLED");
  }

  if (!/^\d{6}$/.test(otp)) {
    throw new Error("INVALID_OTP_FORMAT");
  }

  const recipient = normalizePhoneNumber(to);

  const template = {
    name: env.WHATSAPP_AUTH_OTP_TEMPLATE,
    language: {
      code: env.WHATSAPP_AUTH_OTP_LANGUAGE,
    },
    components: [
      {
        type: "body",
        parameters: [
          {
            type: "text",
            text: otp,
          },
        ],
      },
      {
        type: "button",
        sub_type: "url",
        index: "0",
        parameters: [
          {
            type: "text",
            text: otp,
          },
        ],
      },
    ],
  };

  const url =
    `https://graph.facebook.com/` +
    `${env.WHATSAPP_API_VERSION}/` +
    `${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipient,
      type: "template",
      template,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.messages?.[0]?.id) {
    logger.error(
      {
        status: response.status,
        errorCode: result?.error?.code,
        templateName: env.WHATSAPP_AUTH_OTP_TEMPLATE,
      },
      "WhatsApp authentication OTP delivery failed"
    );

    throw new Error("WHATSAPP_OTP_DELIVERY_FAILED");
  }

  logger.info(
    {
      messageId: result.messages[0].id,
      templateName: env.WHATSAPP_AUTH_OTP_TEMPLATE,
    },
    "WhatsApp authentication OTP accepted by Meta"
  );

  return {
    success: true,
    messageId: result.messages[0].id,
  };
}
