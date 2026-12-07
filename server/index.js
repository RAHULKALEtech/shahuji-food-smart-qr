import 'dotenv/config';
import express from 'express';
import http from 'http';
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

const PORT = Number(process.env.PORT || 4000);
const DATABASE_URL = process.env.DATABASE_URL;

const pool = DATABASE_URL
  ? new Pool({ connectionString: DATABASE_URL })
  : null;

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '6mb' }));

// Rate limit public ordering & assistance routes against abuse
const publicOrderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this device. Please wait a moment.' },
});

// Optional network-level restriction for owner routes (no login screen required)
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
    database: dbConnected ? 'postgresql_connected' : 'not_configured',
    fixedWhatsAppRecipient: FIXED_WHATSAPP_RECIPIENT,
    whatsappConfigured: Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    ),
  });
});

// Validate QR table identifier
app.get('/api/tables/validate/:qrToken', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ error: 'PostgreSQL DATABASE_URL not configured.' });
  }
  const { qrToken } = req.params;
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
});

// Place order with server-side menu price & availability validation
app.post('/api/orders', publicOrderLimiter, async (req, res) => {
  const payload = req.body;
  if (!payload || !payload.qrToken || !Array.isArray(payload.items) || !payload.items.length) {
    return res.status(400).json({ error: 'Invalid order payload.' });
  }

  if (!pool) {
    // Allow frontend prototype to relay Socket.IO / WhatsApp when Postgres isn't started yet
    io.emit('order:created', payload);
    return res.status(201).json({ order: payload, storage: 'relay_only' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Duplicate prevention
    if (payload.idempotencyKey) {
      const existing = await client.query(
        'SELECT * FROM orders WHERE idempotency_key = $1 LIMIT 1',
        [payload.idempotencyKey]
      );
      if (existing.rows.length) {
        await client.query('COMMIT');
        return res.status(200).json({ order: existing.rows[0], deduplicated: true });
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
    const settings = settingsRes.rows[0] || { restaurant_id: 'SHAHUJI_FOOD_JSR', tax_percent: 0 };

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
    const savedOrder = insertRes.rows[0];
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
  if (pool) {
    await pool.query('UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2', [
      status,
      orderId,
    ]);
  }
  io.emit('order:updated', { orderId, status });
  return res.json({ ok: true, orderId, status });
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

io.on('connection', (socket) => {
  socket.emit('connected', { restaurant: 'SHAHUJI FOOD' });
});

server.listen(PORT, () => {
  console.log(`SHAHUJI FOOD self-hosted server listening on http://localhost:${PORT}`);
  console.log(`Fixed WhatsApp recipient: ${FIXED_WHATSAPP_RECIPIENT}`);
});
