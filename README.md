# INMY Local Restaurant Bill

A full-stack MERN (MongoDB, Express.js, React.js, Node.js, Tailwind CSS, JWT) **Restaurant POS Billing, Inventory Management, and Admin Control Platform**.

## Features

### Partner Dashboard (`/partner`)
- **Partner Login**: Secure JWT authentication with strict per-partner data isolation.
- **Dashboard**: Today's total sales, today's total bills, total products, low-stock products, and recent bills.
- **POS Billing**: Fast grid-based billing with category filters, search, quantity controls, flat/percent discount, customer WhatsApp mobile input, and idempotent bill generation.
- **WhatsApp Bill Sharing**: One-click WhatsApp share link (`wa.me`) pre-filled with restaurant name, invoice number, date, items, quantities, and total.
- **Thermal Printer Integration (58mm & 80mm)**:
  - Browser / System receipt print
  - USB / Serial ESC/POS thermal printing via Web Serial API
  - Bluetooth ESC/POS thermal printing via Web Bluetooth API
- **Inventory & Menu Management**: Unified products & categories with optional image upload, stock updates, low-stock alerts, enable/disable toggles, automatic stock deduction on billing, and stock transaction history.
- **Bills History & Sales Reports**: Search by invoice number or customer mobile, date filters, reprint/re-share, best-selling products, and PDF/Excel export.

### Admin Dashboard (`/admin`)
- **Admin Authentication**: Protected JWT admin routes.
- **Platform Overview**: Total/active/inactive partners, total/today/monthly sales, total bills, and sales charts.
- **Partner Management**: Create partners with credential generator, edit details, activate/deactivate, reset passwords, delete partners, and inspect partner bills, inventory, menu, and reports.
- **Reports & Settings**: Daily/weekly/monthly/partner-wise sales with PDF & Excel export, plus admin profile and default platform billing settings.

## Setup & Running Locally

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Backend Environment
Edit `backend/.env` (created from `backend/.env.example`):
- Set `MONGODB_URI` to your MongoDB connection string (or set `USE_IN_MEMORY_DB=true` for zero-setup local testing).
- Set a strong `JWT_SECRET`.

### 3. Seed Demo Data (Optional)
```bash
npm run seed
```
Demo credentials created by seed:
- **Admin**: `admin` / `Admin@123`
- **Partner**: `spicegarden` / `Partner@123`

### 4. Start Backend & Frontend
```bash
# Terminal 1
npm run dev:backend

# Terminal 2
npm run dev:frontend
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

# INMY-Business-tools
