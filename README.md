# CatalogPulse

B2B Product Catalog Management, Automated CSV Ingestion Pipeline, Role-Based Access Control (RBAC), and AI Metadata Enrichment platform built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **PostgreSQL**, and **Prisma ORM**.

## Key Features

- **Automated CSV Ingestion Pipeline:** Upload vendor CSV catalogs (`sku, name, category, price, stock`) with quoted-field parsing, Zod row-by-row validation, duplicate-SKU detection, and 100-row chunked Prisma `$transaction` upserts.
- **Partial-Failure Recovery:** Valid rows are committed idempotently (`upsert` on unique `sku`), while failed rows are recorded in `import_errors` with exact line numbers and reasons and can be exported as a downloadable errors CSV.
- **Login Abuse Protection:** Persists failed login attempts by client address and email, then rate-limits after five failures in a 15-minute window. Configure the reverse proxy to overwrite `X-Real-IP`/`X-Forwarded-For` so clients cannot spoof the address.
- **Server-Enforced RBAC:** Supports `ADMIN`, `MANAGER`, and `VIEWER` roles using `HttpOnly` signed JWT cookies (`jose`), `bcryptjs` password hashing, Next.js Edge middleware, and route-level `requireRole()` guards.
- **AI Catalog Enrichment:** Generates concise B2B product descriptions and search tags via Gemini or OpenAI (with Zod response validation and deterministic fallback when no API key is configured).
- **Audit Trail & PDF Summary Report:** Tracks product and import activity in PostgreSQL (`audit_logs`) and exports a print-ready inventory summary report.

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons
- **Backend & Validation:** Next.js Route Handlers, Zod
- **Database & ORM:** PostgreSQL, Prisma ORM (`Decimal(10, 2)` pricing, B-tree indexes)
- **Authentication:** `jose` (HS256 JWT in `HttpOnly` cookie), `bcryptjs`
- **Testing:** Vitest

## Architecture Overview

```text
Browser UI (/login, /dashboard)
  ├── Catalog Table (Search, Category Filter, Sort, Pagination, Edit/Delete, AI Enrich, PDF Print)
  ├── CSV Ingestion Modal (Upload, Validation Summary, Error CSV Download)
  └── Import History & Audit Logs
        │  HttpOnly JWT Cookie
        ▼
Next.js Route Handlers (/api/*) + requireRole()
  ├── /api/auth/*          Login, Logout, Session
  ├── /api/products/*      CRUD + Server-side Search/Pagination + AI Enrich
  ├── /api/imports/*       CSV Pipeline + Failed Row CSV Export
  └── /api/audit-logs      Activity Feed
        │
        ▼
Prisma ORM ──▶ PostgreSQL (users, products, import_jobs, import_errors, audit_logs)
```

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `DATABASE_URL` with your PostgreSQL connection string and set a `JWT_SECRET` with at least 32 random characters.

3. **Push Prisma schema & seed local demo data:**
   ```bash
   npm run db:push
   npm run db:seed
   ```
   `db:push` creates/updates the schema, including persistent failed-login attempt tracking. The seed command refuses to run in production.

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Demo Credentials

These fixed credentials are for local development only. The seed script refuses to run when `NODE_ENV=production`, and demo quick-fill buttons are hidden in production builds. Never reuse these credentials for a deployed environment.

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@catalogpulse.dev` | `Password@123` | Full access (CSV import, create/edit/delete, AI enrich) |
| `MANAGER` | `manager@catalogpulse.dev` | `Password@123` | CSV import, create/edit, AI enrich (`403` on delete) |
| `VIEWER` | `viewer@catalogpulse.dev` | `Password@123` | Read-only catalog, import history, audit logs, PDF export |

## Sample CSV Files

- `sample-data/valid-catalog.csv`: 20 clean product rows (`COMPLETED` import).
- `sample-data/mixed-errors.csv`: 12 rows including intentional invalid prices, negative/decimal stocks, missing fields, and duplicate SKUs (`PARTIAL` import with downloadable errors CSV).

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run test` — Run Vitest unit tests
- `npm run typecheck` — Run TypeScript strict type checking
- `npm run lint` — Run ESLint
- `npm run build` — Generate Prisma client and build for production

## Hosted demo deployment

The Railway container runs committed Prisma migrations, then idempotently creates one demo administrator and fictional catalog records from `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD`. Set both values as Railway secrets; the seed refuses a missing or short password and never uses the local demo passwords above. Do not use real customer or supplier data. The `/login` page is public, while product and import routes remain behind authentication and role checks.
