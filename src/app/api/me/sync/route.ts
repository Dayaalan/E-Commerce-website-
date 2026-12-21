import type { NextRequest } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { syncOnSignIn } from "@/lib/account-sync";
import { forbidden, isSameOriginJson, readJson } from "@/lib/http";

const body = z.object({ cart: z.unknown(), cartMode: z.enum(["merge", "server"]), wishlist: z.unknown(), wishMode: z.enum(["merge", "server"]) });

/** POST: merge or load the account's cart and wishlist when a session starts on this device. */
export async function POST(request: NextRequest) {
  if (!isSameOriginJson(request)) return forbidden();
  const user = await getUser();
  if (!user) return Response.json({ user: null });
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const result = await syncOnSignIn(user.id, parsed.data);
  return Response.json({ user: user.id, ...result }, { headers: { "Cache-Control": "no-store" } });
}
