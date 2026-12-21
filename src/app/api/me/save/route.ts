import type { NextRequest } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { saveForUser } from "@/lib/account-sync";
import { forbidden, isSameOriginJson, readJson } from "@/lib/http";

const body = z.object({ cart: z.unknown().optional(), wishlist: z.unknown().optional() });

/** POST: mirror the device's cart and/or wishlist to the signed-in account. */
export async function POST(request: NextRequest) {
  if (!isSameOriginJson(request)) return forbidden();
  const user = await getUser();
  if (!user) return Response.json({ ok: false }, { status: 401 });
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
  return Response.json(await saveForUser(user.id, parsed.data));
}
