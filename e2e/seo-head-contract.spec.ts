import { test, expect } from "./fixtures";

// Head contract for every page kind, in both languages where the kind
// exists in both: one parametrized pass replaces per-file SEO suites
// that re-asserted the same tags page by page.
const PAGES: Array<{ path: string; lang: string; itemList?: boolean }> = [
  { path: "/es/", lang: "es" },
  { path: "/en/", lang: "en" },
  { path: "/es/libros/", lang: "es", itemList: true },
  { path: "/en/books/", lang: "en" },
  { path: "/es/libros/1984-de-george-orwell/", lang: "es" },
  { path: "/es/tutoriales/", lang: "es", itemList: true },
  { path: "/en/tutorials/", lang: "en", itemList: true },
  { path: "/es/publicaciones/", lang: "es", itemList: true },
  { path: "/en/posts/", lang: "en", itemList: true },
  { path: "/es/autores/", lang: "es", itemList: true },
  { path: "/es/categorias/", lang: "es", itemList: true },
  { path: "/es/generos/", lang: "es", itemList: true },
  { path: "/es/editoriales/", lang: "es", itemList: true },
  { path: "/es/series/", lang: "es", itemList: true },
  { path: "/es/retos/", lang: "es", itemList: true },
  { path: "/es/cursos/", lang: "es", itemList: true },
  { path: "/en/courses/", lang: "en", itemList: true },
  { path: "/es/cursos/domina-git-desde-cero/", lang: "es", itemList: true },
  { path: "/en/courses/mastering-git-from-scratch/", lang: "en", itemList: true },
  { path: "/es/acerca-de/", lang: "es" },
  { path: "/en/about/", lang: "en" },
  { path: "/es/privacidad/", lang: "es" },
  { path: "/es/feeds/", lang: "es" },
];

for (const { path, lang, itemList } of PAGES) {
  test(`head contract ${path}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    expect((await page.title()).length).toBeGreaterThan(0);

    const head = await page.evaluate(() => {
      const meta = (selector: string): string | null =>
        document.querySelector<HTMLMetaElement>(selector)?.content ?? null;
      const link = (selector: string): string | null => document.querySelector<HTMLLinkElement>(selector)?.href ?? null;
      const alternates = [...document.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')].map(
        (el) => ({ hreflang: el.hreflang, href: el.href }),
      );
      const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')].map((el) =>
        JSON.parse(el.textContent ?? "{}"),
      ) as Array<Record<string, unknown>>;
      return {
        description: meta('meta[name="description"]'),
        canonical: link('link[rel="canonical"]'),
        ogTitle: meta('meta[property="og:title"]'),
        ogDescription: meta('meta[property="og:description"]'),
        ogUrl: meta('meta[property="og:url"]'),
        ogImage: meta('meta[property="og:image"]'),
        twitterCard: meta('meta[name="twitter:card"]'),
        alternates,
        jsonLd,
      };
    });

    expect(head.description?.length).toBeGreaterThan(10);
    expect(head.canonical).toBe(`https://fjp.es${path}`);
    expect(head.ogTitle).toBeTruthy();
    expect(head.ogDescription).toBe(head.description);
    expect(head.ogUrl).toBe(head.canonical);
    expect(head.ogImage).toMatch(/^https:\/\/fjp\.es\//);
    expect(head.twitterCard).toBe("summary_large_image");
    // Self alternate always; the counterpart only when it exists, and
    // every advertised alternate must itself answer 200 (checked by
    // the pair pages above for the kinds that exist in both).
    expect(head.alternates).toContainEqual({ hreflang: lang, href: head.canonical });
    for (const alternate of head.alternates) {
      expect(["es", "en"]).toContain(alternate.hreflang);
      expect(alternate.href).toMatch(/^https:\/\/fjp\.es\/(es|en)\//);
    }
    expect(head.jsonLd.length).toBeGreaterThan(0);
    for (const block of head.jsonLd) {
      expect(block["@context"]).toBe("https://schema.org");
      const typed = Array.isArray(block["@graph"]) ? (block["@graph"] as Array<Record<string, unknown>>) : [block];
      for (const entry of typed) expect(entry["@type"]).toBeTruthy();
    }
    if (itemList) {
      const blocks = head.jsonLd.flatMap((block) =>
        Array.isArray(block["@graph"]) ? (block["@graph"] as Array<Record<string, unknown>>) : [block],
      );
      const list = blocks.find((block) => block["@type"] === "ItemList");
      expect(list, `${path} ItemList`).toBeDefined();
      const items = list?.itemListElement as Array<{ item: { name?: string; description?: string } }>;
      expect(items.length).toBeGreaterThan(0);
      for (const entry of items) {
        expect(entry.item.name?.length).toBeGreaterThan(0);
        if (entry.item.description !== undefined) expect(entry.item.description.length).toBeGreaterThan(10);
      }
    }
  });
}

test("paginated indexes link prev/next and deep pages are noindex", async ({ page }) => {
  await page.goto("/es/libros/pagina/2/");
  const rels = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="prev"], link[rel="next"]')].map((el) => el.rel),
  );
  expect(rels).toContain("prev");
  expect(rels).toContain("next");
  await page.goto("/es/libros/pagina/6/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
