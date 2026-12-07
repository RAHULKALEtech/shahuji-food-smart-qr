import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { db } from '../db/shahujiDb';
import {
  AssistanceRequest,
  DiningTable,
  MenuCategory,
  MenuItem,
  Order,
  RestaurantSettings,
} from '../types/restaurant';
import { broadcastSyncEvent } from './realtimeSync';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export type BackendSyncState = 'checking' | 'connected' | 'local_only';

let sharedSocket: Socket | null = null;
let listeners: Array<(state: BackendSyncState) => void> = [];
let currentState: BackendSyncState = 'checking';

function notifyState(next: BackendSyncState) {
  currentState = next;
  listeners.forEach((fn) => fn(next));
}

async function pullInitialBackendState(): Promise<void> {
  try {
    const [ordersRes, assistRes, tablesRes, menuRes, settingsRes] = await Promise.all([
      fetch(apiUrl('/api/orders')),
      fetch(apiUrl('/api/assistance')),
      fetch(apiUrl('/api/tables')),
      fetch(apiUrl('/api/menu')),
      fetch(apiUrl('/api/settings')),
    ]);

    if (ordersRes.ok) {
      const remoteOrders = (await ordersRes.json()) as Order[];
      if (Array.isArray(remoteOrders) && remoteOrders.length > 0) {
        await db.orders.bulkPut(remoteOrders);
      }
    }

    if (assistRes.ok) {
      const remoteRequests = (await assistRes.json()) as AssistanceRequest[];
      if (Array.isArray(remoteRequests) && remoteRequests.length > 0) {
        await db.assistanceRequests.bulkPut(remoteRequests);
      }
    }

    if (tablesRes.ok) {
      const remoteTables = (await tablesRes.json()) as DiningTable[];
      if (Array.isArray(remoteTables) && remoteTables.length > 0) {
        await db.diningTables.bulkPut(remoteTables);
      } else {
        await pushTablesToBackend();
      }
    }

    if (menuRes.ok) {
      const remoteMenu = (await menuRes.json()) as {
        categories?: MenuCategory[];
        menuItems?: MenuItem[];
      };
      if (Array.isArray(remoteMenu?.categories) && remoteMenu.categories.length > 0) {
        await db.categories.bulkPut(remoteMenu.categories);
      }
      if (Array.isArray(remoteMenu?.menuItems) && remoteMenu.menuItems.length > 0) {
        await db.menuItems.bulkPut(remoteMenu.menuItems);
      } else {
        await pushMenuToBackend();
      }
    }

    if (settingsRes.ok) {
      const remoteSettings = (await settingsRes.json()) as RestaurantSettings | null;
      if (remoteSettings?.id === 'primary') {
        const local = await db.settings.get('primary');
        await db.settings.put({ ...(local ?? {}), ...remoteSettings });
      }
    }
  } catch {
    // Ignore transient sync fetch errors
  }
}

export async function initBackendSync(): Promise<void> {
  if (sharedSocket) return;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(apiUrl('/api/health'), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      notifyState('local_only');
      return;
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      notifyState('local_only');
      return;
    }
  } catch {
    notifyState('local_only');
    return;
  }

  await pullInitialBackendState();

  const socket = io(API_BASE || undefined, {
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10,
  });
  sharedSocket = socket;

  socket.on('connect', () => {
    notifyState('connected');
    pullInitialBackendState();
  });

  socket.on('disconnect', () => {
    notifyState('local_only');
  });

  socket.on('order:created', async (order: Order) => {
    if (!order?.id) return;
    await db.orders.put(order);
    broadcastSyncEvent({ type: 'ORDER_CREATED', orderId: order.id });
  });

  socket.on(
    'order:updated',
    async (payload: { orderId: string; status: Order['status']; updatedAt?: number }) => {
      if (!payload?.orderId) return;
      await db.orders.update(payload.orderId, {
        status: payload.status,
        updatedAt: payload.updatedAt ?? Date.now(),
      });
      broadcastSyncEvent({ type: 'ORDER_UPDATED', orderId: payload.orderId });
    }
  );

  socket.on('assistance:created', async (req: AssistanceRequest) => {
    if (!req?.id) return;
    await db.assistanceRequests.put(req);
    broadcastSyncEvent({ type: 'ASSISTANCE_CREATED', requestId: req.id });
  });

  socket.on(
    'assistance:updated',
    async (payload: {
      requestId: string;
      status: AssistanceRequest['status'];
      updatedAt?: number;
    }) => {
      if (!payload?.requestId) return;
      await db.assistanceRequests.update(payload.requestId, {
        status: payload.status,
        updatedAt: payload.updatedAt ?? Date.now(),
      });
      broadcastSyncEvent({ type: 'ASSISTANCE_UPDATED', requestId: payload.requestId });
    }
  );

  socket.on('tables:synced', async (tables: DiningTable[]) => {
    if (Array.isArray(tables) && tables.length > 0) {
      await db.diningTables.bulkPut(tables);
      broadcastSyncEvent({ type: 'TABLES_UPDATED' });
    }
  });

  socket.on(
    'menu:synced',
    async (payload: { categories?: MenuCategory[]; menuItems?: MenuItem[] }) => {
      if (Array.isArray(payload?.categories) && payload.categories.length > 0) {
        await db.categories.bulkPut(payload.categories);
      }
      if (Array.isArray(payload?.menuItems) && payload.menuItems.length > 0) {
        await db.menuItems.bulkPut(payload.menuItems);
      }
      broadcastSyncEvent({ type: 'MENU_UPDATED' });
    }
  );

  socket.on('settings:synced', async (remoteSettings: RestaurantSettings) => {
    if (remoteSettings?.id === 'primary') {
      const local = await db.settings.get('primary');
      await db.settings.put({ ...(local ?? {}), ...remoteSettings });
      broadcastSyncEvent({ type: 'MENU_UPDATED' });
    }
  });
}

export function useBackendSyncState(): BackendSyncState {
  const [state, setState] = useState<BackendSyncState>(currentState);

  useEffect(() => {
    listeners.push(setState);
    initBackendSync();
    return () => {
      listeners = listeners.filter((fn) => fn !== setState);
    };
  }, []);

  return state;
}

export async function pushTablesToBackend(): Promise<void> {
  try {
    const tables = await db.diningTables.toArray();
    await fetch(apiUrl('/api/tables/sync'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tables }),
    });
  } catch {
    // Offline / local prototype mode
  }
}

export async function pushMenuToBackend(): Promise<void> {
  try {
    const [categories, menuItems] = await Promise.all([
      db.categories.toArray(),
      db.menuItems.toArray(),
    ]);
    await fetch(apiUrl('/api/menu/sync'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categories, menuItems }),
    });
  } catch {
    // Offline / local prototype mode
  }
}

export async function pushSettingsToBackend(): Promise<void> {
  try {
    const settings = await db.settings.get('primary');
    if (!settings) return;
    await fetch(apiUrl('/api/settings/sync'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
  } catch {
    // Offline / local prototype mode
  }
}
