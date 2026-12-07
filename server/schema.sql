-- SHAHUJI FOOD Self-Hosted PostgreSQL Schema (No Cloud Database)

CREATE TABLE IF NOT EXISTS restaurant_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  restaurant_id TEXT NOT NULL DEFAULT 'SHAHUJI_FOOD_JSR',
  name TEXT NOT NULL DEFAULT 'SHAHUJI FOOD',
  tagline TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '+91 99605 09135',
  fixed_whatsapp_number TEXT NOT NULL DEFAULT '+919960509135' CHECK (fixed_whatsapp_number = '+919960509135'),
  tax_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  tax_label TEXT NOT NULL DEFAULT 'GST',
  currency_symbol TEXT NOT NULL DEFAULT '₹',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  portions JSONB NOT NULL,
  dietary TEXT NOT NULL DEFAULT 'veg' CHECK (dietary IN ('veg', 'non-veg')),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  prep_time_minutes INTEGER NOT NULL DEFAULT 12,
  offer_tag TEXT,
  discount_percent INTEGER NOT NULL DEFAULT 0,
  popular BOOLEAN NOT NULL DEFAULT FALSE,
  recommended BOOLEAN NOT NULL DEFAULT FALSE,
  image_data_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dining_tables (
  id TEXT PRIMARY KEY,
  table_number TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 4,
  qr_token TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  table_id TEXT NOT NULL REFERENCES dining_tables(id),
  table_number TEXT NOT NULL,
  qr_token TEXT NOT NULL,
  items JSONB NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  tax_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  final_amount NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Preparing', 'Ready', 'Served', 'Rejected')),
  notes TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assistance_requests (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  table_id TEXT NOT NULL REFERENCES dining_tables(id),
  table_number TEXT NOT NULL,
  request_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'In Progress', 'Completed')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('order', 'assistance')),
  reference_id TEXT NOT NULL,
  table_number TEXT NOT NULL,
  recipient TEXT NOT NULL DEFAULT '+919960509135' CHECK (recipient = '+919960509135'),
  message TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  error_detail TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS order_seq START 1001;
CREATE SEQUENCE IF NOT EXISTS request_seq START 1001;
