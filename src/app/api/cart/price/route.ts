import type { NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { computeCart } from "@/lib/cart-pricing";
import { forbidden, isSameOriginJson, readJson } from "@/lib/http";

/**
 * POST { lines, coupon } -> server-priced cart. A route handler rather than a server action so
 * pricing the cart never delays a page navigation. Prices come only from the database.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginJson(request)) return forbidden();
  const raw = (await readJson(request)) as { lines?: unknown; coupon?: unknown } | null;
  const user = await getUser();
  const { view } = await computeCart(raw?.lines, raw?.coupon ?? undefined, user?.id ?? null, 0);
  return Response.json(view, { headers: { "Cache-Control": "no-store" } });
}
