# POS NEOKEY — SMART BUSINESS, SIMPLE BILLING

Premium cloud POS & business management for small and medium businesses. Upgraded from BH POS STUDIO.
**Cloudflare Workers + D1** · installable PWA · works offline · Sinhala / Tamil / English.

## Milestone 1 (this package) — Foundation
| Area | Status |
|---|---|
| Rebrand to **POS NEOKEY** (logo, favicon, splash, PWA icons, glass dark-navy / electric-blue theme, light & dark mode) | ✅ |
| Secure accounts (server-side PBKDF2, HttpOnly sessions, lockout, device list, password change) | ✅ |
| Cloud database (D1) with per-record sync, atomic stock/balance updates, multi-device | ✅ |
| Offline billing with safe synchronisation (provisional `OFL-` numbers renumbered on sync) | ✅ |
| Roles & staff (owner / manager / cashier / accountant), enforced on the server | ✅ |
| Platform admin panel, PRO / FREE / trial logic, upgrade requests, announcements | ✅ |
| Cloud backup (daily automatic + manual), restore, export / import | ✅ |
| White-label (**Remove app branding**), custom footer, invoice colour templates (PRO) | ✅ |
| Existing features preserved: POS billing, products, inventory, customers, expenses, reports, **Print**, **A4 PDF invoice** (Sinhala/Tamil safe), WhatsApp invoice, CSV import/export | ✅ |
| One-click import of existing BH POS STUDIO data | ✅ |
| Tailwind built locally (no CDN warning), jsPDF bundled (works offline) | ✅ |

Coming in the next milestones: suppliers & purchases, returns/refunds, invoice cancellation UI, expiry alerts, advanced reports (weekly/yearly/tax/PDF),
WhatsApp Business Connect + community page, cash drawer & daily closing, loyalty, coupons, branches, staff UI, audit-log viewer.
(Server-side support for these collections, roles and audit logging is already in place.)

## Quick start
See **SETUP.md**. Migration of your old data: **docs/MIGRATION.md**. Security notes: **docs/SECURITY.md**.

## Project layout
```
wrangler.jsonc        Worker + assets + D1 + cron configuration
migrations/           D1 schema (apply with wrangler d1 migrations apply)
src/worker.js         API entry + daily cron      src/routes/*  auth, sync, backup, business, admin
src/lib/*             crypto, plans/entitlements, permissions, http helpers
public/               the app (index.html, css/, js/, assets/, sw.js, manifest, _headers)
tests/                API (81 checks) + browser end-to-end (40 checks) tests
```

## Test results for this milestone
* `tests/api.mjs` — 81/81: registration, sign-in, lockout, CSRF, sync, atomic stock with two devices, offline-invoice numbering, roles, admin, FREE vs PRO gating, backups/restore/import, 600-invoice data set.
* `tests/ui.mjs` — 40/40 in a real DOM against the real Worker + D1: login/branding, registration, billing maths (unchanged), PDF content, Print receipt, offline sale → sync → renumber, second device, BH POS data migration, role-restricted menus, admin panel, sign-out.
* Visual check in Chromium (desktop + 390 px phone, dark & light).
