# PROGRESS

## Phase 1: Setup, tokens, layout, schema, RLS, seed
- [x] Next.js 16 + TS strict + Tailwind v4 scaffold, pnpm
- [x] CLAUDE.md, PROGRESS.md, DECISIONS.md, .env.example
- [x] Design tokens (CSS variables), fonts, base UI primitives
- [x] Site layout: header, mobile nav, footer, skip link, policy page stubs
- [x] Supabase clients (browser, server, admin) + session refresh proxy
- [x] Schema migration, RLS policies, functions (is_admin, search, atomic stock)
- [x] 40 demo products seed (generated), stores, pincodes, coupons, banners
- [x] Vitest setup + unit tests (18), `pnpm db:verify` RLS checks; typecheck, lint, test, build green

## Phase 2: Home, category, search, filters, product page
- [x] Shop details applied (Maruthi Electronics, Thuraiyur): service-area pincodes, one showroom
- [x] Catalog data layer: `product_listing` view + `browse_products()` RPC, demo fallback when Supabase is not configured
- [x] Home page sections (hero, featured, banners, departments, showroom CTA)
- [x] Department + category listing with filters (brand, price, rating, specs, material, size, stock), sorting, pagination
- [x] Search page + header autocomplete, typo tolerant (pg_trgm in DB, trigram TS in demo)
- [x] Product page (gallery, variants, spec table, stock, warranty, delivery date by pincode, store pickup, related, JSON-LD)
- [x] 33 unit tests, DB browse checks; typecheck, lint, build green

## Phase 3: Auth, cart, wishlist, compare
- [x] Email sign-in (magic link, `/auth/confirm`), `/account` with profile + address book (RHF + Zod), protected routes
- [x] Guest cart (Zustand, localStorage) + merge into server cart on login; server-side pricing, stock clamping, coupons
- [x] Wishlist (synced when signed in), compare (up to 4, differences toggle), recently viewed
- [x] 46 unit tests, DB checks for cart/wishlist/address RLS; typecheck, lint, build green

## Phase 4: Checkout, payments, orders, invoice
- [x] Checkout (address, delivery date + slot, Razorpay test / COD with limits), confirmation
- [x] `place_order()` RPC: re-checks prices, locks coupon, atomic stock; unpaid online orders release stock after 30 min
- [x] Razorpay signature check + idempotent webhook (`payment_events`), refunds on cancel
- [x] Order history + tracking, cancel before dispatch, returns within 7 days, GST invoice PDF (CGST/SGST or IGST), verified-buyer reviews on product pages
- [x] 58 unit tests, DB order checks; full flow tested on local Supabase (`supabase start`): magic link, COD order, invoice, cancel, webhook replay, review, return

## Phase 5: Admin
- [x] `/admin` (server-side `requireAdmin`, noindex): sales dashboard (7/30/90 days, vs previous period, daily chart + table, best sellers, low stock, to-do alerts)
- [x] Orders: filters, search, status changes checked in the DB (`admin_set_order_status`), cancel + refund, return approve/pickup/refund
- [x] Products: create/edit with variants, specs, GST/HSN, new brand, photos in Supabase Storage; stock editor; coupons; banners; review hide/show
- [x] 67 unit tests, DB admin checks; full admin flow tested on local Supabase

## Phase 6: 3D and motion
- [x] Home hero: lazy 3D showroom (desktop + WebGL only, loads when idle, static with reduced motion)
- [x] Product page "3D view": simplified model built from the real W × H × D, drag/buttons to rotate, dimension lines; three.js loads only when opened
- [x] GSAP scroll reveals (home only), card tilt, fly-to-cart animation, CSS page-enter transition; all off with reduced motion
- [x] 74 unit tests; checked in a real browser (desktop, mobile, reduced motion)

## Phase 7: Differentiators
- [x] "Before you buy" on product pages: will-it-fit (with clearance and doorway check), running cost from the BEE label or wattage, price history recorded by the database
- [x] AR "View in your room" (`<model-viewer>`, WebXR / Quick Look) using the procedural model exported as GLB; room planner at `/room-planner` (drag, keyboard, overlap and wall warnings, saved on the device)
- [x] Same-day store pickup at checkout: reserves shelf stock, free, pay at the store, pickup tracking steps for customer and admin; "Pick up today from 4 pm" in the buy box
- [x] Store-visit booking on `/stores` with WhatsApp confirm; My Appliances (`/account/appliances`: warranty, invoice, service requests); admin pages for visits and service
- [x] Migration `20261220000007_differentiators.sql`; 99 unit tests, DB checks; full flow tested on local Supabase (visit, pickup order, admin steps, service request)

## Phase 8: Quality and launch
- [x] Playwright (`e2e/`, desktop + mobile, 44 tests): storefront, SEO, axe accessibility on 8 key pages, and with local Supabase the COD checkout + invoice + cancel, store pickup, visit booking
- [x] SEO: sitemap, robots, web manifest, generated share images (site + every product), LocalBusiness / WebSite / Product / Breadcrumb JSON-LD, canonical links
- [x] Accessibility: axe clean (WCAG 2.1 AA); Lighthouse accessibility, best practices and SEO 100 on home, category and product pages
- [x] Performance: no animation library on listing pages (CSS tilt, Web Animations fly-to-cart), Supabase browser client loads after the page, image preload for the first products
- [x] README with local setup, tests and a free deployment guide; GitHub Actions CI and a Supabase keep-alive workflow

## Follow-ups
- [x] 2026-12-21 speed: background cart/wishlist sync, cart pricing and product cards moved from server actions to route handlers (no longer delay navigation); account sync once per tab; parallel DB writes; `pnpm preview` script
