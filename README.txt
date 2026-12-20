POS NEOKEY
SMART BUSINESS, SIMPLE BILLING

This is an upgraded version of the supplied BH POS STUDIO project.

Included existing modules:
- Dashboard and sales analytics
- POS billing, discounts, tax and payment handling
- Products, stock and purchases
- Customers, credit balances and payments
- Expenses and reports
- Existing invoice print and A4 PDF generation
- CSV import/export and local backup/restore

New additions in this version:
- POS NEOKEY branding and app identity
- Business Hub
- WhatsApp business contact and prepared-message sharing
- WhatsApp group invitation link setting
- Invoice white-label footer preference

IMPORTANT LIMITATIONS
- Existing data remains in this browser's localStorage. This build does not yet provide real multi-device cloud sync or user accounts.
- WhatsApp sharing opens WhatsApp with a prepared message; the user must review and send it.
- The invoice branding preference is a local UI preference, not secure paid PRO entitlement. A production subscription needs a server-side backend and payment verification.
- Cloudflare Workers + D1 backend is not provisioned by this ZIP. See SETUP.md.

Deploy the `public` directory as the Cloudflare Pages static asset directory, or adapt the supplied wrangler configuration to your Cloudflare project.
