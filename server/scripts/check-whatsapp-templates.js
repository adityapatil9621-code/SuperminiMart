import "dotenv/config";

const apiVersion = process.env.WHATSAPP_API_VERSION;
const businessAccountId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

if (!apiVersion || !businessAccountId || !accessToken) {
  console.error(
    "Missing WHATSAPP_API_VERSION, WHATSAPP_BUSINESS_ACCOUNT_ID or WHATSAPP_ACCESS_TOKEN in server/.env"
  );
  process.exit(1);
}

const url = new URL(
  `https://graph.facebook.com/${apiVersion}/${businessAccountId}/message_templates`
);
url.searchParams.set(
  "fields",
  "name,status,category,language,components"
);
url.searchParams.set("limit", "100");

try {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(15000),
  });

  const payload = await response.json();

  if (!response.ok) {
    console.error("Meta template lookup failed:");
    console.error(
      JSON.stringify(
        {
          status: response.status,
          error: payload?.error
            ? {
                message: payload.error.message,
                type: payload.error.type,
                code: payload.error.code,
                error_subcode: payload.error.error_subcode,
              }
            : payload,
        },
        null,
        2
      )
    );
    process.exit(1);
  }

  const templates = (payload.data || []).map((template) => {
    const body = template.components?.find(
      (component) => component.type === "BODY"
    );

    const bodyText = body?.text || "";
    const numberedVariables = [
      ...bodyText.matchAll(/\\{\\{(\\d+)\\}\\}/g),
    ].map((match) => Number(match[1]));

    return {
      name: template.name,
      status: template.status,
      category: template.category,
      language: template.language,
      bodyText,
      bodyVariableCount: numberedVariables.length
        ? Math.max(...numberedVariables)
        : 0,
      components: template.components,
    };
  });

  console.log(JSON.stringify(templates, null, 2));
  console.log(
    `\\nLoaded ${templates.length} WhatsApp templates from Meta.`
  );
} catch (error) {
  console.error("Could not reach Meta Graph API:", error.message);
  process.exit(1);
}
