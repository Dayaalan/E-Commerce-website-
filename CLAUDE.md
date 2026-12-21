# CLAUDE.md

Read this, `PROGRESS.md` and `DECISIONS.md` at the start of every session. Do not read the whole codebase.

@AGENTS.md

## Product
E-commerce store for an Indian electronics, home appliance and furniture shop (portfolio-grade).
Shop details live in `src/config/shop.ts` (placeholders until the owner fills them in).

## Stack (fixed)
- Next.js 16 App Router, `cacheComponents` + `partialPrefetching` on, TypeScript strict, `src/` dir, alias `@/*`
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`), shadcn/ui-style components in `src/components/ui`, Lucide icons
- Supabase (Postgres, Auth, Storage, RLS) via `@supabase/ssr`; full-text + `pg_trgm` search
- Zustand (guest cart), Zod, React Hook Form
- 3D: three / @react-three/fiber / drei, `<model-viewer>` for AR (phase 6+)
- Motion (Framer Motion) for UI; GSAP ScrollTrigger on home page only
- Razorpay TEST mode + COD
- Vitest (logic), Playwright (checkout flow)

## Conventions
- Money is integer **paise** everywhere (DB and TS). Format only at the edge with `formatINR()` from `@/lib/money`.
- Prices are GST-inclusive. Prices, discounts and totals are computed **on the server only**.
- Every table has RLS. Admin checks use `public.is_admin()` in SQL and `requireAdmin()` on the server.
- Validate all input with Zod schemas in `src/lib/validation/`.
- Server-only modules import `server-only`. Service-role client lives in `src/lib/supabase/admin.ts` and is never imported by client code.
- Design tokens are CSS variables in `globals.css`. Use semantic Tailwind classes (`bg-surface`, `text-ink`, `bg-primary`), never raw hex.
- Blue = action. Surfaces stay white/mist. Accent `#38BDF8` sparingly.
- Build shared UI once (`src/components/ui`, `src/components/layout`) and reuse.
- No 3D or heavy motion in cart/checkout. Respect `prefers-reduced-motion`.
- Request-time reads (cookies, session) go inside `<Suspense>`; catalog reads use `'use cache'` + `cacheLife`.
- Sample data is flagged `is_demo = true`. Never invent customer reviews.
- Catalog reads only via `@/lib/catalog` (cached, `CATALOG_TAG`); it falls back to the demo catalog when Supabase env is missing.
- Browse/filter params: parse with `parseBrowseParams`, serialise with `browseQueryToParams` (`@/lib/validation/browse`).
- Auth: `getUser()` / `requireUser()` / `requireAdmin()` from `@/lib/auth` (inside `<Suspense>`). User-triggered mutations are server actions in `src/lib/actions/`. Background calls that run on page load (cart/wishlist sync `/api/me/*`, cart pricing `/api/cart/price`, product cards `/api/products/summaries`) are route handlers, never server actions: actions share the router queue and delay navigation. JSON POST handlers check `isSameOriginJson()` (`@/lib/http`).
- Cart/wishlist/compare stores are in `src/stores/` (persist with `skipHydration`, rehydrated by `<StoreSync/>`). Never trust client prices: the cart is priced by `/api/cart/price` (`computeCart()`).
- Orders: only via `place_order` / `confirm_payment` / `cancel_order` RPCs (service role, `src/lib/actions/checkout.ts`, `src/lib/orders.ts`). Cart, checkout and orders price through `computeCart()` (`src/lib/cart-pricing.ts`).
- Admin: pages under `src/app/admin` (gate in layout). Server actions in `src/lib/actions/admin.ts` start with `adminSession()` and call `updateTag(CATALOG_TAG)` after catalog writes. Order status only via `admin_set_order_status`.
- 3D: procedural models in `src/components/three/` from `@/lib/model3d` (`modelKindFor`, `modelSize`). Load three.js only via `next/dynamic` with `ssr:false`; check `supportsWebGL()`. Never in cart/checkout.
- Motion: `Tilt` (CSS) and `flyToCart` (Web Animations API) in `src/components/motion/`; Motion library only in the hero and 3D viewer; GSAP only in `src/components/home/scroll-reveal.tsx`. Always honour reduced motion.
- Store pickup goes through `place_order` (`fulfilment`, `pickup_store_id`); tracking steps via `trackingSteps(fulfilment)`; payment labels via `paymentLabel()`. Price history is written only by the `price_history` DB trigger.
- `<model-viewer>`: import `@google/model-viewer/dist/model-viewer.min.js` (bundled three) only inside `ar-dialog.tsx`.
- SEO: `sitemap.ts`, `robots.ts`, `manifest.ts`, generated `opengraph-image.tsx` (fonts in `src/assets/fonts`), JSON-LD via `<JsonLd>`; LocalBusiness data in `@/lib/seo/local-business`.
- Local full-stack testing: `pnpm exec supabase start` (Docker) applies migrations + seed; magic-link emails land in Mailpit at http://127.0.0.1:54324.
- Next.js 16 renamed middleware to `src/proxy.ts`. Check `node_modules/next/dist/docs/` before using unfamiliar APIs.

## Layout
```
src/app/            routes (App Router)
src/components/ui   primitives (button, input, badge, ...)
src/components/layout  header, footer, container
src/config/shop.ts  shop details + placeholders
src/lib/            money, env, utils, supabase clients, validation
supabase/migrations SQL schema, RLS, functions (apply in order)
supabase/seed.sql   generated by `pnpm seed:generate` from scripts/seed-data.ts
tests/              Vitest unit tests
e2e/                Playwright (storefront, SEO, axe a11y; checkout when local Supabase runs)
```

## Commands
- `pnpm dev` / `pnpm build` / `pnpm start` / `pnpm preview` (build + start: use this to judge speed; dev compiles pages on first visit)
- `pnpm typecheck` / `pnpm lint` / `pnpm test`
- `pnpm check` runs typecheck, lint, test (run `pnpm build` after)
- `pnpm build && pnpm test:e2e` runs Playwright against the build (axe must stay at zero violations)
- `pnpm seed:generate` regenerates `supabase/seed.sql`
- `pnpm db:types:local` regenerates `src/types/database.ts` from migrations (local Postgres + Docker)
- `pnpm db:verify` applies migrations + seed to a throwaway local Postgres (needs `psql`/`pg_ctl`)
- Supabase: `pnpm exec supabase link --project-ref <ref>` then `pnpm exec supabase db push` and run `seed.sql` in the SQL editor
