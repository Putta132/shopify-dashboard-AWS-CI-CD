# Ryders Arena — Business Intelligence Dashboard

A modern, dark-themed Business Intelligence & Analytics Dashboard built for **Ryders Arena** (`rydersarena.in`), an Indian motorcycle accessories and riding gear e-commerce store on Shopify.

## Features
- **8 Full Sections**: Overview, Sales Analytics, Product Analytics, Inventory Management, Orders, Customer Analytics, Reports (CSV Export), and Settings.
- **Large Catalog Ready**: Server-side pagination and filtering across thousands of SKUs and variants.
- **INR Currency & Indian Context**: Formatted in `₹` (`en-IN`), featuring realistic Indian motorcycle gear brands (AGV, SMK, Axor, Rynox, Alpinestars, Viaterra, Mo-Tek, etc.) and bike compatibility tags (Royal Enfield, KTM, Bajaj, BMW, etc.).
- **Read-Only & Privacy-Safe**: Customer PII is masked in analytics views, and order mutations are disabled.
- **Clean Data Provider Architecture**: Currently powered by deterministic mock data (`MockDataProvider`), ready to switch to `ShopifyAdminClient` via environment variables.

## Running Locally
1. Copy `.env.example` to `.env.local`
2. Install dependencies: `npm install`
3. Start dev server: `npm run dev`
4. Open `http://localhost:3000`

## Deploying to Vercel
1. Push this repository to GitHub (`.env.local` is gitignored).
2. Import the project in [Vercel](https://vercel.com).
3. Add environment variables (`DATA_SOURCE=mock` initially) in Vercel Project Settings.
4. Deploy!

## Connecting Live Shopify Store (After Authorization)
1. In Shopify Admin -> **Settings -> Apps and sales channels -> Develop apps**, create a custom app.
2. Grant **Read-Only** Admin API scopes: `read_products`, `read_orders`, `read_customers`, `read_inventory`, `read_locations`.
3. Copy the Admin API Access Token (`shpat_...`) into Vercel's `SHOPIFY_ADMIN_ACCESS_TOKEN` environment variable and set `SHOPIFY_STORE_DOMAIN` and `DATA_SOURCE=shopify`.
