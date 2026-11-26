# ClientChase

**Never lose a client. Never miss a payment.**

ClientChase is a lightweight client and payment management app for freelancers, consultants and small agencies. It keeps clients, proposals, invoices, payments and follow-up reminders in one place, without the weight of a traditional CRM.

---

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [Firebase configuration](#firebase-configuration)
- [Database setup](#database-setup)
- [Development commands](#development-commands)
- [Testing](#testing)
- [Production build](#production-build)
- [Deployment guide](#deployment-guide)
- [Backups](#backups)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)

---

## Features

| Area | What you can do |
| --- | --- |
| **Authentication** | Email/password sign-up and login, Google sign-in (optional), password reset (including an in-app reset page), sign-out of this device or all devices, change password. |
| **Onboarding** | Full name, business name, email, country, preferred currency (NGN / USD) and time zone, all editable later. |
| **Overview dashboard** | Outstanding, overdue and paid totals, active proposal value, total and active clients, upcoming follow-ups with quick actions, overdue payments, recent proposals, recent activity, and a paid/pending/overdue financial summary. Every figure comes from your own records. |
| **Clients** | Create, edit, delete (blocked when invoices or proposals exist, to protect financial history; archive instead), search, filter by status, sort and paginate. The detail page shows proposals, invoices, payment history, follow-up history, notes, outstanding balance and total business value, plus quick actions. |
| **Proposals** | Create, edit, delete, change status (Draft → Sent → Viewed → Accepted / Rejected / Expired), expiry date and follow-up date (which creates a reminder automatically). Overview of total, pending, accepted and rejected values. Search and filter. Turn an accepted proposal into an invoice. |
| **Invoices** | Create, edit, delete, cancel or restore. Auto-numbering (`INV-0001`…) with unique numbers per user. Multiple partial payments, with overpayment blocked. Paid, partially paid and overdue are calculated automatically from payments and the due date in your time zone. Downloadable PDF invoices. |
| **Follow-ups** | Proposal, invoice-payment, client-communication and general reminders with priority. Overdue, today and upcoming buckets. Complete or reopen, snooze (1, 3 or 7 days), reschedule, edit and delete. A notification bell shows what needs attention. |
| **Message templates** | Seven editable templates (proposal follow-ups, invoice due, 1st and 2nd overdue, final reminder, client check-in) with `{{client_name}}`, `{{invoice_number}}`, `{{amount}}`, `{{balance}}`, `{{due_date}}`, `{{business_name}}` and more. Preview with real record data, then copy to the clipboard. Nothing is sent automatically. |
| **Reports** | Revenue recorded (payments) vs invoiced, current outstanding and overdue balances, proposal acceptance rate, clients, a monthly payment activity chart and payments by method. Periods: this month, last month, last 3 or 6 months, this year, or a custom range. |
| **Settings** | Profile (name, business name and address, phone, payment instructions, logo), preferences (currency, time zone, date format, theme, invoice prefix), security, and CSV exports (clients, proposals, invoices, payments). |

## Technology stack

- **Next.js 16** (App Router, Server Components, Server Actions, Route Handlers), **React 19**, **TypeScript** (strict)
- **Tailwind CSS v4** + **shadcn/ui**-style components (Radix primitives) + **Lucide** icons
- **Prisma 6** ORM with **SQLite** (local file, migrations, indexes)
- **Firebase Authentication**, used for identity only, with the **Firebase Admin SDK** verifying sessions on the server
- **Zod** validation, **Recharts** charts, **pdf-lib** PDFs, **sonner** toasts, **next-themes**
- **Vitest** unit tests and **Playwright** end-to-end tests against the Firebase Auth Emulator

## Screenshots

Captured automatically by the end-to-end test run (`docs/screenshots/`).

| Overview | Invoice with partial payments |
| --- | --- |
| ![Overview](docs/screenshots/overview.png) | ![Invoice](docs/screenshots/invoice.png) |
| **Follow-ups** | **Reports** |
| ![Follow-ups](docs/screenshots/follow-ups.png) | ![Reports](docs/screenshots/reports.png) |

## Architecture

```
Browser ──(Firebase JS SDK: sign-in)──► Firebase Auth
   │  ID token (once, right after sign-in)
   ▼
POST /api/auth/session ──► Admin SDK verifyIdToken ──► createSessionCookie (httpOnly, 5 days)
   │
   ▼
Every page / server action / route handler:
   cookies() → Admin SDK verifySessionCookie(checkRevoked) → User row (by firebaseUid)
   → Prisma queries ALWAYS scoped by that user's id
```

- **Firebase is used only for authentication.** All business data lives in SQLite.
- The browser never sends a user ID. Identity always comes from the verified session cookie.
- `src/proxy.ts` (Next 16 middleware) only does an *optimistic* redirect for visitors with no cookie. The real checks happen server-side in `requireUser()` / `requireUserForAction()` / `getCurrentUser()`.

### Folder structure

```
prisma/                 schema.prisma, migrations/, seed.dev.ts (optional, dev only)
src/app/(auth)/         login, signup, forgot-password, reset-password
src/app/(app)/          overview, clients, proposals, invoices, follow-ups (+templates), reports, settings
src/app/api/            auth/session, invoices/[id]/pdf, export/[type], logo
src/components/         ui/ (design system), shell/ (sidebar, topbar), shared widgets
src/lib/                money, dates, validation, invoice-status, templates, csv (pure, unit-tested)
src/lib/server/         db, auth, firebase-admin, actions/*, queries/*, invoice-pdf, rate-limit
tests/unit/             Vitest
tests/e2e/              Playwright
scripts/                backup-db.ts, with-env.mjs
```

### Database schema

| Model | Purpose | Key constraints and indexes |
| --- | --- | --- |
| `User` | Local account linked to a Firebase UID | `firebaseUid` unique |
| `UserSettings` | Profile, business details, currency, time zone, date format, theme, invoice prefix/counter, logo (bytes) | `userId` unique (1:1) |
| `Client` | Client records with status | `(userId, status)`, `(userId, name)`, `(userId, createdAt)` |
| `Proposal` | Quotes with amount and status | `(userId, status)`, `(userId, clientId)`; client delete **restricted** |
| `Invoice` | Amount, paid, balance, lifecycle status, dates | **`(userId, number)` unique**, `(userId, dueDate)`, `(userId, status)`; client delete **restricted** |
| `Payment` | Individual payments against an invoice | `(userId, paidOn)`, `invoiceId`; invoice delete **restricted** (financial history kept) |
| `FollowUp` | Reminders, optionally linked to a client, proposal or invoice | `(userId, status, dueAt)`; links set to NULL if the target is deleted |
| `MessageTemplate` | Per-user editable templates | `(userId, key)` unique |
| `ActivityLog` | Audit trail powering "Recent activity" | `(userId, createdAt)` |

Every business table has a `userId` with `onDelete: Cascade` from `User`.

**Money and dates**

- Money is stored as **integer minor units** (`BigInt`: kobo or cents) and parsed from decimal strings with no floating-point arithmetic (`src/lib/money.ts`). Totals are always grouped **per currency**, so NGN and USD are never added together.
- Invoice status is stored as a lifecycle value (`DRAFT | SENT | CANCELLED`). *Paid*, *Partially paid* and *Overdue* are **derived** (`src/lib/invoice-status.ts`):
  - outstanding = amount − total payments
  - *Paid* only when the balance is exactly 0
  - *Overdue* when the due date is before **today in the user's time zone** and a balance remains
- Payments are recorded in a transaction with an atomic conditional update (`balance >= amount`), so concurrent payments can't overpay an invoice.
- Business dates (issue, due, expiry, payment) are `YYYY-MM-DD` strings in the user's zone. Follow-up times are UTC instants, converted from the user's zone with DST-aware helpers (`src/lib/dates.ts`).

## Installation

Requirements: **Node.js 20.9+** (22 LTS recommended) and npm.

```bash
git clone <your-repo> clientchase && cd clientchase
npm install                 # also runs `prisma generate`
cp .env.example .env        # then fill in the Firebase values (see below)
npx prisma migrate deploy   # creates prisma/dev.db
npm run dev                 # http://localhost:3000
```

> **npm 12 install scripts.** npm 12 blocks dependency install scripts unless approved. After the first `npm install`, run
> `npm install-scripts approve @prisma/engines @prisma/client prisma esbuild @firebase/util protobufjs`, then `npm rebuild` and `npx prisma generate`.

## Environment variables

See `.env.example` for the full list.

| Variable | Where | Description |
| --- | --- | --- |
| `DATABASE_URL` | server | SQLite file, e.g. `file:./dev.db` (relative to `prisma/`) or `file:/data/clientchase.db` |
| `APP_URL` | server | Public origin, used for the same-origin check on the session endpoint |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | browser | Firebase web config (public by design) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | browser | e.g. `your-project.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | browser | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | browser | Firebase web app ID |
| `NEXT_PUBLIC_FIREBASE_GOOGLE_ENABLED` | browser | `true` shows "Continue with Google" |
| `FIREBASE_PROJECT_ID` | **server secret** | Admin SDK project ID |
| `FIREBASE_CLIENT_EMAIL` | **server secret** | Service account email |
| `FIREBASE_PRIVATE_KEY` | **server secret** | Service account private key (keep the `\n` escapes) |
| `FIREBASE_AUTH_EMULATOR_HOST`, `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | dev/test only | Point both SDKs at the local Auth emulator |

`NEXT_PUBLIC_*` values are inlined into the browser bundle **at build time**. Rebuild after changing them.

## Firebase configuration

1. Create a project at <https://console.firebase.google.com>. You don't need Firestore, Realtime Database or Storage.
2. **Authentication → Sign-in method**: enable **Email/Password**. Optionally enable **Google**.
3. **Authentication → Settings → Authorized domains**: add your production domain (and `localhost` for development).
4. **Project settings → General → Your apps → Web app**: copy `apiKey`, `authDomain`, `projectId` and `appId` into the `NEXT_PUBLIC_FIREBASE_*` variables.
5. **Project settings → Service accounts → Generate new private key**: copy `project_id`, `client_email` and `private_key` into `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`. **Never commit this file or expose it to the browser.**
6. *(Recommended)* **Authentication → Templates → Password reset → Customize action URL**: set it to `https://<your-domain>/reset-password` so reset links open ClientChase's own page. Without this, Firebase's hosted reset page is used, which also works.

### Local development without a Firebase project

Use the Firebase Auth Emulator (no Java needed):

```bash
npm i -g firebase-tools     # or use npx firebase-tools
npm run emulators           # Auth emulator on 127.0.0.1:9099
```

Then use a project ID that starts with `demo-` in `.env`, set both emulator variables, and set any placeholder API key, for example:

```
NEXT_PUBLIC_FIREBASE_API_KEY="demo-api-key"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-clientchase"
FIREBASE_PROJECT_ID="demo-clientchase"
NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
```

## Database setup

```bash
npx prisma migrate deploy            # apply migrations (production and CI)
npm run db:migrate -- --name <name>  # create a new migration after editing schema.prisma (dev)
npm run db:studio                    # browse data
npm run db:seed:dev -- you@example.com   # OPTIONAL dev-only sample data for an existing account
```

New accounts always start empty. The seed script never runs automatically and refuses to run when `NODE_ENV=production`. Sample records are prefixed with `Sample:`.

## Development commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm run lint` | ESLint (Next.js config) |
| `npm test` | Vitest unit tests |
| `npm run build:e2e` then `npm run test:e2e` | End-to-end tests (see below) |
| `npm run build` / `npm start` | Production build / server |
| `npm run db:backup` | Online SQLite backup |

## Testing

**Unit tests** (`tests/unit`) cover money parsing and formatting, time-zone and date logic, invoice status derivation, invoice numbering, template rendering, CSV escaping (including formula injection), report ranges, redirect safety, upload type detection and validation schemas.

**End-to-end tests** (`tests/e2e`) drive the real production build in Chrome against the Auth emulator and a throwaway database (`prisma/e2e.db`). They cover registration, onboarding, login, logout, wrong passwords, password reset via the emulator's email outbox, forged cookies and tokens, client, proposal and invoice CRUD, partial payments, overdue detection, overpayment rejection, duplicate invoice numbers, PDF and CSV downloads, follow-up create/complete/snooze, template preview and clipboard copy, dashboard and report figures, settings, **cross-account data isolation** (URL access, API access and forged form submissions), and mobile layout overflow on every main page.

```bash
npm run emulators                 # terminal 1
npm run build:e2e                 # deletes the throwaway prisma/e2e.db, migrates it, builds into .next-e2e
npm run test:e2e                  # starts the e2e server on :3100 and runs Playwright
```

Playwright uses your installed Google Chrome (`channel: "chrome"`). Set `E2E_BROWSER_CHANNEL=msedge` to use Edge, or run `npx playwright install chromium` and set `E2E_BROWSER_CHANNEL=chromium`.

## Production build

```bash
npm ci
npx prisma migrate deploy
npm run build
npm start            # PORT=3000 by default
```

## Deployment guide

> **SQLite needs a persistent, writable disk.** Do **not** deploy to serverless or ephemeral filesystems (Vercel functions, Netlify functions, Cloud Run without a volume, and so on). The database would be lost on every deploy or cold start, and concurrent instances would each get their own copy. ClientChase is designed to run as **one long-running Node process with one persistent volume**.

Compatible low-cost options:

1. **Any VPS (Hetzner, DigitalOcean, Lightsail, and others) with Docker.** This is the recommended option.
   ```bash
   cp .env.example .env    # fill in production values; DATABASE_URL is set by compose
   docker compose up -d --build
   ```
   `docker-compose.yml` mounts the named volume `clientchase-data` at `/data`. The database file `/data/clientchase.db` survives container restarts, rebuilds and upgrades. Migrations run automatically on start (`prisma migrate deploy`). Put a reverse proxy (Caddy, Nginx or Traefik) in front for HTTPS.
2. **Fly.io / Railway / Render** with a **persistent volume** mounted at `/data` and `DATABASE_URL=file:/data/clientchase.db`. Keep the app scaled to **one instance**.
3. **Bare metal / systemd**: `npm ci && npx prisma migrate deploy && npm run build`, then run `npm start` under systemd or pm2 with `DATABASE_URL` pointing at a file on a durable disk (for example `/var/lib/clientchase/clientchase.db`).

Checklist:

- [ ] Real Firebase web and admin credentials set. `FIREBASE_AUTH_EMULATOR_HOST` **not** set (the app refuses to start with it in production).
- [ ] `APP_URL` set to your HTTPS origin, and the domain added to Firebase authorized domains.
- [ ] `DATABASE_URL` points to a persistent volume.
- [ ] Backups scheduled (below).
- [ ] Single instance. The in-memory rate limiter and SQLite both assume one process.

## Backups

`npm run db:backup` uses SQLite's `VACUUM INTO` to write a consistent copy while the app is running:

```bash
BACKUP_DIR=/data/backups BACKUP_KEEP=14 npm run db:backup
```

Example daily cron on the Docker host:

```cron
0 3 * * * docker compose -f /srv/clientchase/docker-compose.yml exec -T app sh -c 'BACKUP_DIR=/data/backups BACKUP_KEEP=14 npx tsx scripts/backup-db.ts'
```

Copy the backups off the server as well (for example with `rclone` to object storage). To restore, stop the app, replace `clientchase.db` with a backup file, and start the app again.

> `tsx` is a dev dependency. In the slim production image, use `sqlite3 /data/clientchase.db "VACUUM INTO '/data/backups/manual.db'"` (sqlite3 is installed in the image) or install `tsx`.

## Security notes

- **Server-side identity.** Session cookies are `httpOnly`, `SameSite=Lax` and `Secure` in production, minted only from a *recently issued* Firebase ID token, and verified with `checkRevoked` on **every** request, server action and API call.
- **Data isolation.** Every query includes `userId` from the verified session. Updates and deletes look up the record with `{ id, userId }` first. Linked IDs submitted in forms (client, proposal, invoice) are re-checked for ownership. The e2e suite includes attacks that inject a foreign client ID.
- **Validation.** Every server action validates input with Zod. Amounts, dates, enums and lengths are bounded.
- **CSRF.** Server Actions have Next.js's built-in Origin check. The session route handler checks `Origin` and rejects cross-site requests.
- **Rate limiting.** Session creation is limited to 20 per minute per IP, and exports to 30 per minute per user.
- **Secrets.** Firebase Admin credentials are server-only (`server-only` imports and no `NEXT_PUBLIC_` prefix). `.env` is git-ignored.
- **Uploads.** Logos are limited to 512 KB, type-checked by magic bytes (PNG or JPEG only, no SVG), stored in the database, and served only to their owner with `nosniff` and a restrictive CSP.
- **CSV exports** are protected against spreadsheet formula injection.
- **Headers.** `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and a permissions policy.
- **Errors.** Users see generic messages with a reference digest. Details are logged on the server only.

## Known limitations

- **No automatic notifications.** Reminders are in-app only: the dashboard, the Follow-ups page and the notification bell. No emails or WhatsApp messages are sent, and no background scheduler runs. Follow-ups store UTC instants and categories, so an email worker (for example a cron job calling a route that queries due follow-ups) can be added later.
- **Currencies:** NGN and USD only. There is no currency conversion: multi-currency totals are shown side by side.
- **Single instance** only (SQLite plus the in-memory rate limiter).
- **PDFs** use the standard Helvetica font, so the Naira sign is printed as `NGN`.
- **No payment gateway** integration, by design for v1.
