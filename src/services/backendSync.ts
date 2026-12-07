import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { db } from '../db/shahujiDb';
import { AssistanceRequest, DiningTable, Order } from '../types/restaurant';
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
    const [ordersRes, assistRes, tablesRes] = await Promise.all([
      fetch(apiUrl('/api/orders')),
      fetch(apiUrl('/api/assistance')),
      fetch(apiUrl('/api/tables')),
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
