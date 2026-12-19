import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Skip static assets and images.
  matcher: ["/((?!_next/static|_next/image|images/|favicon.ico|logo.svg|.*\\.(?:svg|png|jpg|jpeg|webp|avif|glb|gltf|usdz)$).*)"],
};
