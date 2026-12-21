/** JSON POST to this site's own route handlers (same origin, so the session cookie goes along). */
export async function postJson<T>(url: string, body: unknown, init?: { keepalive?: boolean }): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: init?.keepalive,
  });
  if (!res.ok) throw new Error(`${url} failed: ${res.status}`);
  return (await res.json()) as T;
}
