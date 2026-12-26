import { test, expect } from "./fixtures";

// Deterministic budgets only: bytes and counts of what the page loads.
// Timed metrics (LCP/CLS/TTFB) belong to Lighthouse, not to a gate that
// flakes with the runner; load/soak loops proved nothing about a
// static site and are gone.
const PAGES = ["/es/", "/es/libros/", "/es/libros/1984-de-george-orwell/"];

for (const path of PAGES) {
  test(`resource budget ${path}`, async ({ page }) => {
    const sizes: Array<{ url: string; bytes: number; type: string }> = [];
    page.on("response", async (response) => {
      const type = response.request().resourceType();
      if (!["script", "stylesheet", "image", "font", "document"].includes(type)) return;
      const body = await response.body().catch(() => null);
      if (body) sizes.push({ url: response.url(), bytes: body.length, type });
    });
    await page.goto(path, { waitUntil: "networkidle" });

    const total = (type: string): number =>
      sizes.filter((entry) => entry.type === type).reduce((sum, entry) => sum + entry.bytes, 0);
    expect(total("script"), "JS bytes").toBeLessThan(150_000);
    expect(total("stylesheet"), "CSS bytes").toBeLessThan(120_000);
    expect(sizes.filter((entry) => entry.type === "script").length).toBeLessThanOrEqual(9);
    for (const image of sizes.filter((entry) => entry.type === "image")) {
      expect(image.bytes, image.url).toBeLessThan(500_000);
    }
    // Pagefind must not load until search opens.
    expect(sizes.some((entry) => entry.url.includes("pagefind"))).toBe(false);
    // No image preload: it matched no srcset candidate and doubled the
    // cover download.
    await expect(page.locator('link[rel="preload"][as="image"]')).toHaveCount(0);
    const images = await page.evaluate(() =>
      [...document.querySelectorAll("img")].map((img) => ({
        width: img.getAttribute("width"),
        height: img.getAttribute("height"),
        loading: img.getAttribute("loading"),
      })),
    );
    for (const image of images) {
      expect(image.width).toBeTruthy();
      expect(image.height).toBeTruthy();
    }
  });
}
