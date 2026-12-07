import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import pg from 'pg';
import {
  FIXED_WHATSAPP_RECIPIENT,
  sendWhatsAppCloudNotification,
} from './whatsappService.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_STORE_PATH = path.join(__dirname, 'local-store.json');

const PORT = Number(process.env.PORT || 4000);
const DATABASE_URL = process.env.DATABASE_URL;
const isLocalPg =
  !DATABASE_URL ||
  DATABASE_URL.includes('localhost') ||
  DATABASE_URL.includes('127.0.0.1');
const pool = DATABASE_URL
  ? new Pool({
      connectionString: DATABASE_URL,
      ssl: isLocalPg ? false : { rejectUnauthorized: false },
    })
  : null;

async function ensurePgSchema() {
  if (!pool) return;
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const sql = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(sql);
      console.log('PostgreSQL schema verified.');
    }
  } catch (err) {
    console.error('Failed to initialize PostgreSQL schema:', err.message);
  }
}

// Self-hosted local JSON store fallback when PostgreSQL DATABASE_URL is not configured yet
function readLocalStore() {
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      return JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf8'));
    }
  } catch {
    // Fallback to clean store
  }
  return {
    orders: [],
    assistanceRequests: [],
    tables: [],
    categories: [],
    menuItems: [],
    settings: null,
  };
}

function writeLocalStore(store) {
  try {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(store, null, 2));
  } catch {
    // Ignore disk write issues
  }
}

const localStore = readLocalStore();

function mapPgOrder(row) {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    tableNumber: row.table_number,
    qrToken: row.qr_token,
    items: row.items,
    subtotal: Number(row.subtotal),
    taxAmount: Number(row.tax_amount),
    discountAmount: Number(row.discount_amount),
    finalAmount: Number(row.final_amount),
    status: row.status,
    notes: row.notes || undefined,
    idempotencyKey: row.idempotency_key,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

function mapPgAssistance(row) {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    tableNumber: row.table_number,
    requestType: row.request_type,
    status: row.status,
    note: row.note || undefined,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  },
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '6mb' }));

const publicOrderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this device. Please wait a moment.' },
});

function ownerNetworkGuard(req, res, next) {
  const allowed = process.env.OWNER_ALLOWED_IPS;
  if (!allowed) return next();
  const allowList = allowed.split(',').map((ip) => ip.trim());
  const clientIp = req.ip || req.socket.remoteAddress || '';
  if (allowList.some((ip) => clientIp.includes(ip))) {
    return next();
  }
  return res.status(403).json({
    error: 'Owner access restricted to restaurant network.',
  });
}

app.get('/api/health', async (_req, res) => {
  let dbConnected = false;
  if (pool) {
    try {
      await pool.query('SELECT 1');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
  }
  res.json({
    ok: true,
    service: 'SHAHUJI FOOD Self-Hosted API',
    database: dbConnected ? 'postgresql_connected' : 'self_hosted_local_store',
    fixedWhatsAppRecipient: FIXED_WHATSAPP_RECIPIENT,
    whatsappConfigured: Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    ),
  });
});

// Sync Orders (Owner & Customer Table Status)
app.get('/api/orders', async (req, res) => {
  const { tableId } = req.query;
  if (pool) {
    const query = tableId
      ? 'SELECT * FROM orders WHERE table_id = $1 ORDER BY created_at DESC LIMIT 200'
      : 'SELECT * FROM orders ORDER BY created_at DESC LIMIT 500';
    const result = await pool.query(query, tableId ? [String(tableId)] : []);
    return res.json(result.rows.map(mapPgOrder));
  }
  const rows = tableId
    ? localStore.orders.filter((o) => o.tableId === String(tableId))
    : localStore.orders;
  return res.json(rows);
});

app.post('/api/orders', publicOrderLimiter, async (req, res) => {
  const payload = req.body;
  if (!payload || !payload.qrToken || !Array.isArray(payload.items) || !payload.items.length) {
    return res.status(400).json({ error: 'Invalid order payload.' });
  }

  if (!pool) {
    const dup = localStore.orders.find(
      (o) => o.idempotencyKey && o.idempotencyKey === payload.idempotencyKey
    );
    if (dup) {
      return res.status(200).json({ order: dup, deduplicated: true });
    }
    const orderRecord = {
      ...payload,
      id: payload.id || `SD${1001 + localStore.orders.length}`,
      status: payload.status || 'Pending',
      createdAt: payload.createdAt || Date.now(),
      updatedAt: payload.updatedAt || Date.now(),
    };
    localStore.orders.unshift(orderRecord);
    writeLocalStore(localStore);
    io.emit('order:created', orderRecord);
    return res.status(201).json({ order: orderRecord, storage: 'self_hosted_local_store' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (payload.idempotencyKey) {
      const existing = await client.query(
        'SELECT * FROM orders WHERE idempotency_key = $1 LIMIT 1',
        [payload.idempotencyKey]
      );
      if (existing.rows.length) {
        await client.query('COMMIT');
        return res.status(200).json({ order: mapPgOrder(existing.rows[0]), deduplicated: true });
      }
    }

    const tableRes = await client.query(
      'SELECT * FROM dining_tables WHERE qr_token = $1 LIMIT 1',
      [payload.qrToken]
    );
    if (!tableRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Invalid table QR identifier.' });
    }
    const table = tableRes.rows[0];
    if (!table.active) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'This table is currently inactive.' });
    }

    const settingsRes = await client.query(
      "SELECT * FROM restaurant_settings WHERE id = 'primary' LIMIT 1"
    );
    const settings = settingsRes.rows[0] || {
      restaurant_id: 'SHAHUJI_FOOD_JSR',
      tax_percent: 0,
    };

    let subtotal = 0;
    let discountAmount = 0;
    const validatedItems = [];

    for (const item of payload.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new Error(`Invalid quantity for ${item.name || 'item'}`);
      }
      const menuRes = await client.query('SELECT * FROM menu_items WHERE id = $1 LIMIT 1', [
        item.menuItemId,
      ]);
      if (!menuRes.rows.length) {
        throw new Error(`Menu item ${item.menuItemId} not found.`);
      }
      const dbItem = menuRes.rows[0];
      if (!dbItem.available) {
        throw new Error(`${dbItem.name} is currently unavailable.`);
      }
      const portionObj = (dbItem.portions || []).find((p) => p.portion === item.portion);
      if (!portionObj) {
        throw new Error(`Portion ${item.portion} is invalid for ${dbItem.name}.`);
      }

      const unitPrice = Number(portionObj.price);
      const lineTotal = unitPrice * item.quantity;
      const itemDisc = dbItem.discount_percent
        ? Math.round((lineTotal * Number(dbItem.discount_percent)) / 100)
        : 0;

      subtotal += lineTotal;
      discountAmount += itemDisc;
      validatedItems.push({
        menuItemId: dbItem.id,
        name: dbItem.name,
        portion: portionObj.portion,
        quantity: item.quantity,
        unitPrice,
        lineTotal,
        dietary: dbItem.dietary,
      });
    }

    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round((taxable * Number(settings.tax_percent || 0)) / 100);
    const finalAmount = taxable + taxAmount;

    const seqRes = await client.query("SELECT nextval('order_seq') AS seq");
    const orderId = `SD${seqRes.rows[0].seq}`;
    const idempotencyKey = payload.idempotencyKey || `ord-${Date.now()}-${Math.random()}`;

    const insertRes = await client.query(
      `INSERT INTO orders (
        id, restaurant_id, table_id, table_number, qr_token,
        items, subtotal, tax_amount, discount_amount, final_amount,
        status, notes, idempotency_key
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Pending',$11,$12)
      RETURNING *`,
      [
        orderId,
        settings.restaurant_id,
        table.id,
        table.table_number,
        table.qr_token,
        JSON.stringify(validatedItems),
        subtotal,
        taxAmount,
        discountAmount,
        finalAmount,
        payload.notes || null,
        idempotencyKey,
      ]
    );

    await client.query('COMMIT');
    const savedOrder = mapPgOrder(insertRes.rows[0]);
    io.emit('order:created', savedOrder);

    return res.status(201).json({ order: savedOrder });
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to process order.',
    });
  } finally {
    client.release();
  }
});

app.patch('/api/orders/:orderId/status', ownerNetworkGuard, async (req, res) => {
  const { orderId } = req.params;
  const { status } = req.body || {};
  const allowed = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Served', 'Rejected'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  const updatedAt = Date.now();
  if (pool) {
    await pool.query('UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2', [
      status,
      orderId,
    ]);
  } else {
    const idx = localStore.orders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      localStore.orders[idx] = { ...localStore.orders[idx], status, updatedAt };
      writeLocalStore(localStore);
    }
  }
  io.emit('order:updated', { orderId, status, updatedAt });
  return res.json({ ok: true, orderId, status, updatedAt });
});

// Sync Customer Assistance Requests
app.get('/api/assistance', async (req, res) => {
  const { tableId } = req.query;
  if (pool) {
    const query = tableId
      ? 'SELECT * FROM assistance_requests WHERE table_id = $1 ORDER BY created_at DESC LIMIT 100'
      : 'SELECT * FROM assistance_requests ORDER BY created_at DESC LIMIT 300';
    const result = await pool.query(query, tableId ? [String(tableId)] : []);
    return res.json(result.rows.map(mapPgAssistance));
  }
  const rows = tableId
    ? localStore.assistanceRequests.filter((r) => r.tableId === String(tableId))
    : localStore.assistanceRequests;
  return res.json(rows);
});

app.post('/api/assistance', publicOrderLimiter, async (req, res) => {
  const payload = req.body;
  if (!payload || !payload.tableId || !payload.requestType) {
    return res.status(400).json({ error: 'Invalid assistance request payload.' });
  }

  if (pool) {
    const seqRes = await pool.query("SELECT nextval('request_seq') AS seq");
    const reqId = payload.id || `SR${seqRes.rows[0].seq}`;
    const insertRes = await pool.query(
      `INSERT INTO assistance_requests (
        id, restaurant_id, table_id, table_number, request_type, status, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (id) DO NOTHING
      RETURNING *`,
      [
        reqId,
        payload.restaurantId || 'SHAHUJI_FOOD_JSR',
        payload.tableId,
        payload.tableNumber,
        payload.requestType,
        payload.status || 'Pending',
        payload.note || null,
      ]
    );
    const saved = insertRes.rows[0] ? mapPgAssistance(insertRes.rows[0]) : payload;
    io.emit('assistance:created', saved);
    return res.status(201).json({ request: saved });
  }

  const existing = localStore.assistanceRequests.find((r) => r.id === payload.id);
  if (existing) {
    return res.status(200).json({ request: existing, deduplicated: true });
  }
  const saved = {
    ...payload,
    id: payload.id || `SR${1001 + localStore.assistanceRequests.length}`,
    status: payload.status || 'Pending',
    createdAt: payload.createdAt || Date.now(),
    updatedAt: payload.updatedAt || Date.now(),
  };
  localStore.assistanceRequests.unshift(saved);
  writeLocalStore(localStore);
  io.emit('assistance:created', saved);
  return res.status(201).json({ request: saved });
});

app.patch('/api/assistance/:requestId/status', ownerNetworkGuard, async (req, res) => {
  const { requestId } = req.params;
  const { status } = req.body || {};
  const allowed = ['Pending', 'Accepted', 'In Progress', 'Completed'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid assistance status.' });
  }
  const updatedAt = Date.now();
  if (pool) {
    await pool.query(
      'UPDATE assistance_requests SET status = $1, updated_at = NOW() WHERE id = $2',
      [status, requestId]
    );
  } else {
    const idx = localStore.assistanceRequests.findIndex((r) => r.id === requestId);
    if (idx !== -1) {
      localStore.assistanceRequests[idx] = {
        ...localStore.assistanceRequests[idx],
        status,
        updatedAt,
      };
      writeLocalStore(localStore);
    }
  }
  io.emit('assistance:updated', { requestId, status, updatedAt });
  return res.json({ ok: true, requestId, status, updatedAt });
});

// Sync Tables across devices
app.get('/api/tables', async (_req, res) => {
  if (pool) {
    const result = await pool.query('SELECT * FROM dining_tables ORDER BY table_number ASC');
    return res.json(
      result.rows.map((r) => ({
        id: r.id,
        tableNumber: r.table_number,
        label: r.label,
        capacity: r.capacity,
        qrToken: r.qr_token,
        active: r.active,
        createdAt: new Date(r.created_at).getTime(),
        updatedAt: new Date(r.updated_at).getTime(),
      }))
    );
  }
  return res.json(localStore.tables);
});

app.put('/api/tables/sync', ownerNetworkGuard, async (req, res) => {
  const tables = Array.isArray(req.body?.tables) ? req.body.tables : [];
  if (pool) {
    for (const t of tables) {
      await pool.query(
        `INSERT INTO dining_tables (id, table_number, label, capacity, qr_token, active)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET
           table_number = EXCLUDED.table_number,
           label = EXCLUDED.label,
           capacity = EXCLUDED.capacity,
           qr_token = EXCLUDED.qr_token,
           active = EXCLUDED.active,
           updated_at = NOW()`,
        [t.id, t.tableNumber, t.label, t.capacity || 4, t.qrToken, Boolean(t.active)]
      );
    }
  } else {
    localStore.tables = tables;
    writeLocalStore(localStore);
  }
  io.emit('tables:synced', tables);
  return res.json({ ok: true, count: tables.length });
});

// Sync Menu Categories & Items across devices
app.get('/api/menu', async (_req, res) => {
  if (pool) {
    const [catsRes, itemsRes] = await Promise.all([
      pool.query('SELECT * FROM menu_categories ORDER BY sort_order ASC'),
      pool.query('SELECT * FROM menu_items'),
    ]);
    return res.json({
      categories: catsRes.rows.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        sortOrder: c.sort_order,
        active: c.active,
      })),
      menuItems: itemsRes.rows.map((m) => ({
        id: m.id,
        categoryId: m.category_id,
        name: m.name,
        description: m.description,
        portions: m.portions,
        dietary: m.dietary,
        available: m.available,
        prepTimeMinutes: m.prep_time_minutes,
        offerTag: m.offer_tag || undefined,
        discountPercent: m.discount_percent || 0,
        popular: m.popular,
        recommended: m.recommended,
        updatedAt: new Date(m.updated_at).getTime(),
      })),
    });
  }
  return res.json({
    categories: localStore.categories || [],
    menuItems: localStore.menuItems || [],
  });
});

app.put('/api/menu/sync', ownerNetworkGuard, async (req, res) => {
  const categories = Array.isArray(req.body?.categories) ? req.body.categories : [];
  const menuItems = Array.isArray(req.body?.menuItems) ? req.body.menuItems : [];

  if (pool) {
    for (const c of categories) {
      await pool.query(
        `INSERT INTO menu_categories (id, name, slug, description, sort_order, active)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           slug = EXCLUDED.slug,
           description = EXCLUDED.description,
           sort_order = EXCLUDED.sort_order,
           active = EXCLUDED.active`,
        [c.id, c.name, c.slug, c.description || '', c.sortOrder || 0, Boolean(c.active)]
      );
    }
    for (const m of menuItems) {
      await pool.query(
        `INSERT INTO menu_items (
          id, category_id, name, description, portions, dietary, available,
          prep_time_minutes, offer_tag, discount_percent, popular, recommended
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (id) DO UPDATE SET
          category_id = EXCLUDED.category_id,
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          portions = EXCLUDED.portions,
          dietary = EXCLUDED.dietary,
          available = EXCLUDED.available,
          prep_time_minutes = EXCLUDED.prep_time_minutes,
          offer_tag = EXCLUDED.offer_tag,
          discount_percent = EXCLUDED.discount_percent,
          popular = EXCLUDED.popular,
          recommended = EXCLUDED.recommended,
          updated_at = NOW()`,
        [
          m.id,
          m.categoryId,
          m.name,
          m.description || '',
          JSON.stringify(m.portions || []),
          m.dietary || 'veg',
          Boolean(m.available),
          m.prepTimeMinutes || 12,
          m.offerTag || null,
          m.discountPercent || 0,
          Boolean(m.popular),
          Boolean(m.recommended),
        ]
      );
    }
  } else {
    localStore.categories = categories;
    localStore.menuItems = menuItems;
    writeLocalStore(localStore);
  }
  io.emit('menu:synced', { categories, menuItems });
  return res.json({ ok: true, count: menuItems.length });
});

// Sync Restaurant Settings across devices
app.get('/api/settings', async (_req, res) => {
  if (pool) {
    const r = await pool.query("SELECT * FROM restaurant_settings WHERE id = 'primary' LIMIT 1");
    if (!r.rows.length) return res.json(null);
    const s = r.rows[0];
    return res.json({
      id: 'primary',
      restaurantId: s.restaurant_id,
      name: s.name,
      tagline: s.tagline,
      address: s.address,
      contactPhone: s.contact_phone,
      fixedWhatsAppNumber: FIXED_WHATSAPP_RECIPIENT,
      taxPercent: Number(s.tax_percent),
      taxLabel: s.tax_label,
      currencySymbol: '₹',
      updatedAt: new Date(s.updated_at).getTime(),
    });
  }
  return res.json(localStore.settings || null);
});

app.put('/api/settings/sync', ownerNetworkGuard, async (req, res) => {
  const s = req.body;
  if (!s) return res.status(400).json({ error: 'Invalid settings payload.' });
  const clean = { ...s, id: 'primary', fixedWhatsAppNumber: FIXED_WHATSAPP_RECIPIENT };
  if (pool) {
    await pool.query(
      `INSERT INTO restaurant_settings (
        id, restaurant_id, name, tagline, address, contact_phone, fixed_whatsapp_number, tax_percent, tax_label, currency_symbol
      ) VALUES ('primary',$1,$2,$3,$4,$5,$6,$7,$8,'₹')
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        tagline = EXCLUDED.tagline,
        address = EXCLUDED.address,
        contact_phone = EXCLUDED.contact_phone,
        tax_percent = EXCLUDED.tax_percent,
        tax_label = EXCLUDED.tax_label,
        updated_at = NOW()`,
      [
        clean.restaurantId || 'SHAHUJI_FOOD_JSR',
        clean.name || 'SHAHUJI FOOD',
        clean.tagline || '',
        clean.address || '',
        clean.contactPhone || '',
        FIXED_WHATSAPP_RECIPIENT,
        clean.taxPercent || 0,
        clean.taxLabel || 'GST',
      ]
    );
  } else {
    localStore.settings = clean;
    writeLocalStore(localStore);
  }
  io.emit('settings:synced', clean);
  return res.json({ ok: true });
});

app.get('/api/tables/validate/:qrToken', async (req, res) => {
  const { qrToken } = req.params;
  if (pool) {
    const result = await pool.query(
      'SELECT id, table_number, label, capacity, qr_token, active FROM dining_tables WHERE qr_token = $1 LIMIT 1',
      [qrToken]
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: 'Invalid table QR identifier.' });
    }
    const table = result.rows[0];
    if (!table.active) {
      return res.status(403).json({ error: `Table ${table.table_number} is currently inactive.` });
    }
    return res.json(table);
  }
  const table = localStore.tables.find((t) => t.qrToken === qrToken);
  if (!table) {
    return res.status(404).json({ error: 'Invalid table QR identifier.' });
  }
  if (!table.active) {
    return res.status(403).json({ error: `Table ${table.tableNumber} is currently inactive.` });
  }
  return res.json(table);
});

// Automatic WhatsApp Cloud API notification endpoint
app.post('/api/notifications/whatsapp', publicOrderLimiter, async (req, res) => {
  const { eventType, referenceId, tableNumber, message, idempotencyKey } = req.body || {};
  if (!eventType || !referenceId || !message) {
    return res.status(400).json({ error: 'Missing required notification fields.' });
  }

  const result = await sendWhatsAppCloudNotification({
    eventType,
    referenceId,
    tableNumber: String(tableNumber || ''),
    message,
    idempotencyKey,
  });

  if (pool) {
    const logId = `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await pool
      .query(
        `INSERT INTO notification_logs (
          id, event_type, reference_id, table_number, recipient, message, channel, status, error_detail, idempotency_key
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (idempotency_key) DO NOTHING`,
        [
          logId,
          eventType,
          referenceId,
          String(tableNumber || ''),
          FIXED_WHATSAPP_RECIPIENT,
          message,
          result.status === 'sent' ? 'whatsapp_cloud_api' : 'local_prototype',
          result.status,
          result.error || null,
          idempotencyKey || logId,
        ]
      )
      .catch(() => {});
  }

  if (result.status === 'queued_backend_required') {
    return res.status(503).json(result);
  }
  if (result.status === 'failed') {
    return res.status(502).json(result);
  }
  return res.json(result);
});

// Serve built frontend if dist/ exists (single-command LAN self-hosting)
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.emit('connected', { restaurant: 'SHAHUJI FOOD' });
});

ensurePgSchema().finally(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SHAHUJI FOOD self-hosted server listening on http://0.0.0.0:${PORT}`);
    console.log(`Fixed WhatsApp recipient: ${FIXED_WHATSAPP_RECIPIENT}`);
  });
});
