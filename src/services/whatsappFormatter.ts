import { FIXED_WHATSAPP_NUMBER } from '../data/shahujiMenuSeed';
import { db } from '../db/shahujiDb';
import { AssistanceRequest, NotificationLog, Order } from '../types/restaurant';
import { apiUrl } from './backendSync';

function formatTime12h(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatOrderWhatsAppMessage(order: Order): string {
  const itemLines = order.items
    .map((item) => {
      const portionNote =
        item.portion !== 'Regular' ? ` (${item.portion})` : '';
      return `${item.quantity} × ${item.name}${portionNote} – ₹${item.lineTotal}`;
    })
    .join('\n');

  const lines = [
    '🔔 SHAHUJI FOOD – NEW ORDER RECEIVED!',
    '',
    `Order ID: ${order.id}`,
    `Table Number: ${order.tableNumber}`,
    '',
    'ORDER DETAILS:',
    itemLines,
    '',
    '----------------------------',
    `Subtotal: ₹${order.subtotal}`,
  ];

  if (order.discountAmount > 0) {
    lines.push(`Discount: -₹${order.discountAmount}`);
  }
  if (order.taxAmount > 0) {
    lines.push(`Taxes: ₹${order.taxAmount}`);
  }

  lines.push(
    `Total Amount: ₹${order.finalAmount}`,
    `Order Status: ${order.status}`,
    `Order Time: ${formatTime12h(order.createdAt)}`,
    '',
    'Please check your SmartDine dashboard.'
  );

  return lines.join('\n');
}

export function formatAssistanceWhatsAppMessage(req: AssistanceRequest): string {
  return [
    '🔔 CUSTOMER ASSISTANCE REQUEST',
    '',
    'Restaurant: SHAHUJI FOOD',
    `Table Number: ${req.tableNumber}`,
    `Request: ${req.requestType}`,
    `Request ID: ${req.id}`,
    `Status: ${req.status}`,
    `Time: ${formatTime12h(req.createdAt)}`,
    '',
    'Please check the SmartDine dashboard.',
  ].join('\n');
}

export function buildManualWhatsAppClickToChatUrl(prefillMessage: string): string {
  const digits = FIXED_WHATSAPP_NUMBER.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefillMessage)}`;
}

export function buildOrderWhatsAppUrl(order: Order): string {
  return buildManualWhatsAppClickToChatUrl(formatOrderWhatsAppMessage(order));
}

export function buildAssistanceWhatsAppUrl(req: AssistanceRequest): string {
  return buildManualWhatsAppClickToChatUrl(formatAssistanceWhatsAppMessage(req));
}

export async function checkBackendWhatsAppActive(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(apiUrl('/api/health'), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    return Boolean(data.whatsappConfigured);
  } catch {
    return false;
  }
}

async function dispatchToBackendWhatsApp(payload: {
  eventType: 'order' | 'assistance';
  referenceId: string;
  tableNumber: string;
  message: string;
  idempotencyKey: string;
}): Promise<{ ok: boolean; status: NotificationLog['status']; errorDetail?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(apiUrl('/api/notifications/whatsapp'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        status: res.status === 503 ? 'queued_backend_required' : 'failed',
        errorDetail:
          body.error ||
          `Backend returned HTTP ${res.status}. Configure Meta WhatsApp Cloud API credentials on the self-hosted server.`,
      };
    }

    const data = await res.json().catch(() => ({}));
    if (data.status === 'sent') {
      return { ok: true, status: 'sent' };
    }
    return {
      ok: false,
      status: 'queued_backend_required',
      errorDetail:
        data.error ||
        'Meta WhatsApp Cloud API credentials are not configured on the backend yet.',
    };
  } catch {
    return {
      ok: false,
      status: 'queued_backend_required',
      errorDetail:
        'Running in local browser prototype mode (no active self-hosted backend API). Start the Node.js server with Meta Cloud API credentials for automatic delivery.',
    };
  }
}

export async function triggerOrderWhatsAppNotification(order: Order): Promise<NotificationLog> {
  const settings = await db.settings.get('primary');
  const idempotencyKey = `wa-order-${order.id}`;

  const existing = await db.notificationLogs.where('idempotencyKey').equals(idempotencyKey).first();
  if (existing) return existing;

  const message = formatOrderWhatsAppMessage(order);

  if (settings && !settings.enableWhatsAppNotifications) {
    const skippedLog: NotificationLog = {
      id: `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventType: 'order',
      referenceId: order.id,
      tableNumber: order.tableNumber,
      recipient: FIXED_WHATSAPP_NUMBER,
      message,
      channel: 'local_prototype',
      status: 'failed',
      errorDetail: 'WhatsApp notifications disabled in Owner Settings.',
      idempotencyKey,
      createdAt: Date.now(),
    };
    await db.notificationLogs.put(skippedLog);
    return skippedLog;
  }

  const dispatchResult = await dispatchToBackendWhatsApp({
    eventType: 'order',
    referenceId: order.id,
    tableNumber: order.tableNumber,
    message,
    idempotencyKey,
  });

  const log: NotificationLog = {
    id: `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    eventType: 'order',
    referenceId: order.id,
    tableNumber: order.tableNumber,
    recipient: FIXED_WHATSAPP_NUMBER,
    message,
    channel: dispatchResult.ok ? 'whatsapp_cloud_api' : 'local_prototype',
    status: dispatchResult.status,
    errorDetail: dispatchResult.errorDetail,
    idempotencyKey,
    createdAt: Date.now(),
  };

  await db.notificationLogs.put(log);
  return log;
}

export async function triggerAssistanceWhatsAppNotification(
  req: AssistanceRequest
): Promise<NotificationLog> {
  const idempotencyKey = `wa-assist-${req.id}`;
  const existing = await db.notificationLogs.where('idempotencyKey').equals(idempotencyKey).first();
  if (existing) return existing;

  const message = formatAssistanceWhatsAppMessage(req);
  const dispatchResult = await dispatchToBackendWhatsApp({
    eventType: 'assistance',
    referenceId: req.id,
    tableNumber: req.tableNumber,
    message,
    idempotencyKey,
  });

  const log: NotificationLog = {
    id: `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    eventType: 'assistance',
    referenceId: req.id,
    tableNumber: req.tableNumber,
    recipient: FIXED_WHATSAPP_NUMBER,
    message,
    channel: dispatchResult.ok ? 'whatsapp_cloud_api' : 'local_prototype',
    status: dispatchResult.status,
    errorDetail: dispatchResult.errorDetail,
    idempotencyKey,
    createdAt: Date.now(),
  };

  await db.notificationLogs.put(log);
  return log;
}

export async function retryWhatsAppNotification(logId: string): Promise<NotificationLog | null> {
  const existing = await db.notificationLogs.get(logId);
  if (!existing) return null;

  const dispatchResult = await dispatchToBackendWhatsApp({
    eventType: existing.eventType,
    referenceId: existing.referenceId,
    tableNumber: existing.tableNumber,
    message: existing.message,
    idempotencyKey: `${existing.idempotencyKey}-retry-${Date.now()}`,
  });

  const updated: NotificationLog = {
    ...existing,
    channel: dispatchResult.ok ? 'whatsapp_cloud_api' : 'local_prototype',
    status: dispatchResult.status,
    errorDetail: dispatchResult.errorDetail,
  };

  await db.notificationLogs.put(updated);
  return updated;
}
