import { expect, test } from "@playwright/test";
import { DEMO_PRODUCT, addToCart } from "./helpers";

test.describe("storefront", () => {
  test("home page shows departments and products", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Maruthi/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('a[href^="/p/"]').first()).toBeVisible();
  });

  test("category page filters and sorts", async ({ page }) => {
    await page.goto("/c/refrigerators");
    await expect(page.getByRole("heading", { level: 1, name: /Refrigerators/ })).toBeVisible();
    const products = page.getByRole("region", { name: "Products" }).locator('a[href^="/p/"]');
    await expect(products.first()).toBeVisible();
    const before = await products.count();
    expect(before).toBeGreaterThan(1);
    await page.goto("/c/refrigerators?sort=price_asc&max=20000");
    await expect(page).toHaveURL(/max=20000/);
    await expect(products.first()).toBeVisible();
    expect(await products.count()).toBeLessThan(before);
  });

  test("search tolerates typos", async ({ page }) => {
    await page.goto("/search?q=frige");
    await expect(page.locator('a[href^="/p/"]').first()).toBeVisible();
  });

  test("product page has price, buy box and before-you-buy tools", async ({ page }) => {
    await page.goto(`/p/${DEMO_PRODUCT}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Inclusive of all taxes/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before you buy" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Will it fit?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Running cost" })).toBeVisible();
  });

  test("will-it-fit says no for a small space", async ({ page }) => {
    await page.goto(`/p/${DEMO_PRODUCT}`);
    const fit = page.getByRole("heading", { name: "Will it fit?" }).locator("..");
    await fit.getByLabel("Width", { exact: true }).fill("40");
    await fit.getByLabel("Height", { exact: true }).fill("100");
    await fit.getByLabel("Depth", { exact: true }).fill("40");
    await expect(fit.getByText(/won.t fit|too (small|big)|doesn.t fit/i).first()).toBeVisible();
  });

  test("guest cart keeps items and prices on the server", async ({ page }) => {
    await addToCart(page);
    await page.goto("/cart");
    await expect(page.getByText("Order summary")).toBeVisible();
    const group = page.getByRole("group", { name: /Quantity for/ }).first();
    await group.getByRole("button", { name: "Increase quantity" }).click();
    await expect(group).toContainText("2");
    await page.reload();
    await expect(page.getByRole("group", { name: /Quantity for/ }).first()).toContainText("2");
  });

  test("room planner adds a product from the link", async ({ page }) => {
    await page.goto(`/room-planner?add=aurelia-oslo-3-seater-fabric-sofa`);
    await expect(page.getByRole("heading", { level: 1, name: "Room planner" })).toBeVisible();
    await expect(page.locator('[aria-label*="Oslo"]').first()).toBeVisible();
  });

  test("store page offers a visit booking form", async ({ page }) => {
    await page.goto("/stores");
    await expect(page.getByRole("heading", { name: "Book a visit" })).toBeVisible();
    await expect(page.getByLabel("Your name")).toBeVisible();
  });

  test("checkout needs sign-in", async ({ page }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await expect(page).toHaveURL(/sign-in/);
  });

  test("admin is not reachable when signed out", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/sign-in/);
  });
});

test.describe("seo", () => {
  test("robots, sitemap and share images", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Sitemap:");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain(`/p/${DEMO_PRODUCT}`);
    expect(sitemap).toContain("/c/refrigerators");
    const og = await request.get(`/p/${DEMO_PRODUCT}/opengraph-image`);
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toContain("image/png");
  });

  test("product page has canonical, Open Graph and Product JSON-LD", async ({ page }) => {
    await page.goto(`/p/${DEMO_PRODUCT}`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/p/${DEMO_PRODUCT}$`));
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const product = ld.map((t) => JSON.parse(t) as { "@type": string; offers?: { priceCurrency: string } }).find((d) => d["@type"] === "Product");
    expect(product?.offers?.priceCurrency).toBe("INR");
  });
});
