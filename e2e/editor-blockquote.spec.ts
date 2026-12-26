import { expect, test } from "@playwright/test";

const captures = process.env.CAPTURE_DIR;

const routes = [
  "/es/publicaciones/presentacion-curso-ia-para-programadores/",
  "/en/posts/presentation-ai-for-developers-course/",
  "/es/libros/1984-de-george-orwell/",
  "/es/libros/harry-potter-y-el-prisionero-de-azkaban-j-k-rowling/",
  "/es/tutoriales/el-cambio-de-paradigma-ia-para-programadores/",
] as const;

test("Todo esto te daré renders both book citations as styled blockquotes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/es/libros/todo-esto-te-dare-de-dolores-redondo/");
  const body = page.locator(".prose--book").last();
  const quoteText = "Todo esto te daré si postrándote ante mí me adoras. —Mateo 4:9";
  const quotes = body.locator("blockquote");

  await expect(body).toBeVisible();
  await expect(quotes).toHaveCount(2);
  await expect(quotes.nth(0)).toContainText(quoteText);
  await expect(quotes.nth(1)).toContainText(quoteText);
  await expect(quotes.nth(0).locator("xpath=following-sibling::*[1]")).toContainText("Aunque la intriga está presente");

  for (const theme of ["dark", "light"] as const) {
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    }
    for (const quote of [quotes.nth(0), quotes.nth(1)]) {
      await expect(quote).toBeVisible();
      expect(await quote.evaluate((element) => getComputedStyle(element, "::before").content)).toBe('"“"');
      expect(await quote.evaluate((element) => getComputedStyle(element).padding)).toBe("3.25px 40px");
    }
  }

  await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
});

for (const route of routes) {
  test(`${route} keeps semantic editor blockquotes readable and responsive`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(route);
    const shell = page.locator(".editor-shell");
    const label = route.includes("/libros/") ? "book" : route.includes("/tutoriales/") ? "tutorial" : "publication";
    const body = route.includes("/libros/")
      ? page.locator(".prose--book").last()
      : route.includes("/tutoriales/")
        ? page.locator(".prose--tutorial")
        : page.locator(".prose--article");
    await expect(shell).toBeVisible();
    await expect(body).toBeVisible();
    if (route.includes("/1984-de-george-orwell/")) {
      await page.setViewportSize({ width: 320, height: 844 });
      expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
      expect(errors).toEqual([]);
      return;
    }
    if (route.includes("/tutoriales/")) {
      await body.evaluate((element) => {
        element.insertAdjacentHTML(
          "beforeend",
          "<blockquote><p>Quote styling fixture.</p><cite>Source attribution</cite></blockquote>",
        );
      });
    }
    const quote = body.locator("blockquote").first();
    const attribution = route.includes("/tutoriales/") ? body.locator("blockquote cite").last() : null;
    await expect(quote).toBeVisible();
    await expect(quote.locator("p").first()).not.toBeEmpty();

    for (const theme of ["dark", "light"] as const) {
      if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
        await page.locator("#theme-toggle").click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      }
      const presentation = await quote.evaluate((element) => {
        const style = getComputedStyle(element);
        const openingQuote = getComputedStyle(element, "::before");
        const paragraph = getComputedStyle(element.querySelector("p")!);
        const cite = element.querySelector("cite");
        return {
          margin: style.margin,
          padding: style.padding,
          lineHeight: style.lineHeight,
          display: style.display,
          quote: openingQuote.content,
          quotePosition: openingQuote.position,
          paragraphPadding: paragraph.padding,
          citeAlignment: cite && getComputedStyle(cite).textAlign,
        };
      });
      expect(presentation).toMatchObject({
        margin: "3.25px 0px 20px",
        padding: "3.25px 40px",
        lineHeight: "18.85px",
        display: "flow-root",
        quote: '"“"',
        quotePosition: "absolute",
        paragraphPadding: "10px 0px 0px 20px",
      });
      if (presentation.citeAlignment) expect(presentation.citeAlignment).toBe("right");
      if (attribution) {
        await expect(attribution).toBeVisible();
        expect(await attribution.evaluate((element) => getComputedStyle(element).textAlign)).toBe("right");
      }
      if (captures) {
        await quote.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${captures}/${label}-${theme}-1440.png` });
      }
    }

    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures) {
      await quote.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${captures}/${label}-320.png` });
    }
    expect(errors).toEqual([]);
  });
}
