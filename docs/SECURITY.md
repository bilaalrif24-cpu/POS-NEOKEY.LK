# POS NEOKEY — security model

* **Passwords**: PBKDF2-SHA-256, 100,000 iterations, random salt per user. Stored hashes only. Minimum 8 characters, common/numeric-only passwords refused.
* **Sessions**: random 256-bit token in an `HttpOnly; SameSite=Lax; Secure` cookie. Only a SHA-256 hash of the token is stored. 12 h (or 30 days with "keep me signed in", sliding). Each device can be signed out from Settings → Signed-in devices. Changing a password signs out all other devices.
* **Brute force**: 5 failed sign-ins per account / 40 per network in 15 minutes → temporary lock. Unknown users get the same error and timing as wrong passwords.
* **CSRF**: every state-changing request needs a custom `x-nk` header and a same-origin `Origin`.
* **Authorisation (server-side)**: every API call re-checks session → business membership → role → plan. Roles: owner, manager, cashier, accountant (what each may write is in `src/lib/perms.js`). Cashiers cannot change settings, products, delete, or cancel invoices.
* **PRO**: stored in the database and enforced by the Worker (collections, staff, backups, sync, settings fields). Nothing in the browser can switch it on. White-label drawing of an invoice happens in the browser by design; the server refuses to store the white-label settings for non-PRO businesses.
* **No hard-coded credentials / no secrets in the front-end.** The only secret is the one-time `ADMIN_BOOTSTRAP_TOKEN`, deleted after setup.
* **Audit log**: sign-ins, failed sign-ins, staff changes, invoice cancellations, deletions, settings changes, backups/restores, admin actions.
* **Headers**: CSP, X-Frame-Options DENY, nosniff, strict referrer policy (`public/_headers`). The app uses inline event handlers, so CSP allows `'unsafe-inline'` scripts; all scripts are served from your own domain (no third-party CDNs).
* **Known limits**: no e-mail verification / e-mail password reset (needs an e-mail provider; owners are reset by the platform admin, staff by their owner). Stock can briefly go negative if two devices sell the last unit at the same moment (shown as out-of-stock).
