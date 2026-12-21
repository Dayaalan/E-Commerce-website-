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
| 28 | Sign-in is passwordless email magic link (Supabase OTP); `/auth/confirm` accepts both PKCE `code` and `token_hash`. Redirect targets pass through `safeNext()`. | No password storage; works with default and custom email templates; no open redirects. |
| 29 | Supabase's built-in email sender is used (a few emails per hour on the free plan). | Free, no card. Add free SMTP (e.g. Brevo/Resend free tier) later if volume grows. |
| 30 | Guest cart, wishlist, compare and recently viewed live in localStorage (Zustand persist). On sign-in, cart and wishlist merge with the server copy (per variant, larger quantity wins; idempotent). Compare and recently viewed stay on the device. | Works for guests; repeated syncs never double items. |
| 31 | The client only sends variant ids and quantities. Prices, stock clamping, coupon checks and GST split are computed on the server (`priceCart`, `src/lib/pricing.ts`). | Security rule: server-only pricing. |
| 32 | Coupons are read with the service-role client on the server (RLS hides them from shoppers); demo coupons are used when Supabase is missing. Only one coupon per order. | Codes can't be listed by the public. |
| 33 | "Proceed to checkout" is shown but disabled until phase 4. | No dead-end clicks. |
| 34 | Address book: max 10 addresses, exactly one default (partial unique index); the first address becomes the default. | Simple checkout prefill. |
| 35 | Checkout needs a signed-in account (magic link); the guest cart carries over. | `orders.user_id` is required; order tracking, returns and reviews need an account. |
| 36 | Orders are created only by `place_order(jsonb)` (security definer, service role only). It re-checks each unit price against the live catalog, checks totals, locks the coupon row for usage limits, and decrements stock in the same transaction. | Server-only pricing; no overselling or coupon races. |
| 37 | Online orders hold stock as `pending_payment` for 30 minutes. Stale holds are released by `expire_pending_orders()`, run at the start of every new order (no cron needed). A payment that lands after expiry is refunded automatically. | Free tier has no scheduler; stock never stays locked. |
| 38 | Payment is confirmed by `confirm_payment()` from both the browser callback (signature checked) and the webhook (raw-body HMAC, event id stored once in `payment_events`). Both are idempotent. | Works if either path fails; webhook retries are safe. |
| 39 | Cash on delivery: available where the pincode allows it, up to ₹1,00,000 per order. COD orders are confirmed immediately. | Typical limit for high-value appliances. |
| 40 | Delivery: choose one of the next 5 business days from the pincode estimate and a 3-hour slot. Store pickup moves to phase 7 (in-store stock). | Simple, matches the shop's own delivery team. |
| 41 | Customers can cancel until the order is packed; online payments are refunded in full through the Razorpay refund API (a failed refund is logged on the order for the shop). Returns can be requested for 7 days after delivery (enforced in RLS via `orders.delivered_at`). | Matches the returns policy page. |
| 42 | Invoice numbers `ME/<FY>/<00001>` are assigned at confirmation from one sequence. Tax is extracted per line after its coupon share; delivery charges are taxed at 18% (SAC 996812). Same state as the shop (33) = CGST + SGST, otherwise IGST. Address state is now a fixed list of GST states. | Valid GST tax invoice layout; have the shop's CA confirm before going live. Credit notes for cancelled invoices come with admin (phase 5). |
| 43 | Invoice PDF is generated on request with `pdf-lib` (standard Helvetica, amounts as "Rs."; non-Latin characters are replaced). | No headless browser or font files; works on serverless. |
| 44 | Reviews show on product pages (cached, refreshed when a review is posted) and in product JSON-LD. Author shows first name only. | Verified buyers only; privacy. |
| 45 | Admin writes go through RLS (`is_admin()`) with the signed-in admin's session, not the service role. Order status changes use `admin_set_order_status()`, which allows only forward steps (confirmed, packed, shipped, out for delivery, delivered; delivered to returned). | The database enforces the rules, so a bug in the UI cannot skip steps. |
| 46 | Cash on delivery orders are marked paid when the admin marks them delivered. | Cash is collected at the door. |
| 47 | Dashboard "sales" = orders confirmed or later that are not cancelled, by IST calendar day, GST-inclusive. Compared with the previous period of the same length. | Matches how the shop counts takings. |
| 48 | Product photos go in a public Supabase Storage bucket `product-images` (2 MB max, JPEG/PNG/WebP, admin-only upload/delete). | Free tier, no extra service. |
| 49 | A return refund is the line total minus its share of the coupon; the order becomes "returned" when every item is refunded. Credit notes are not generated automatically yet. | Simple and fair; the CA can issue credit notes by hand for now. |
| 50 | The first admin is set once by SQL (`profiles.role = 'admin'`). Admins can hide reviews but never edit their text. | No self-service way to become admin; honest reviews. |
| 51 | 3D models are procedural (three.js primitives) built from each product's real width, height and depth, not downloaded GLB files. Labelled "simplified model". Products with no sensible shape (headphones, mixers, mattresses) get no 3D view. | No paid 3D assets or hosting; true to size, which is what shoppers need. Real GLB scans can replace them later. |
| 52 | three.js is never in the first page load: the product viewer loads when "3D view" is pressed, the hero scene after the page is idle and only on desktop with WebGL (not on Save-Data). | Keeps mobile and LCP fast. |
| 53 | The product card "3D" badge shows only for products flagged `has_360`; every product with dimensions still gets the 3D view on its page. | Avoids a badge on every card. |
| 54 | Motion: GSAP ScrollTrigger only on the home page (dynamic import); Motion for tilt and fly-to-cart; page transitions are plain CSS. Reduced motion turns all of it off, and auto-rotation can be paused. | Small bundles; WCAG 2.2.2 pause control. |
| 55 | AR uses the same procedural model, exported to GLB in the browser (three.js GLTFExporter) and shown in `<model-viewer>` with WebXR (Android) and Quick Look (iOS), at fixed real-world scale on the floor. `@google/model-viewer` is imported from its bundled build to avoid a second three.js version. | No 3D assets to host; true size is the point of AR here. |
| 56 | Running cost uses ₹7 per unit by default (a typical Tamil Nadu domestic rate above the free units), editable by the shopper. Fridges use their BEE label units a year; ACs assume 1,600 label hours a year; others use wattage × hours. Shown as an estimate. | Honest, no external API. |
| 57 | Price history is recorded by a database trigger on every price/MRP change (`price_history`). We never invent past prices: a product shows history only from when recording began. | "Honest pricing": the discount shown can be checked. |
| 58 | Store pickup: free, reserves shelf stock at the store (restored on cancel), ready 2 hours after the order (from 10 am) if placed before 6 pm IST, else 11 am next day, held 3 days. A billing address is still required for the GST invoice; place of supply is the shop's state (33). COD becomes "pay at the store". | Real shop practice; keeps invoices valid. |
| 59 | Will-it-fit clearance: 5 cm sides, 5 cm top, 10 cm behind for fridges and washing machines (air and hoses); 2 cm for furniture. Within 2 cm of the limit is "tight". | Typical manufacturer guidance. |
| 60 | Room planner layouts are saved only on the device (localStorage). | No account needed; nothing personal stored. |
| 61 | Store visits: anyone can book (RLS allows anon insert of a future, unhandled visit), with a hidden honeypot field; slots every 30 min within opening hours, up to 14 days ahead, at least 1 hour from now. Staff confirm by phone; the customer can also confirm on WhatsApp. | No spam service or captcha needed on the free plan. |
| 62 | Service requests can be raised for any delivered or collected item, in or out of warranty (out of warranty is a paid repair). | Keeps the customer with the shop after the sale. |
| 63 | End-to-end tests run against a production build. Storefront, SEO and accessibility tests work without Supabase (demo catalog), so CI needs no secrets; checkout tests skip themselves unless the local Supabase stack (Mailpit) is reachable. | Free CI, no keys in GitHub. |
| 64 | Accessibility gate: axe with WCAG 2.0/2.1 A and AA rules must report zero violations on home, category, product, cart, stores, room planner, sign-in and a policy page, on desktop and mobile. | Matches the brief's WCAG AA target and stops regressions. |
| 65 | Share images are generated (next/og) with the brand font bundled in `src/assets/fonts` (Plus Jakarta Sans, OFL). Product cards show name, brand, price and saving, because the product art is SVG, which social previews do not show. | Good link previews with no image hosting. |
| 66 | Deployment target is Vercel Hobby (free, no card) for the portfolio site, with Supabase free. Vercel's Hobby plan is for non-commercial use, so the shop must move to a plan that allows commercial use before taking real orders. A GitHub Actions job reads one row twice a week so the free Supabase project is not paused for inactivity. | Free tiers only, and honest about their limits. |
| 67 | Tilt and fly-to-cart use plain CSS and the Web Animations API instead of Motion, and the Supabase browser client is loaded after the page. | Lighter listing pages (less JavaScript on first load). |
