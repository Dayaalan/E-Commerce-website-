import type { NextRequest } from "next/server";
import { getSummaries } from "@/lib/catalog";
import { idListSchema } from "@/lib/validation/cart";

/**
 * GET ?ids=a,b,c -> product cards in that order (wishlist, compare, recently viewed).
 * Public catalog data, so a plain cacheable GET instead of a server action (which would sit in
 * the router's queue ahead of the next navigation).
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("ids") ?? "";
  const parsed = idListSchema.safeParse(raw ? raw.split(",") : []);
  if (!parsed.success) return Response.json({ error: "bad ids" }, { status: 400 });
  const items = parsed.data.length ? await getSummaries(parsed.data) : [];
  return Response.json(items, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=600" } });
}
