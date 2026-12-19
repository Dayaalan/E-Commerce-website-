import { NextResponse, type NextRequest } from "next/server";
import { suggestProducts } from "@/lib/catalog";
import { suggestQuerySchema } from "@/lib/validation/browse";

export async function GET(request: NextRequest) {
  const parsed = suggestQuerySchema.safeParse(request.nextUrl.searchParams.get("q") ?? "");
  if (!parsed.success) return NextResponse.json({ suggestions: [] });
  const suggestions = await suggestProducts(parsed.data);
  return NextResponse.json(
    { suggestions },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } },
  );
}
