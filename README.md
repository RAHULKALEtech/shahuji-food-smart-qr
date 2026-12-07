# SHAHUJI FOOD — Smart QR-Based Restaurant Ordering & Management System

A complete, mobile-first restaurant ordering website and direct-access owner dashboard tailored specifically for **SHAHUJI FOOD**.

## Architecture & Key Principles

- **Two Main Interfaces Only**:
  1. **Customer Ordering Interface** (`/` and `/?qr=<tableToken>`)
  2. **Restaurant Owner Dashboard** (`/owner` or `/?view=owner`) — direct access with **no owner login, registration, or staff/waiter/kitchen sub-dashboards**.
- **Permanent Local Persistence (No Cloud Database)**:
  - Uses **IndexedDB** via **Dexie.js** (`ShahujiFoodDB`) + `localStorage` for small preferences.
  - Stores restaurant profile, settings, menu categories, all 13 menu categories & items from SHAHUJI FOOD's printed menu, portion pricing (`Full Plate`, `Half Plate`, `Regular`, `Large`), uploaded images as IndexedDB Blobs, tables & unique QR identifiers, orders, customer assistance requests, notification logs, and full JSON Backup/Restore.
- **Self-Hosted Multi-Device Backend (`server/`)**:
  - **Node.js + Express + PostgreSQL + Socket.IO** for live cross-device synchronization between customer phones and the owner counter (since browser IndexedDB is per-device).
  - **Meta WhatsApp Business Cloud API** (`server/whatsappService.js`) configured with fixed recipient **`+919960509135`** on the backend.

## Running Locally (Prototype Mode with IndexedDB)

```bash
npm install
npm run dev
```

Open `http://localhost:5173` for the Customer Interface, or `http://localhost:5173/owner` for the Owner Dashboard.

## Running Self-Hosted Backend (PostgreSQL + WhatsApp Cloud API)

1. Create a local PostgreSQL database and apply `server/schema.sql`:
   ```bash
   psql -U postgres -d shahuji_food -f server/schema.sql
   ```
2. Configure `server/.env` from `server/.env.example` with your `DATABASE_URL` and Meta WhatsApp Business Cloud API credentials (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`).
3. Start the server:
   ```bash
   cd server
   npm install
   npm start
   ```
