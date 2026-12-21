# POS NEOKEY — Setup & deployment (Cloudflare Workers + D1)

You need: a free Cloudflare account, Node.js 18+ on your computer, and this project folder.
Nothing here needs a credit card. Total time: about 10 minutes.

## 1. Install
```bash
npm install
npx wrangler login          # opens the browser once to authorise your Cloudflare account
```

## 2. Connect the existing D1 database
The `wrangler.jsonc` file is already configured for the Cloudflare D1 database named `neokey-db`. Its database ID is set in that file. Do not create a second database unless you intentionally want a fresh installation.

Create the tables in the existing remote database:
```bash
npx wrangler d1 migrations apply neokey-db --remote
```

## 3. Set the one-time admin setup token (secret)
```bash
npx wrangler secret put ADMIN_BOOTSTRAP_TOKEN
```
Type a long random string (for example 40 random characters). You will use it once in step 5.

## 4. Deploy
```bash
npx wrangler deploy
```
Wrangler prints your address, e.g. `https://pos-neokey.<your-subdomain>.workers.dev`.
(The app's CSS is already built and included, so no build step is needed.)

## 5. Create your platform-administrator account (one time)
Replace the three values and run (works in Git Bash / macOS / Linux; on Windows PowerShell use `curl.exe`):
```bash
curl -X POST https://YOUR-ADDRESS/api/auth/bootstrap-admin \
  -H "content-type: application/json" -H "x-nk: 1" \
  -d '{"token":"THE-TOKEN-FROM-STEP-3","email":"you@example.com","name":"Your Name","password":"A-strong-password-1"}'
```
Now **remove the token** so nobody can ever use this route again:
```bash
npx wrangler secret delete ADMIN_BOOTSTRAP_TOKEN
```
Sign in at your address with that email and password. You will see the **Admin Panel** (businesses, upgrade requests, PRO activation, announcements, platform settings, activity log). There are **no built-in or demo passwords** anywhere in the system.

## 6. Configure the platform (Admin Panel → Platform settings)
* **NEOKEY BUSINESS COMMUNITY** — your WhatsApp group invitation link (`https://chat.whatsapp.com/...`)
* **Support WhatsApp number** — where customers send payment slips
* **PRO price text** and **payment instructions** shown on the upgrade page

## 7. How PRO is sold (no fake payments)
A business owner pays you (bank transfer, etc.), then presses **Upgrade to PRO** and enters the payment reference.
You verify the payment, and in the Admin Panel press **Approve** (choose the number of days, or 0 for no expiry).
PRO is stored in the database and **checked by the server on every request** — editing the web page cannot unlock it.
If you later connect an online payment provider, its confirmation webhook should call the same database update; nothing else changes.

## Environment variables (`wrangler.jsonc` → `vars`)
| Name | Default | Meaning |
|---|---|---|
| `TRIAL_DAYS` | `60` | Free trial length for new businesses |
| `TRIAL_EXPIRY_BEHAVIOR` | `free` | `free`: keep working on the FREE plan after the trial. `block`: lock the account until upgraded (the old BH POS behaviour) |
| `REGISTRATION_OPEN` | `true` | Set `false` to stop new sign-ups |
| `AUTO_BACKUP_KEEP` | `14` | Automatic cloud backups kept per business |
| `ALLOWED_ORIGINS` | *(empty)* | Extra origins allowed to call the API (normally none) |

Secret: `ADMIN_BOOTSTRAP_TOKEN` (used once, then deleted).

## Deploying from GitHub instead
Connect the repository in Cloudflare → Workers & Pages → Create → Import a repository.
Build command: *(leave empty)* · Deploy command: `npx wrangler deploy`.
Do steps 2, 3 and 5 once from your computer first (the database id must be in `wrangler.jsonc` before the first deploy).
When a later update adds a file in `migrations/`, run `npx wrangler d1 migrations apply neokey-db --remote` before deploying.

## Custom domain
Cloudflare dashboard → your Worker → Settings → Domains & Routes → Add custom domain.
Cookies are marked `Secure` automatically on https.

## Local development
```bash
cp .dev.vars.example .dev.vars      # contains a throw-away ADMIN_BOOTSTRAP_TOKEN
npm run db:migrate:local
npm run dev                         # http://localhost:8787
npm run build:css                   # only needed after you add new Tailwind classes
```

## Tests
```bash
npm test      # starts a throw-away local Worker + D1 and runs the API and browser tests
```

## Free-plan limits (good to know)
Cloudflare Free allows 100,000 Worker requests/day and generous D1 limits. An open POS screen checks for changes every 15 seconds
(only while the tab is visible), so roughly 16 devices open all day fit the free plan. Larger shops: use the $5 Workers Paid plan.
