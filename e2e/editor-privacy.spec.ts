import { expect, test } from "./fixtures";

const pages = [
  {
    lang: "es",
    route: "/es/privacidad/",
    title: "Política de privacidad",
    pageTitle: "Política de privacidad - Francisco Javier Palacios Pérez",
    description: "Política de privacidad de fjp.es: qué datos se recopilan y cómo se usan",
    alternate: "https://fjp.es/en/privacy/",
    switchHref: "/en/privacy",
    ogLocale: "es_ES",
    date: "2 mar 2026",
    headings: [
      "Almacenamiento local",
      "Analítica web",
      "Cloudflare Web Analytics",
      "Servicios de terceros",
      "Contacto",
    ],
    email: "javi@fjp.es",
    emailSubject: "Consulta%20sobre%20pol%C3%ADtica%20de%20privacidad%20-%20fjp.es",
  },
  {
    lang: "en",
    route: "/en/privacy/",
    title: "Privacy policy",
    pageTitle: "Privacy policy - Francisco Javier Palacios Pérez",
    description: "Privacy policy for fjp.es: what data is collected and how it is used",
    alternate: "https://fjp.es/es/privacidad/",
    switchHref: "/es/privacidad",
    ogLocale: "en_US",
    date: "Mar 2, 2026",
    headings: ["Local storage", "Web analytics", "Cloudflare Web Analytics", "Third-party services", "Contact"],
    email: "javi@fjp.es",
    emailSubject: "Privacy%20policy%20enquiry%20-%20fjp.es",
  },
] as const;

for (const spec of pages) {
  test(`${spec.lang} factual hosting and contact disclosures`, async ({ page }) => {
    const response = await page.goto(spec.route);
    expect(response?.status()).toBe(200);

    const paragraphs = page.locator(".prose--privacy p");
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
    await expect(page.locator(".prose--privacy a[href^='mailto:javi@fjp.es']")).toHaveCount(1);
  });
}

test("matches publication reading styles", async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route("**/pagefind/**", (route) => route.abort());

  for (const width of [320, 992, 1440]) {
    for (const theme of ["light", "dark"] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((selectedTheme) => localStorage.setItem("theme", selectedTheme), theme);
      // The reference post needs a real h3 subsection: privacy headings
      // sit on the subsection scale, not the 18px section scale.
      await page.goto("/es/publicaciones/lo-que-he-aprendido-curso-git/");
      await page.evaluate((selectedTheme) => document.documentElement.setAttribute("data-theme", selectedTheme), theme);
      const reference = await page.evaluate(() => {
        const title = document.querySelector<HTMLElement>(".editor-publication-article__masthead h1");
        const date = document.querySelector<HTMLElement>(".editor-publication-article__date-row time");
        const body = document.querySelector<HTMLElement>(".prose--article");
        const heading = body?.querySelector<HTMLElement>("h3");
        if (!title || !date || !body || !heading) throw new Error("Publication reference is incomplete");
        const computed = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          const marker = getComputedStyle(element, "::before");
          return {
            fontFamily: style.fontFamily,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            color: style.color,
            textAlign: style.textAlign,
            maxInlineSize: style.maxInlineSize,
            width: element.getBoundingClientRect().width,
            markerContent: marker.content,
            markerColor: marker.color,
          };
        };
        return { title: computed(title), date: computed(date), body: computed(body), heading: computed(heading) };
      });

      await page.goto("/es/privacidad/");
      await page.evaluate((selectedTheme) => document.documentElement.setAttribute("data-theme", selectedTheme), theme);
      const actual = await page.evaluate(() => {
        const title = document.querySelector<HTMLElement>(".editor-publication-article h1");
        const date = document.querySelector<HTMLElement>(".editor-publication-article__date-row time");
        const body = document.querySelector<HTMLElement>(".prose--privacy");
        const heading = body?.querySelector<HTMLElement>(":scope > h2");
        if (!title || !date || !body || !heading) throw new Error("Privacy reading view is incomplete");
        const computed = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          const marker = getComputedStyle(element, "::before");
          return {
            fontFamily: style.fontFamily,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            color: style.color,
            textAlign: style.textAlign,
            maxInlineSize: style.maxInlineSize,
            width: element.getBoundingClientRect().width,
            markerContent: marker.content,
            markerColor: marker.color,
          };
        };
        return { title: computed(title), date: computed(date), body: computed(body), heading: computed(heading) };
      });

      expect(actual.title).toEqual(reference.title);
      expect(actual.date).toMatchObject({
        fontFamily: reference.date.fontFamily,
        fontSize: reference.date.fontSize,
        fontWeight: reference.date.fontWeight,
        lineHeight: reference.date.lineHeight,
        color: reference.date.color,
        textAlign: reference.date.textAlign,
      });
      expect(actual.body).toEqual(reference.body);
      expect(actual.heading).toMatchObject({
        fontFamily: reference.heading.fontFamily,
        fontSize: reference.heading.fontSize,
        lineHeight: reference.heading.lineHeight,
        color: reference.heading.color,
        textAlign: reference.heading.textAlign,
        markerColor: reference.heading.markerColor,
      });
      expect(actual.title.markerContent).toBe("none");
      await expect(page.locator(".editor-publication-article h1 .heading__marker")).toHaveText("#");
      expect(actual.heading.markerContent).toBe('"## " / ""');
      await page.screenshot({ path: testInfo.outputPath(`privacy-${width}-${theme}.png`), fullPage: true });
    }
  }
  expect(pageErrors).toEqual([]);
});

test.describe("Privacy EditorShell migration", () => {
  for (const lang of ["es", "en"] as const) {
    test(`${lang} Privacy does not select Home in the toolbar or desktop/mobile Explorer`, async ({
      page,
    }, testInfo) => {
      await page.route("**/pagefind/**", (route) => route.abort());
      const privacyRoute = lang === "es" ? "/es/privacidad/" : "/en/privacy/";
      const homeHref = lang === "es" ? "/es" : "/en";
      const homeLabel = lang === "es" ? "inicio.md Inicio" : "home.md Home";
      const experienceLabel = lang === "es" ? "experiencia.md Experiencia" : "experience.md Experience";

      for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(privacyRoute);
        const toolbarHome = page.locator(".editor-toolbar__tab--home");
        expect.soft(await toolbarHome.getAttribute("aria-current")).toBeNull();
        const explorer =
          width === 320 ? page.locator("[data-editor-mobile-explorer]") : page.locator(".editor-shell__rail");
        if (width === 320) await explorer.locator("summary").click();
        const home = explorer.getByRole("link", { name: homeLabel });
        await expect(home).toHaveAttribute("href", homeHref);
        expect.soft(await home.getAttribute("aria-current")).toBeNull();
        expect.soft(await page.locator(".editor-toolbar__tab--experience").getAttribute("aria-current")).toBeNull();
        await expect(explorer.getByRole("link", { name: experienceLabel })).toHaveCount(0);
        await page.screenshot({ path: testInfo.outputPath(`privacy-home-selection-${width}.png`), fullPage: true });

        await toolbarHome.click();
        await expect(page).toHaveURL(new RegExp(`/${lang}/#home-summary-buffer$`));
        await expect(page.locator("#home-summary-buffer")).toBeVisible();
        await page.goto(privacyRoute);
        await page.locator(".editor-toolbar__tab--experience").click();
        await expect(page).toHaveURL(new RegExp(`/${lang}/#home-experience-buffer$`));
        await expect(page.locator("#home-experience-buffer")).toBeVisible();
      }
    });
  }

  for (const lang of ["es", "en"] as const) {
    test(`${lang} real index keeps Home selected with either root slash form`, async ({ page }, testInfo) => {
      await page.route("**/pagefind/**", (route) => route.abort());
      const homeLabel = lang === "es" ? "inicio.md Inicio" : "home.md Home";
      for (const route of [`/${lang}/`, `/${lang}`]) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(route);
        await expect(page.locator(".editor-toolbar__tab--home")).toHaveAttribute("aria-current", "location");
        const home = page.locator(".editor-shell__rail").getByRole("link", { name: homeLabel });
        await expect(home).toHaveAttribute("aria-current", "page");
        await expect
          .poll(() => home.evaluate((link) => getComputedStyle(link).backgroundColor))
          .not.toBe("rgba(0, 0, 0, 0)");
        await page.screenshot({
          path: testInfo.outputPath(`home-selected-${route === `/${lang}/` ? "slash" : "plain"}.png`),
          fullPage: true,
        });
      }
    });
  }

  test("a non-home content route remains selected in the desktop and mobile Explorer", async ({ page }) => {
    await page.route("**/pagefind/**", (route) => route.abort());
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/es/tutoriales/");
      const explorer =
        width === 320 ? page.locator("[data-editor-mobile-explorer]") : page.locator(".editor-shell__rail");
      if (width === 320) await explorer.locator("summary").click();
      await expect(explorer.getByRole("link", { name: "tutoriales.md Tutoriales" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      const currentHome = explorer.getByRole("link", { name: "inicio.md Inicio" });
      await expect(currentHome).not.toHaveAttribute("aria-current", /.+/);
      await expect
        .poll(() =>
          explorer
            .locator(".editor-explorer__file[aria-current='page']")
            .evaluate((link) => getComputedStyle(link).backgroundColor),
        )
        .not.toBe("rgba(0, 0, 0, 0)");
    }
  });

  test("describes verified privacy practices", async ({ page }) => {
    await page.route("**/pagefind/**", (route) => route.abort());

    for (const spec of pages) {
      await page.goto(spec.route);
      const body = page.locator(".editor-shell__buffer .prose--privacy");
      const text = (await body.innerText()).toLowerCase();
      const expected =
        spec.lang === "es"
          ? [
              "tema",
              "atajos",
              "url",
              "datos del sitio",
              "umami",
              "almacenamiento local propio del navegador",
              "180 días",
              "las categorías opcionales de analítica y vídeo siguen desactivadas hasta que las permitas",
              "preferencias de privacidad",
              "envía manualmente a umami cloud una vista de página solo mientras el permiso de analítica está activo",
              "al retirar analítica, se detienen las futuras vistas manuales de umami",
              "no revierte el tráfico ya transmitido",
              "el idioma de la página lo determina su url",
              "la ip no se almacena como campo en los registros de analítica estándar",
              "dominio",
              "idioma del navegador",
              "página de referencia",
              "resolución",
              "título",
              "identificador del sitio",
              "cloudflare pages",
              "usa cloudflare web analytics para medir las visitas y el rendimiento",
              "miniatura",
              "youtube.com",
              "al pulsar reproducir de forma deliberada",
              "francisco javier palacios pérez",
              "responder",
              "acceso",
              "rectificación",
              "supresión",
              "limitación",
              "oposición",
              "portabilidad",
              "aepd",
              "la miniatura de youtube se solicita a i.ytimg.com solo con el permiso de vídeo",
              "el iframe de youtube.com se carga únicamente al pulsar reproducir de forma deliberada",
              "el enlace explícito a youtube abre la plataforma en otra pestaña",
              "al retirar el permiso de vídeo, se eliminan el reproductor y la miniatura y se impiden futuras cargas opcionales",
            ]
          : [
              "theme",
              "shortcuts",
              "url",
              "site data",
              "umami",
              "first-party browser storage",
              "180 days",
              "optional analytics and video categories stay off until you allow them",
              "privacy choices",
              "manually sends umami cloud a page view only while analytics permission is active",
              "withdrawing analytics stops future manual umami page views",
              "does not undo traffic already sent",
              "the page language is determined by its url",
              "the ip is not stored as a field in standard analytics records",
              "hostname",
              "browser language",
              "referrer",
              "screen resolution",
              "title",
              "url",
              "website",
              "cloudflare pages",
              "uses cloudflare web analytics to measure visits and performance",
              "thumbnail",
              "only when you deliberately select play",
              "francisco javier palacios pérez",
              "reply",
              "access",
              "rectification",
              "erasure",
              "restriction",
              "objection",
              "portability",
              "aepd",
              "the youtube thumbnail is requested from i.ytimg.com only with video permission",
              "the iframe from youtube.com loads only when you deliberately select play",
              "the explicit youtube link opens the platform in a new tab",
              "withdrawing video permission removes the player and thumbnail and prevents further optional loads",
            ];
      for (const phrase of expected) expect(text).toContain(phrase);
      const aepdLink = page.locator('a[href="https://www.aepd.es/"]');
      const rightsParagraph = body.locator("p").filter({ has: aepdLink });
      await expect(rightsParagraph).toHaveCount(1);
      await expect(rightsParagraph).toContainText(spec.lang === "es" ? /ante la AEPD\.$/ : /complain to the AEPD\.$/);
      await expect(rightsParagraph.locator('a[href="https://www.aepd.es/"]')).toHaveAttribute(
        "href",
        "https://www.aepd.es/",
      );
      await expect(body).not.toContainText(
        /fully anonymous|totalmente anónim|does not use cookies|no utiliza cookies/i,
      );
    }
  });

  for (const spec of pages) {
    test(`${spec.lang} preserves legal content, metadata, Pagefind boundary and readable shell`, async ({
      page,
    }, testInfo) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      await page.route("**/pagefind/**", (route) => route.abort());
      await page.setViewportSize({ width: 320, height: 760 });
      await page.addInitScript(() => localStorage.setItem("theme", "light"));
      const response = await page.goto(spec.route);

      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", spec.lang);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await expect(page.locator(".editor-shell")).toHaveCount(1);
      await expect(page.locator(".editor-shell")).not.toHaveAttribute("data-editor-route", /.+/);
      await expect(page.locator(".editor-shell__buffer")).toHaveAttribute("data-pagefind-body", "");
      await expect(page.locator("main h1")).toHaveText(`# ${spec.title}`);
      await expect(page.locator(".editor-shell__buffer time[datetime='2026-03-02']")).toHaveText(spec.date);
      await expect(page.locator(".editor-shell__buffer .prose--privacy > h2")).toHaveText(spec.headings);
      await expect(page.locator("[data-consent-banner]")).toHaveAttribute("data-pagefind-ignore", "");
      const contactLink = page.locator(`.editor-shell__buffer a[href^="mailto:${spec.email}"]`);
      await expect(contactLink).toHaveAttribute("href", `mailto:${spec.email}?subject=${spec.emailSubject}`);
      await expect(page.locator('.editor-shell__buffer a[href="https://cloud.umami.is"]')).toHaveAttribute(
        "target",
        "_blank",
      );
      await expect(page.locator('.editor-shell__buffer a[href="https://cloud.umami.is"]')).toHaveAttribute(
        "rel",
        "noopener noreferrer",
      );
      await expect(page.locator('.editor-shell__buffer a[href="https://i.ytimg.com"]')).toHaveAttribute(
        "target",
        "_blank",
      );
      await expect(page.locator('.editor-shell__buffer a[href="https://i.ytimg.com"]')).toHaveAttribute(
        "rel",
        "noopener noreferrer",
      );
      await expect(page.locator("#search-toggle")).toBeVisible();
      await expect(page.locator(".editor-toolbar__tab--home")).toHaveCount(1);
      await expect(page.locator(".editor-shell__rail")).toHaveCount(1);
      await expect(page.locator(".language-switcher")).toBeVisible();
      await expect(page.locator("a.language-switcher")).toHaveAttribute("href", spec.switchHref);
      const explorer = page.locator("[data-editor-mobile-explorer]");
      await explorer.locator("summary").click();
      const privacyLink = explorer.getByRole("link", {
        name: spec.lang === "es" ? "privacidad.md Política de privacidad" : "privacy.md Privacy policy",
        exact: true,
      });
      const privacyHref = spec.lang === "es" ? "/es/privacidad" : "/en/privacy";
      await expect(privacyLink).toHaveAttribute("href", privacyHref);
      await expect(privacyLink).toHaveAttribute("aria-current", "page");
      await expect(page.locator(`.editor-toolbar__tabs a[href="${privacyHref}"]`)).toHaveCount(0);
      await expect(page.locator(`.editor-toolbar__actions a[href="${privacyHref}"]`)).toHaveCount(0);
      await explorer.locator("summary").click();

      const seo = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute("content"),
        ogType: document.querySelector('meta[property="og:type"]')?.getAttribute("content"),
        ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute("content"),
        ogLocale: document.querySelector('meta[property="og:locale"]')?.getAttribute("content"),
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
        ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content"),
        ogDescription: document.querySelector('meta[property="og:description"]')?.getAttribute("content"),
        twitterCard: document.querySelector('meta[name="twitter:card"]')?.getAttribute("content"),
        twitterSite: document.querySelector('meta[name="twitter:site"]')?.getAttribute("content"),
        twitterImage: document.querySelector('meta[name="twitter:image"]')?.getAttribute("content"),
        twitterTitle: document.querySelector('meta[name="twitter:title"]')?.getAttribute("content"),
        twitterDescription: document.querySelector('meta[name="twitter:description"]')?.getAttribute("content"),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
          link.getAttribute("hreflang"),
          link.getAttribute("href"),
        ]),
        robots: document.querySelector('meta[name="robots"]')?.getAttribute("content"),
        jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((node) =>
          JSON.parse(node.textContent ?? ""),
        ),
        pagefindBodyCount: document.querySelectorAll("[data-pagefind-body]").length,
        ignoredContent: document.querySelectorAll("[data-pagefind-ignore]").length,
        bodyText: document.querySelector(".editor-shell__buffer")?.textContent,
      }));
      expect(seo.title).toBe(spec.pageTitle);
      expect(seo.description).toBe(spec.description);
      expect(seo.ogType).toBe("website");
      expect(seo.ogUrl).toBe(`https://fjp.es${spec.route}`);
      expect(seo.ogLocale).toBe(spec.ogLocale);
      expect(seo.ogImage).toBe("https://fjp.es/images/defaults/post-default.jpg");
      expect(seo.ogTitle).toBe(spec.pageTitle);
      expect(seo.ogDescription).toBe(spec.description);
      expect(seo.twitterCard).toBe("summary_large_image");
      expect(seo.twitterSite).toBe("@fjpalacios");
      expect(seo.twitterImage).toBe("https://fjp.es/images/defaults/post-default.jpg");
      expect(seo.twitterTitle).toBe(spec.pageTitle);
      expect(seo.twitterDescription).toBe(spec.description);
      expect(seo.canonical).toBe(`https://fjp.es${spec.route}`);
      expect(seo.alternates).toContainEqual([spec.lang, `https://fjp.es${spec.route}`]);
      expect(seo.alternates).toContainEqual([spec.lang === "es" ? "en" : "es", spec.alternate]);
      expect(seo.robots).toBeUndefined();
      expect(seo.jsonLd).toContainEqual(
        expect.objectContaining({
          "@type": "WebPage",
          name: spec.pageTitle,
          description: spec.description,
          url: `https://fjp.es${spec.route}`,
          inLanguage: spec.lang,
        }),
      );
      expect(seo.pagefindBodyCount).toBe(1);
      expect(seo.ignoredContent).toBeGreaterThan(0);
      for (const text of [spec.title, ...spec.headings, spec.email, "cloud.umami.is", "i.ytimg.com"]) {
        expect(seo.bodyText).toContain(text);
      }

      const geometry = await page.locator(".editor-shell__buffer").evaluate((buffer) => {
        const body =
          buffer.querySelector(".privacy__content, .privacy-page") ?? buffer.querySelector("article") ?? buffer;
        const bounds = body.getBoundingClientRect();
        const bufferBounds = buffer.getBoundingClientRect();
        const style = getComputedStyle(buffer);
        return {
          left: bounds.left,
          right: bounds.right,
          width: bounds.width,
          bufferLeft: bufferBounds.left,
          bufferRight: bufferBounds.right,
          scrollWidth: buffer.scrollWidth,
          clientWidth: buffer.clientWidth,
          overflowX: style.overflowX,
        };
      });
      expect(geometry.left).toBeGreaterThanOrEqual(geometry.bufferLeft);
      expect(geometry.right).toBeLessThanOrEqual(geometry.bufferRight);
      expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);
      await page.screenshot({ path: testInfo.outputPath(`${spec.lang}-privacy-320-light.png`), fullPage: true });

      await page.setViewportSize({ width: 1440, height: 960 });
      await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.screenshot({ path: testInfo.outputPath(`${spec.lang}-privacy-1440-dark.png`), fullPage: true });
      expect(pageErrors).toEqual([]);
    });
  }
});
