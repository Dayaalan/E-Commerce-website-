# Meridian Home & Electronics (e-commerce)

Production-grade storefront for an Indian electronics, home appliance and furniture shop.
Next.js 16 · TypeScript · Tailwind v4 · Supabase · Razorpay (test) · Vitest · Playwright.

> Work in progress. See [PROGRESS.md](PROGRESS.md) for the phase checklist and [DECISIONS.md](DECISIONS.md) for defaults.

## Quick start
```bash
pnpm install
cp .env.example .env.local   # fill in Supabase keys
pnpm dev
```

## Database
1. Create a free Supabase project.
2. `pnpm exec supabase link --project-ref <ref>` then `pnpm exec supabase db push`.
3. Run `supabase/seed.sql` in the SQL editor (demo catalog, all flagged `is_demo`).
4. `pnpm db:types` to regenerate `src/types/database.ts`.

`pnpm db:verify` checks migrations, seed and RLS on a throwaway local Postgres.

## Scripts
`pnpm check` (typecheck + lint + tests) · `pnpm build` · `pnpm seed:generate` · `pnpm placeholders:generate`
