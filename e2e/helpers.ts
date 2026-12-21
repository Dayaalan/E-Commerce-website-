import { expect, type Page } from "@playwright/test";

export const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";
export const DEMO_PRODUCT = "frostline-duo-340l-double-door";

/** True when the local Supabase stack is reachable (checkout/admin tests need it). */
export async function hasLocalSupabase(): Promise<boolean> {
  try {
    const r = await fetch(`${MAILPIT}/api/v1/messages`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch {
    return false;
  }
}

/** Signs in with a magic link delivered to Mailpit. Returns the email used. */
export async function signIn(page: Page, next = "/account", email = `e2e${Date.now()}@example.com`) {
  const since = Date.now() - 2_000;
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.waitForLoadState("networkidle"); // let the form hydrate so typing isn't lost
  const input = page.getByLabel(/email/i);
  await input.fill(email);
  await expect(input).toHaveValue(email);
  await page.getByRole("button", { name: /email me|send|sign in/i }).click();
  await expect(page.getByText(/check your email/i)).toBeVisible();
  const link = await magicLink(email, since);
  await page.goto(link);
  await page.waitForURL((u) => !u.pathname.startsWith("/auth") && !u.pathname.startsWith("/sign-in"), { timeout: 20_000 });
  return email;
}

async function magicLink(email: string, since: number): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const list = (await (await fetch(`${MAILPIT}/api/v1/messages`)).json()) as { messages?: { ID: string; Created: string; To: { Address: string }[] }[] };
    const m = list.messages?.find((x) => new Date(x.Created).getTime() > since && x.To.some((t) => t.Address === email));
    if (m) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { HTML?: string; Text?: string };
      const href = (msg.HTML ?? "").match(/href="([^"]+)"/)?.[1] ?? (msg.Text ?? "").match(/(https?:\/\/\S+)/)?.[1];
      if (href) return href.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No magic link for ${email}`);
}

/** Adds the product to the cart from its page. */
export async function addToCart(page: Page, slug = DEMO_PRODUCT) {
  await page.goto(`/p/${slug}`);
  await page.getByRole("button", { name: /add to cart/i }).first().click();
}

/** Saves a Thuraiyur address in the checkout address form. */
export async function fillAddress(page: Page, name = "E2E Tester") {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Mobile number").fill("98765 43210");
  await page.getByLabel("House / flat, street").fill("12 Big Street");
  await page.getByLabel("Pincode").fill("621010");
  await page.getByRole("button", { name: "Save address" }).click();
}
