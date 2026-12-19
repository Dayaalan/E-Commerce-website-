# DECISIONS

Defaults picked without asking. Change any of them by editing the referenced file.

| # | Decision | Why |
|---|----------|-----|
| 1 | Shop is Maruthi Electronics, Thuraiyur (set by owner). Phone, WhatsApp, GSTIN and email remain placeholders in `src/config/shop.ts`. Service area seeded as Thuraiyur taluk, Musiri and Tiruchirappalli pincodes (India Post directory), one showroom. GST state code fixed to 33 (it had the pincode). | Owner filled name/city/address; the rest still blank. |
| 2 | 40 sample products with **fictional brands** (Voltix, Frostline, Aurelia, etc.), all `is_demo = true`. | Avoid attributing invented specs and prices to real brands' real models. |
| 3 | Money stored as integer paise; prices are GST-inclusive with per-product `gst_rate` and `hsn_code`. | No float rounding errors; matches Indian retail (MRP inclusive of taxes). |
| 4 | No seeded reviews or ratings. Ratings come only from verified buyers. | Rule: never invent customer reviews. |
| 5 | Honest pricing: `mrp_paise` is only shown struck-through if it is a real, current MRP; no countdowns or fake "% off". | Differentiator 8. |
| 6 | Next.js 16 defaults kept: `cacheComponents` + `partialPrefetching`; `middleware` is now `src/proxy.ts`. | Latest stable, recommended defaults. |
| 7 | shadcn/ui components are vendored by hand into `src/components/ui` (same API/style). | The shadcn registry host is not reachable from the build sandbox; output is identical in shape. |
| 8 | Fonts: Plus Jakarta Sans (display + body) via `next/font`. | Clean, premium, good Latin + numerals; self-hosted by Next. |
| 9 | Logged-in cart is stored server-side (`carts`/`cart_items`); guests use Zustand + localStorage, merged on login. | Spec. |
| 10 | Compare and recently-viewed live in localStorage only. | No account needed; nothing sensitive. |
| 11 | Coupons are not readable by clients; validated by server code with the service role. | Prevents coupon enumeration and client-side price logic. |
| 12 | Orders, order items and stock are written only by server code (service role / security-definer RPC). Clients can read their own. | Server-only totals and atomic stock. |
| 13 | Product images: local SVG placeholders per category in `public/images/products/` until real photos exist. | No external image hosts needed; zero layout shift. |
| 14 | `profiles.role` cannot be changed by users (column-level grant). First admin is set manually in SQL. | Prevent privilege escalation. |
| 15 | Seed is generated from `scripts/seed-data.ts` into `supabase/seed.sql` so data stays typed and testable. | Single source of truth. |
| 16 | Search uses `websearch_to_tsquery` (English config + unaccent) plus `pg_trgm` similarity on name/brand for typos. | Free, in-database, typo tolerant. |
| 17 | GST rate 18% on all demo products (post Sept 2025 rates) with HSN codes per category. | Verify rates with the shop's CA before going live. |
| 18 | DB types in `src/types/database.ts` are generated (`pnpm db:types` once linked to Supabase). | Typed queries without hand-written models. |
| 19 | `pnpm db:verify` tests migrations, seed idempotency and RLS on a throwaway local Postgres with a minimal auth stub (`supabase/tests/`). | Proves RLS before any hosted project exists. |
| 20 | Water heaters live under "Water Purifiers & Heaters" (slug `water-purifiers`). | Keeps the category list short. |
| 21 | Catalog reads go through `src/lib/catalog` (`CatalogSource`): Supabase when keys exist, otherwise an in-memory demo built from `scripts/seed-data.ts`. | Site builds, previews and tests run with no keys; same data either way. |
| 22 | Filtering/sorting/pagination runs in Postgres via one `browse_products(jsonb)` RPC over a `security_invoker` view. Facets are counted in TS over the category/search scope. | One round trip, no PostgREST quoting issues with spec keys; facet scope is small. |
| 23 | Filter state lives in the URL (`brand`, `min`/`max` in rupees, `spec=Key:Value`, `width`, `rating`, `stock`, `sort`, `page`), validated with Zod. | Shareable, back-button friendly, works without JS for chips and pagination. |
| 24 | Variant selection is client state on a fully static product page (no `?v=`), so product pages prerender. | Fast LCP; per-variant URLs can come later if SEO needs them. |
| 25 | Delivery date = business days (Mon to Sat) from the pincode table, +1 day after 6pm IST. | Simple, honest estimate; tested. |
| 26 | Rating filter is hidden until verified reviews exist. "Add to cart" is visible but disabled until phase 3. | No fake ratings; no dead-end clicks. |
| 27 | `pnpm db:types:local` regenerates DB types from migrations using local Postgres + Docker. | Works before/without linking a Supabase project. |
