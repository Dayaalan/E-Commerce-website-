import { expect, test } from "@playwright/test";
import { addToCart, fillAddress, hasLocalSupabase, signIn } from "./helpers";

// Full order flows need the local Supabase stack (Docker): `pnpm exec supabase start`.
test.beforeEach(async () => {
  test.skip(!(await hasLocalSupabase()), "Local Supabase (Mailpit) is not running");
});

test("cash on delivery: order, invoice, cancel restores the order list", async ({ page }) => {
  await addToCart(page);
  await signIn(page, "/checkout");
  await expect(page).toHaveURL(/checkout/);
  await fillAddress(page);
  await expect(page.getByText(/Delivery date and time/)).toBeVisible();
  await page.getByRole("radio", { name: /Cash on delivery/i }).check();
  const total = await page.getByRole("complementary", { name: "Order summary" }).getByText(/^₹/).last().innerText();
  await page.getByRole("button", { name: "Place order" }).click();

  await page.waitForURL(/\/account\/orders\//, { timeout: 30_000 });
  await expect(page.getByText(/Thank you! Your order is confirmed/)).toBeVisible();
  await expect(page.getByText(total).first()).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /GST invoice/ }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);

  // The cart is emptied after ordering.
  expect(await page.evaluate(() => localStorage.getItem("cart-v1"))).not.toContain('"quantity"');

  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByLabel(/Why are you cancelling/).fill("Ordered by mistake");
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText(/This order was cancelled/)).toBeVisible();
});

test("same-day store pickup: free, pay at the store, pickup steps", async ({ page }) => {
  await addToCart(page);
  await signIn(page, "/checkout");
  await page.getByRole("radio", { name: /Pick up at the store/i }).check();
  await fillAddress(page, "Pickup Tester");
  const summary = page.getByRole("complementary", { name: "Order summary" });
  await expect(summary.getByText("Store pickup")).toBeVisible();
  await page.getByRole("radio", { name: /Pay at the store/i }).check();
  await page.getByRole("button", { name: "Place order" }).click();

  await page.waitForURL(/\/account\/orders\//, { timeout: 30_000 });
  await expect(page.getByText(/ready to collect/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Collect from" })).toBeVisible();
  const steps = page.getByRole("list", { name: "Order progress" }).getByRole("listitem");
  await expect(steps).toHaveCount(4);
  await expect(steps.last()).toContainText("Picked up");

  // Cancelling puts the reserved unit back on the store shelf (keeps reruns repeatable).
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByLabel(/Why are you cancelling/).fill("Changed my mind");
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText(/This order was cancelled/)).toBeVisible();
});

test("buyers cannot open the admin", async ({ page }) => {
  await signIn(page, "/account");
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin$/);
});

test("store visit booking is saved", async ({ page }) => {
  await page.goto("/stores?product=frostline-duo-340l-double-door#book");
  await page.getByLabel("Your name").fill("Visit Tester");
  await page.getByLabel("Mobile number").fill("98765 43210");
  await page.getByRole("button", { name: /Book my visit/ }).click();
  await expect(page.getByText(/You're booked for/)).toBeVisible();
  await expect(page.getByText(/We'll call you to confirm/)).toBeVisible();
});
