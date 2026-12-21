# Maruthi Electronics

Online store for **Maruthi Electronics**, an electronics, home appliance and furniture shop on Thuraiyur Main Road, Thuraiyur (Tiruchirappalli district, Tamil Nadu). It is built to production standards and doubles as a portfolio project.

Next.js 16 · TypeScript (strict) · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage, RLS) · Razorpay (test mode) + cash on delivery · three.js · Vitest · Playwright. It runs entirely on free tiers.

## What it does

**Shopping**
- Catalog of 40 demo products (flagged `is_demo`) across 15 categories, with filters, sorting, typo-tolerant search (Postgres full-text + `pg_trgm`) and pincode delivery checks.
- Product pages: gallery, variants, specs, verified-buyer reviews only, GST-inclusive prices.
- Cart and wishlist for guests, merged into the account on sign-in. Compare up to 4 products. Recently viewed.
- Passwordless email sign-in, address book, order history and tracking.

**Checkout and orders**
- Home delivery with a date and time slot, or **same-day pickup** at the showroom. Pickup reserves the item from the shelf.
- Razorpay test payments (signature and webhook verified, webhook is idempotent) or cash on delivery / pay at the store.
- Atomic stock updates, cancel before dispatch with refund, returns within 7 days, and a GST invoice PDF (CGST/SGST or IGST).

**Before you buy**
- *Will it fit?*: enter your space and doorway; it allows the right clearance for air and hoses.
- *Running cost*: monthly and yearly electricity cost from the BEE label or wattage, at your own ₹/unit rate.
- *Price history*: every price and MRP change is recorded by the database, so discounts can be checked.
- *3D view* and *View in your room* (AR on Android and iPhone) using a true-to-size model.
- *Room planner*: arrange furniture and appliances at real size on a floor plan.
- *Book a store visit* with a WhatsApp confirmation, and *My Appliances* for warranty dates, invoices and service requests.

**Shop admin** (`/admin`, admins only): sales dashboard, orders and status changes, products with photos, stock, coupons, banners, review moderation, store visits and service requests.

## Security

- Row Level Security on every table. Admin rights are checked in SQL (`is_admin()`) and on the server (`requireAdmin()`).
- Prices, discounts and totals are calculated only on the server and in the `place_order` database function. The client price is never trusted.
- All input is validated with Zod. The service-role key is server-only.
- Pages that need sign-in are dynamic and kept out of search engines.

## Run it on your computer

You need Node.js 20.9+ and pnpm (`npm install -g pnpm`).

```bash
pnpm install
cp .env.example .env.local     # then fill in the keys (see below)
pnpm dev                       # http://localhost:3000 (for editing code)
```

`pnpm dev` compiles each page the first time you open it, so it feels slow (several seconds per new page). To use the site at real speed, run `pnpm preview` instead (it builds, then starts the fast production server on http://localhost:3000).

If `.env.local` has no Supabase keys, the site still runs on a built-in demo catalog. Sign-in, checkout and admin then stay switched off.

### Database (Supabase, free plan)

1. Create a project at supabase.com and copy **Project URL**, **anon key** and **service_role key** (Project Settings → API) into `.env.local`.
2. In the SQL Editor, run every file in `supabase/migrations/` **in name order**, then `supabase/seed.sql`. (With the CLI instead: `pnpm exec supabase link --project-ref <ref>` and `pnpm exec supabase db push`, then run the seed.)
3. Authentication → URL Configuration: set **Site URL** to your site address and add `<site>/auth/confirm` to **Redirect URLs**.
4. Sign in once on the site, then make yourself admin in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```

### Environment variables

| Name | Where it is used |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical links, sitemap, social images, sign-in redirects |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server Supabase clients |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only: placing orders, admin user lookups |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay **test** keys. Leave them empty to offer only cash on delivery |
| `RAZORPAY_WEBHOOK_SECRET` | Verifies `/api/razorpay/webhook` (events `payment.captured`, `order.paid`) |

Never commit `.env.local`.

## Tests

| Command | What it runs |
| --- | --- |
| `pnpm check` | Typecheck, lint and 99 Vitest unit tests (pricing, GST, delivery, fit, running cost, pickup, visits) |
| `pnpm db:verify` | Applies all migrations and the seed to a throwaway local Postgres, then runs the RLS and order checks in `supabase/tests/` |
| `pnpm build && pnpm test:e2e` | Playwright on desktop and mobile: storefront, SEO, accessibility (axe, WCAG 2.1 AA) and, when the local Supabase stack is running, full checkout, store pickup and visit booking |

First time only for Playwright: `pnpm exec playwright install chromium`.

For the full end-to-end run, start the local stack with Docker (`pnpm exec supabase start`), point `.env.local` at it (`http://127.0.0.1:54321` and the keys it prints), then build and test. Sign-in emails land in Mailpit at http://127.0.0.1:54324.

GitHub Actions (`.github/workflows/ci.yml`) runs the checks, the build and the storefront tests on every pull request.

## Deploy (free)

1. **Push to GitHub** (already done if you are reading this there).
2. **Vercel**: sign in with GitHub at vercel.com → *Add New… → Project* → import this repository. The framework is detected automatically.
3. Add the environment variables from the table above. Set `NEXT_PUBLIC_SITE_URL` to the Vercel address, for example `https://maruthi-electronics.vercel.app`.
4. Deploy. Then, in Supabase → Authentication → URL Configuration, set **Site URL** to that address and add `https://<your-site>/auth/confirm` to Redirect URLs.
5. Razorpay test webhook (optional): Dashboard → Webhooks → `https://<your-site>/api/razorpay/webhook`, same secret as `RAZORPAY_WEBHOOK_SECRET`.
6. Keep the database awake: Supabase pauses free projects after a week without activity. Add repository secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` (GitHub → Settings → Secrets and variables → Actions). `.github/workflows/keep-alive.yml` then reads one row twice a week.

> **Note:** Vercel's free Hobby plan is meant for personal, non-commercial projects. It suits this site as a portfolio piece. Before the shop takes real orders, move to a plan that allows commercial use. See DECISIONS.md #66.

## Before taking real orders

- Fill in the placeholders in `src/config/shop.ts`: phone, WhatsApp number, GSTIN, email, logo.
- Replace the demo catalog (`is_demo = true`) with real products and photos from `/admin`.
- Switch Razorpay to live keys only after KYC. Review the policy pages in `src/config/policies.ts` with the shop's accountant.

## Project layout

```
src/app/            routes (App Router), sitemap, robots, social images
src/components/     ui primitives, layout, product, checkout, admin, three (3D/AR), planner
src/lib/            money, catalog, pricing, orders, validation (Zod), server actions, Supabase clients
src/config/         shop details, categories, policies
supabase/           migrations (apply in order), seed, database tests
e2e/                Playwright tests       tests/  Vitest unit tests
```

See [PROGRESS.md](PROGRESS.md) for what was built in each phase and [DECISIONS.md](DECISIONS.md) for the defaults chosen along the way.
