// Meta WhatsApp Business Cloud API dispatcher for SHAHUJI FOOD
// Fixed recipient enforced on backend — never exposed or editable in frontend.

export const FIXED_WHATSAPP_RECIPIENT = '+919960509135';
const FIXED_WHATSAPP_DIGITS = '919960509135';

const sentIdempotencyCache = new Set();

export async function sendWhatsAppCloudNotification({
  eventType,
  referenceId,
  tableNumber,
  message,
  idempotencyKey,
  templateParams,
}) {
  if (idempotencyKey && sentIdempotencyCache.has(idempotencyKey)) {
    return {
      status: 'sent',
      deduplicated: true,
      recipient: FIXED_WHATSAPP_RECIPIENT,
    };
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const orderTemplate = process.env.WHATSAPP_ORDER_TEMPLATE_NAME;
  const assistTemplate = process.env.WHATSAPP_ASSIST_TEMPLATE_NAME;

  if (!accessToken || !phoneNumberId) {
    return {
      status: 'queued_backend_required',
      recipient: FIXED_WHATSAPP_RECIPIENT,
      error:
        'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not configured in server/.env.',
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  // Use approved WhatsApp template when configured; otherwise send session text message
  const templateName = eventType === 'order' ? orderTemplate : assistTemplate;

  const body = templateName
    ? {
        messaging_product: 'whatsapp',
        to: FIXED_WHATSAPP_DIGITS,
        type: 'template',
        template: {
          name: templateName,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
          components: templateParams
            ? [
                {
                  type: 'body',
                  parameters: templateParams.map((text) => ({
                    type: 'text',
                    text: String(text),
                  })),
                },
              ]
            : undefined,
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: FIXED_WHATSAPP_DIGITS,
        type: 'text',
        text: {
          preview_url: false,
          body: message,
        },
      };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        status: 'failed',
        recipient: FIXED_WHATSAPP_RECIPIENT,
        error: data?.error?.message || `Meta Cloud API HTTP ${response.status}`,
      };
    }

    if (idempotencyKey) {
      sentIdempotencyCache.add(idempotencyKey);
    }

    return {
      status: 'sent',
      recipient: FIXED_WHATSAPP_RECIPIENT,
      messageId: data?.messages?.[0]?.id,
      referenceId,
      tableNumber,
    };
  } catch (err) {
    return {
      status: 'failed',
      recipient: FIXED_WHATSAPP_RECIPIENT,
      error: err instanceof Error ? err.message : 'Network error calling Meta Cloud API',
    };
  }
}
