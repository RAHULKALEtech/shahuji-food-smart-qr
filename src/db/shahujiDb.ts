import Dexie, { Table } from 'dexie';
import {
  AssistanceRequest,
  CounterRecord,
  DiningTable,
  MediaBlob,
  MenuCategory,
  MenuItem,
  NotificationLog,
  Order,
  RestaurantSettings,
} from '../types/restaurant';
import {
  DEFAULT_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_MENU_ITEMS,
  INITIAL_TABLES,
} from '../data/shahujiMenuSeed';

export class ShahujiDatabase extends Dexie {
  settings!: Table<RestaurantSettings, string>;
  categories!: Table<MenuCategory, string>;
  menuItems!: Table<MenuItem, string>;
  diningTables!: Table<DiningTable, string>;
  orders!: Table<Order, string>;
  assistanceRequests!: Table<AssistanceRequest, string>;
  notificationLogs!: Table<NotificationLog, string>;
  mediaBlobs!: Table<MediaBlob, string>;
  counters!: Table<CounterRecord, string>;

  constructor() {
    super('ShahujiFoodDB');
    this.version(1).stores({
      settings: 'id',
      categories: 'id, slug, sortOrder, active',
      menuItems: 'id, categoryId, name, available, popular, recommended, updatedAt',
      diningTables: 'id, &tableNumber, &qrToken, active',
      orders: 'id, tableId, tableNumber, status, createdAt, &idempotencyKey',
      assistanceRequests: 'id, tableId, tableNumber, requestType, status, createdAt',
      notificationLogs: 'id, eventType, referenceId, status, createdAt, &idempotencyKey',
      mediaBlobs: 'id, createdAt',
      counters: 'key',
    });
  }
}

export const db = new ShahujiDatabase();

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existingSettings = await db.settings.get('primary');
      const catCount = await db.categories.count();
      const itemCount = await db.menuItems.count();
      const tableCount = await db.diningTables.count();

      // Never overwrite saved user data! Only populate missing initial tables on first boot.
      await db.transaction(
        'rw',
        [db.settings, db.categories, db.menuItems, db.diningTables, db.counters],
        async () => {
          if (!existingSettings) {
            await db.settings.put(DEFAULT_SETTINGS);
          }
          if (catCount === 0) {
            await db.categories.bulkPut(INITIAL_CATEGORIES);
          }
          if (itemCount === 0) {
            await db.menuItems.bulkPut(INITIAL_MENU_ITEMS);
          }
          if (tableCount === 0) {
            await db.diningTables.bulkPut(INITIAL_TABLES);
          }
          const orderCounter = await db.counters.get('orderSeq');
          if (!orderCounter) {
            await db.counters.put({ key: 'orderSeq', value: 1000 });
          }
          const reqCounter = await db.counters.get('requestSeq');
          if (!reqCounter) {
            await db.counters.put({ key: 'requestSeq', value: 1000 });
          }
        }
      );
    } catch (err) {
      seedPromise = null;
      throw err;
    }
  })();
  return seedPromise;
}

export async function nextFormattedId(counterKey: 'orderSeq' | 'requestSeq', prefix: 'SD' | 'SR'): Promise<string> {
  return db.transaction('rw', db.counters, async () => {
    const current = await db.counters.get(counterKey);
    const nextVal = (current?.value ?? 1000) + 1;
    await db.counters.put({ key: counterKey, value: nextVal });
    return `${prefix}${nextVal}`;
  });
}

export async function saveImageBlob(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Unsupported image type. Please upload JPG, PNG, WebP, GIF, or SVG.');
  }
  const maxBytes = 4 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Image size exceeds 4 MB limit. Please select a smaller image.');
  }
  const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await db.mediaBlobs.put({
    id,
    blob: file,
    mimeType: file.type,
    size: file.size,
    createdAt: Date.now(),
  });
  return id;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to encode media blob'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  restaurantId: string;
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  tables: DiningTable[];
  orders: Order[];
  assistanceRequests: AssistanceRequest[];
  notificationLogs: NotificationLog[];
  counters: CounterRecord[];
  mediaBlobs: Array<{
    id: string;
    mimeType: string;
    size: number;
    createdAt: number;
    dataUrl: string;
  }>;
}

export async function exportDatabaseBackup(): Promise<BackupPayload> {
  const [
    settings,
    categories,
    menuItems,
    tables,
    orders,
    assistanceRequests,
    notificationLogs,
    counters,
    blobs,
  ] = await Promise.all([
    db.settings.get('primary'),
    db.categories.toArray(),
    db.menuItems.toArray(),
    db.diningTables.toArray(),
    db.orders.toArray(),
    db.assistanceRequests.toArray(),
    db.notificationLogs.toArray(),
    db.counters.toArray(),
    db.mediaBlobs.toArray(),
  ]);

  const encodedBlobs = await Promise.all(
    blobs.map(async (b) => ({
      id: b.id,
      mimeType: b.mimeType,
      size: b.size,
      createdAt: b.createdAt,
      dataUrl: await blobToDataUrl(b.blob),
    }))
  );

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    restaurantId: settings?.restaurantId ?? 'SHAHUJI_FOOD_JSR',
    settings: settings ?? DEFAULT_SETTINGS,
    categories,
    menuItems,
    tables,
    orders,
    assistanceRequests,
    notificationLogs,
    counters,
    mediaBlobs: encodedBlobs,
  };
}

export async function importDatabaseBackup(payload: BackupPayload): Promise<void> {
  if (!payload || payload.schemaVersion !== 1 || !Array.isArray(payload.categories) || !Array.isArray(payload.menuItems)) {
    throw new Error('Invalid SHAHUJI FOOD backup file format.');
  }

  // Enforce fixed WhatsApp number even on restore
  const sanitizedSettings: RestaurantSettings = {
    ...(payload.settings ?? DEFAULT_SETTINGS),
    id: 'primary',
    fixedWhatsAppNumber: '+919960509135',
    currencySymbol: '₹',
  };

  const restoredBlobs: MediaBlob[] = (payload.mediaBlobs ?? []).map((b) => ({
    id: b.id,
    blob: dataUrlToBlob(b.dataUrl),
    mimeType: b.mimeType,
    size: b.size,
    createdAt: b.createdAt,
  }));

  await db.transaction(
    'rw',
    [
      db.settings,
      db.categories,
      db.menuItems,
      db.diningTables,
      db.orders,
      db.assistanceRequests,
      db.notificationLogs,
      db.counters,
      db.mediaBlobs,
    ],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.categories.clear(),
        db.menuItems.clear(),
        db.diningTables.clear(),
        db.orders.clear(),
        db.assistanceRequests.clear(),
        db.notificationLogs.clear(),
        db.counters.clear(),
        db.mediaBlobs.clear(),
      ]);

      await db.settings.put(sanitizedSettings);
      if (payload.categories.length) await db.categories.bulkPut(payload.categories);
      if (payload.menuItems.length) await db.menuItems.bulkPut(payload.menuItems);
      if (payload.tables?.length) await db.diningTables.bulkPut(payload.tables);
      if (payload.orders?.length) await db.orders.bulkPut(payload.orders);
      if (payload.assistanceRequests?.length) await db.assistanceRequests.bulkPut(payload.assistanceRequests);
      if (payload.notificationLogs?.length) await db.notificationLogs.bulkPut(payload.notificationLogs);
      if (payload.counters?.length) await db.counters.bulkPut(payload.counters);
      if (restoredBlobs.length) await db.mediaBlobs.bulkPut(restoredBlobs);
    }
  );
}

export async function clearAndResetDatabase(mode: 'orders_only' | 'factory_reset'): Promise<void> {
  if (mode === 'orders_only') {
    await db.transaction(
      'rw',
      [db.orders, db.assistanceRequests, db.notificationLogs, db.counters],
      async () => {
        await db.orders.clear();
        await db.assistanceRequests.clear();
        await db.notificationLogs.clear();
        await db.counters.put({ key: 'orderSeq', value: 1000 });
        await db.counters.put({ key: 'requestSeq', value: 1000 });
      }
    );
    return;
  }

  await db.transaction(
    'rw',
    [
      db.settings,
      db.categories,
      db.menuItems,
      db.diningTables,
      db.orders,
      db.assistanceRequests,
      db.notificationLogs,
      db.counters,
      db.mediaBlobs,
    ],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.categories.clear(),
        db.menuItems.clear(),
        db.diningTables.clear(),
        db.orders.clear(),
        db.assistanceRequests.clear(),
        db.notificationLogs.clear(),
        db.counters.clear(),
        db.mediaBlobs.clear(),
      ]);
      await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: Date.now() });
      await db.categories.bulkPut(INITIAL_CATEGORIES);
      await db.menuItems.bulkPut(INITIAL_MENU_ITEMS);
      await db.diningTables.bulkPut(INITIAL_TABLES);
      await db.counters.put({ key: 'orderSeq', value: 1000 });
      await db.counters.put({ key: 'requestSeq', value: 1000 });
    }
  );
}
