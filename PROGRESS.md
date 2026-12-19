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
- [ ] Home page sections
- [ ] Category listing + filters, sorting, pagination
- [ ] Search with autocomplete + typo tolerance
- [ ] Product page (gallery, variants, specs, stock, warranty, delivery by pincode, related)

## Phase 3: Auth, cart, wishlist, compare
- [ ] Email sign-in, address book
- [ ] Guest cart (Zustand) + merge on login
- [ ] Wishlist, compare, recently viewed, coupons

## Phase 4: Checkout, payments, orders, invoice
- [ ] Checkout (address, slot, Razorpay test / COD), confirmation
- [ ] Razorpay signature + idempotent webhook, atomic stock
- [ ] Order tracking, cancel, returns, GST invoice PDF, verified reviews

## Phase 5: Admin
- [ ] Products, stock, orders, coupons, banners, sales dashboard

## Phase 6: 3D and motion
- [ ] Hero scene, 360 viewer, scroll reveals, tilt, add-to-cart, transitions

## Phase 7: Differentiators
- [ ] AR, will-it-fit, running cost, room builder, WhatsApp/store visit, in-store stock, My Appliances, honest pricing

## Phase 8: Quality and launch
- [ ] Playwright checkout, perf, a11y, SEO (metadata, JSON-LD, sitemap), README, deployment
