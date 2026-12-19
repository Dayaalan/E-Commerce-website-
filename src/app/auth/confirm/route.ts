import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation/account";

/**
 * Magic-link landing. Supports the default PKCE link (?code=) and the
 * token-hash email template (?token_hash=&type=), which also works across browsers.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabase = await createClient();

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  // Relative Location keeps the host the visitor used (and the session cookie that was just set on it).
  const target = ok ? next : `/sign-in?error=link&next=${encodeURIComponent(next)}`;
  const res = new NextResponse(null, { status: 303, headers: { location: target } });
  return res;
}
