import "server-only";
import type { NextRequest } from "next/server";

/**
 * CSRF guard for JSON route handlers that use the session cookie: the request must come from
 * this site (Origin matches Host) and be JSON (cross-site forms cannot send that without CORS).
 */
export function isSameOriginJson(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  return originHost === host && (request.headers.get("content-type") ?? "").startsWith("application/json");
}

export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export const forbidden = () => Response.json({ error: "forbidden" }, { status: 403 });
