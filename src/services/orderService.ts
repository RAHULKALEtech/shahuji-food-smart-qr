import { RESTAURANT_ID } from '../data/shahujiMenuSeed';
import { db, nextFormattedId } from '../db/shahujiDb';
import {
  AssistanceRequest,
  AssistanceStatus,
  AssistanceType,
  CartItem,
  NotificationLog,
  Order,
  OrderItem,
  OrderStatus,
} from '../types/restaurant';
import { apiUrl } from './backendSync';
import { broadcastSyncEvent } from './realtimeSync';
import {
  triggerAssistanceWhatsAppNotification,
  triggerOrderWhatsAppNotification,
} from './whatsappFormatter';

export interface PlaceOrderParams {
  qrToken: string;
  cartItems: CartItem[];
  notes?: string;
  idempotencyKey: string;
}

export interface PlaceOrderResult {
  order: Order;
  notification: NotificationLog;
}

export async function validateAndPlaceOrder(
  params: PlaceOrderParams
): Promise<PlaceOrderResult> {
  if (!params.cartItems.length) {
    throw new Error('Your cart is empty. Please add at least one item.');
  }

  // Prevent duplicate submission via idempotencyKey
  const duplicate = await db.orders
    .where('idempotencyKey')
    .equals(params.idempotencyKey)
    .first();
  if (duplicate) {
    const existingLog = await db.notificationLogs
      .where('referenceId')
      .equals(duplicate.id)
      .first();
    if (existingLog) {
      return { order: duplicate, notification: existingLog };
    }
    const notification = await triggerOrderWhatsAppNotification(duplicate);
    return { order: duplicate, notification };
  }

  // Validate table QR identifier
  const table = await db.diningTables.where('qrToken').equals(params.qrToken).first();
  if (!table) {
    throw new Error('Invalid table QR identifier. Please scan your table QR code again.');
  }
  if (!table.active) {
    throw new Error(`Table ${table.tableNumber} is currently inactive and cannot accept orders.`);
  }

  const settings = await db.settings.get('primary');
  const taxPercent = settings?.taxPercent ?? 0;

  // Validate items & recalculate prices against saved menu data
  const validatedItems: OrderItem[] = [];
  let subtotal = 0;
  let discountAmount = 0;

  for (const cartLine of params.cartItems) {
    if (cartLine.quantity <= 0 || !Number.isInteger(cartLine.quantity)) {
      throw new Error(`Invalid quantity for "${cartLine.name}".`);
    }

    const menuItem = await db.menuItems.get(cartLine.menuItemId);
    if (!menuItem) {
      throw new Error(`"${cartLine.name}" is no longer on the menu.`);
    }
    if (!menuItem.available) {
      throw new Error(`"${menuItem.name}" is currently unavailable. Please remove it from your cart.`);
    }

    const portionMatch = menuItem.portions.find((p) => p.portion === cartLine.portion);
    if (!portionMatch) {
      throw new Error(`Portion "${cartLine.portion}" is not available for "${menuItem.name}".`);
    }

    const baseLine = portionMatch.price * cartLine.quantity;
    const itemDiscountPct = menuItem.discountPercent && menuItem.discountPercent > 0 ? menuItem.discountPercent : 0;
    const lineDiscount = Math.round((baseLine * itemDiscountPct) / 100);

    subtotal += baseLine;
    discountAmount += lineDiscount;

    validatedItems.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      portion: portionMatch.portion,
      quantity: cartLine.quantity,
      unitPrice: portionMatch.price,
      lineTotal: baseLine,
      dietary: menuItem.dietary,
    });
  }

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxableBase * taxPercent) / 100);
  const finalAmount = taxableBase + taxAmount;

  const orderId = await nextFormattedId('orderSeq', 'SD');
  const now = Date.now();

  const order: Order = {
    id: orderId,
    restaurantId: settings?.restaurantId ?? RESTAURANT_ID,
    tableId: table.id,
    tableNumber: table.tableNumber,
    qrToken: table.qrToken,
    items: validatedItems,
    subtotal,
    taxAmount,
    discountAmount,
    finalAmount,
    status: 'Pending',
    notes: params.notes?.trim() || undefined,
    idempotencyKey: params.idempotencyKey,
    createdAt: now,
    updatedAt: now,
  };

  await db.orders.put(order);

  // Sync to self-hosted backend if running (non-blocking for prototype reliability)
  try {
    const res = await fetch(apiUrl('/api/orders'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.order?.id) {
        await db.orders.put(data.order);
      }
    }
  } catch {
    // Prototype mode works offline with IndexedDB
  }

  const notification = await triggerOrderWhatsAppNotification(order);
  broadcastSyncEvent({ type: 'ORDER_CREATED', orderId: order.id });

  return { order, notification };
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const existing = await db.orders.get(orderId);
  if (!existing) throw new Error('Order not found');
  await db.orders.update(orderId, {
    status,
    updatedAt: Date.now(),
  });
  try {
    fetch(apiUrl(`/api/orders/${encodeURIComponent(orderId)}/status`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => {});
  } catch {
    // Offline fallback
  }
  broadcastSyncEvent({ type: 'ORDER_UPDATED', orderId });
}

export async function submitAssistanceRequest(params: {
  qrToken: string;
  requestType: AssistanceType;
  note?: string;
}): Promise<{ request: AssistanceRequest; notification: NotificationLog; deduplicated: boolean }> {
  const table = await db.diningTables.where('qrToken').equals(params.qrToken).first();
  if (!table) {
    throw new Error('Invalid table QR identifier. Please confirm your table first.');
  }
  if (!table.active) {
    throw new Error(`Table ${table.tableNumber} is currently inactive.`);
  }

  // Prevent accidental repeated clicks within 30 seconds for same request type
  const thirtySecondsAgo = Date.now() - 30_000;
  const recentSame = await db.assistanceRequests
    .where('tableId')
    .equals(table.id)
    .filter(
      (r) =>
        r.requestType === params.requestType &&
        r.status === 'Pending' &&
        r.createdAt >= thirtySecondsAgo
    )
    .first();

  if (recentSame) {
    const existingLog = await db.notificationLogs
      .where('referenceId')
      .equals(recentSame.id)
      .first();
    return {
      request: recentSame,
      notification:
        existingLog ?? (await triggerAssistanceWhatsAppNotification(recentSame)),
      deduplicated: true,
    };
  }

  const settings = await db.settings.get('primary');
  const reqId = await nextFormattedId('requestSeq', 'SR');
  const now = Date.now();

  const request: AssistanceRequest = {
    id: reqId,
    restaurantId: settings?.restaurantId ?? RESTAURANT_ID,
    tableId: table.id,
    tableNumber: table.tableNumber,
    requestType: params.requestType,
    status: 'Pending',
    note: params.note?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  await db.assistanceRequests.put(request);
  try {
    fetch(apiUrl('/api/assistance'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }).catch(() => {});
  } catch {
    // Offline fallback
  }
  const notification = await triggerAssistanceWhatsAppNotification(request);
  broadcastSyncEvent({ type: 'ASSISTANCE_CREATED', requestId: request.id });

  return { request, notification, deduplicated: false };
}

export async function updateAssistanceStatus(
  requestId: string,
  status: AssistanceStatus
): Promise<void> {
  const existing = await db.assistanceRequests.get(requestId);
  if (!existing) throw new Error('Request not found');
  await db.assistanceRequests.update(requestId, {
    status,
    updatedAt: Date.now(),
  });
  try {
    fetch(apiUrl(`/api/assistance/${encodeURIComponent(requestId)}/status`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => {});
  } catch {
    // Offline fallback
  }
  broadcastSyncEvent({ type: 'ASSISTANCE_UPDATED', requestId });
}
