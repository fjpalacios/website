import { expect, test } from "./fixtures";

const pages = [
  {
    lang: "es",
    route: "/es/privacidad/",
    title: "Política de privacidad",
    date: "2 mar 2026",
    switch: "/en/privacy",
    canonical: "https://fjp.es/es/privacidad/",
    alternate: "https://fjp.es/en/privacy/",
    og: "es_ES",
    headings: [
      "Almacenamiento local",
      "Analítica web",
      "Cloudflare Web Analytics",
      "Servicios de terceros",
      "Contacto",
    ],
  },
  {
    lang: "en",
    route: "/en/privacy/",
    title: "Privacy policy",
    date: "Mar 2, 2026",
    switch: "/es/privacidad",
    canonical: "https://fjp.es/en/privacy/",
    alternate: "https://fjp.es/es/privacidad/",
    og: "en_US",
    headings: ["Local storage", "Web analytics", "Cloudflare Web Analytics", "Third-party services", "Contact"],
  },
] as const;

for (const spec of pages) {
  test(`${spec.lang} Privacy preserves legal content, SEO and shell boundaries`, async ({ page }) => {
    await page.route("**/pagefind/**", (route) => route.abort());
    const response = await page.goto(spec.route);
    expect(response?.status()).toBe(200);
    await expect(page.locator(".shell")).toHaveCount(1);
    await expect(page.locator("main h1")).toHaveText(spec.title);
    await expect(page.locator(".shell__buffer time[datetime='2026-03-02']")).toHaveText(spec.date);
    await expect(page.locator(".shell__buffer .editor-privacy__body > h2")).toHaveText(spec.headings);
    await expect(page.locator(".shell__buffer")).toHaveAttribute("data-pagefind-body", "");
    await expect(page.locator("a.language-switcher")).toHaveAttribute("href", spec.switch);
    await expect(page.locator(".shell__buffer a[href^='mailto:javi@fjp.es']")).toHaveCount(1);
    const seo = await page.evaluate(() => ({
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
        link.getAttribute("hreflang"),
        link.getAttribute("href"),
      ]),
      ogLocale: document.querySelector('meta[property="og:locale"]')?.getAttribute("content"),
      jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((node) =>
        JSON.parse(node.textContent ?? ""),
      ),
    }));
    expect(seo.canonical).toBe(spec.canonical);
    expect(seo.alternates).toContainEqual([spec.lang, spec.canonical]);
    expect(seo.alternates).toContainEqual([spec.lang === "es" ? "en" : "es", spec.alternate]);
    expect(seo.ogLocale).toBe(spec.og);
    expect(seo.jsonLd).toEqual(
      expect.arrayContaining([expect.objectContaining({ "@type": "WebPage", url: spec.canonical })]),
    );
    expect(await page.locator(".shell__buffer").getAttribute("data-pagefind-body")).toBe("");
  });

  test(`${spec.lang} factual hosting and contact disclosures`, async ({ page }) => {
    const response = await page.goto(spec.route);
    expect(response?.status()).toBe(200);

    const paragraphs = page.locator(".editor-privacy__body p");
    await expect(paragraphs.filter({ hasText: "Cloudflare Pages" })).toHaveText(
      spec.lang === "es"
        ? "La web está alojada en Cloudflare Pages y usa Cloudflare Web Analytics para medir las visitas y el rendimiento."
        : "The site is hosted on Cloudflare Pages and uses Cloudflare Web Analytics to measure visits and performance.",
    );
    await expect(paragraphs.filter({ has: page.getByRole("link", { name: "javi@fjp.es" }) })).toHaveText(
      spec.lang === "es"
        ? "El responsable del sitio es Francisco Javier Palacios Pérez. Para consultas, incluidas las relativas a tus datos, puedes escribir a javi@fjp.es. El mensaje se utilizará para responderte. Cuando proceda, puedes ejercer tus derechos de acceso, rectificación, supresión, limitación del tratamiento, oposición y portabilidad, y presentar una reclamación ante la AEPD."
        : "The site controller is Francisco Javier Palacios Pérez. For enquiries, including those about your data, you can write to javi@fjp.es. Your message will be used to reply. Where applicable, you may exercise your rights of access, rectification, erasure, restriction of processing, objection and portability, and complain to the AEPD.",
    );
    const aepd = page.getByRole("link", { name: "AEPD" });
    await expect(aepd).toHaveAttribute("href", "https://www.aepd.es/");
    await expect(aepd).toHaveAttribute("target", "_blank");
    await expect(aepd).toHaveAttribute("rel", "noopener noreferrer");
    await expect(page.locator(".editor-privacy__body a[href^='mailto:javi@fjp.es']")).toHaveCount(1);
  });

  test(`${spec.lang} Privacy matches publication reading measure across viewports and themes`, async ({ page }) => {
    await page.route("**/pagefind/**", (route) => route.abort());
    for (const width of [320, 992, 1440]) {
      for (const theme of ["light", "dark"] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/es/publicaciones/historia-de-la-informatica-1/");
        await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
        const reference = await page.locator(".editor-publication-article__body").evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          return { max: getComputedStyle(element).maxInlineSize, width: bounds.width };
        });
        await page.goto(spec.route);
        await page.evaluate((value) => document.documentElement.setAttribute("data-theme", value), theme);
        const body = page.locator(".editor-privacy__body");
        await expect(body).toBeVisible();
        const actual = await body.evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          return {
            max: getComputedStyle(element).maxInlineSize,
            width: bounds.width,
            overflow: element.scrollWidth > element.clientWidth,
          };
        });
        expect(actual.max).toBe(reference.max);
        expect(actual.width).toBe(reference.width);
        expect(actual.overflow).toBe(false);
      }
    }
  });
}
