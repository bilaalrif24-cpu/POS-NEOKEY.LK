# Moving from BH POS STUDIO to POS NEOKEY

The old app kept everything in the browser (`localStorage`, key `bhpos1`). POS NEOKEY keeps it in the cloud database, so
the data has to be copied once. **Nothing is deleted from the old app.**

## Option A — automatic (same address / same browser)
1. Deploy POS NEOKEY on the **same web address** the old app used (or open the new app in the same browser where you used the old one on that address).
2. Create your account (Start free trial) or sign in.
3. The Dashboard shows **"We found your BH POS STUDIO data on this device"** → press **Import my data now**.
4. Products, customers (with balances), invoices, expenses, stock history and your business settings/logo are copied.
   Invoice numbering continues after your last old invoice (e.g. next is `INV-00015`).
5. The original browser data stays untouched as a safety copy.

## Option B — backup file (different address or another computer)
1. In the **old** app: Settings → Download backup.
2. In POS NEOKEY (as the owner): Settings → **Restore file** → choose that file. Old and new backup formats are both accepted.

## Option C — spreadsheets
Products → Import CSV (columns: `name, barcode, category, buy, sell, stock, low` + optional `wholesale, expiry`).

## Cut-over plan
* The new Worker is named `pos-neokey`, so your old site keeps running until you decide to switch.
* Test the new site, import, check a few invoices, then attach your custom domain to the new Worker (or tell staff the new address).
* Staff accounts: Settings → Staff (PRO/trial) — each person gets their own login and role.
