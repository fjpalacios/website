import { expect, test } from "./fixtures";

const pages = [
  {
    lang: "es",
    route: "/es/acerca-de/",
    title: "Sobre mí",
    home: "Inicio",
    breadcrumbLabel: "migas de pan",
    sections: ["Quién soy", "Internet"],
  },
  {
    lang: "en",
    route: "/en/about/",
    title: "About me",
    home: "Home",
    breadcrumbLabel: "breadcrumb",
    sections: ["Who I am", "Internet"],
  },
] as const;

for (const pageCase of pages) {
  test(`${pageCase.lang} About keeps its content readable in print`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(pageCase.route);
    await page.emulateMedia({ media: "print" });

    const title = page.locator(".about-page > h1");
    await expect(title).toHaveText(`# ${pageCase.title}`);
    await expect(title).toBeVisible();
    for (const section of pageCase.sections) {
      await expect(page.getByRole("heading", { level: 2, name: section, exact: true })).toBeVisible();
    }
    const paragraphs = page.locator(".about-page__section .buffer-text p");
    expect(await paragraphs.count()).toBeGreaterThan(0);
    await expect(paragraphs.first()).toBeVisible();
    const printText = await paragraphs.first().evaluate((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        text: element.textContent?.trim(),
        fontSize: Number.parseFloat(style.fontSize),
        lineHeight: Number.parseFloat(style.lineHeight),
        color: style.color,
        width: rect.width,
        height: rect.height,
      };
    });
    expect(printText.text).toBeTruthy();
    expect(printText.fontSize).toBeGreaterThanOrEqual(12);
    expect(printText.lineHeight).toBeGreaterThanOrEqual(16);
    expect(printText.color).not.toBe("rgba(0, 0, 0, 0)");
    expect(printText.width).toBeGreaterThan(0);
    expect(printText.height).toBeGreaterThan(0);

    if (process.env.CAPTURE_DIR) {
      await page.screenshot({ path: `${process.env.CAPTURE_DIR}/about-print-${pageCase.lang}.png`, fullPage: true });
    }
  });

  test(`${pageCase.lang} About uses the editor search modal`, async ({ page }) => {
    await page.route("**/pagefind/**", (route) => {
      const pathname = new URL(route.request().url()).pathname;
      if (/pagefind-ui\.(css|js)$/.test(pathname)) return route.continue();
      if (/pagefind-entry\.json$/.test(pathname)) return route.continue();
      if (/\.pf_meta$/.test(pathname)) return route.continue();
      return route.abort();
    });
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(pageCase.route);
    expect(new URL(page.url()).pathname).toBe(pageCase.route);

    const modal = page.locator("#searchModal");
    await expect(modal).toHaveAttribute("aria-hidden", "true");
    await page.keyboard.press(process.platform === "darwin" ? "Meta+KeyK" : "Control+KeyK");
    await expect(modal).toHaveAttribute("aria-hidden", "false");

    const dialog = page.locator(".search-modal__content");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS("border-radius", "0px");
    await expect(dialog).toHaveCSS("background-color", "rgb(17, 21, 28)");
    const input = page.locator(".pagefind-ui__search-input");
    await expect(input).toBeVisible();
    await expect(input).toBeFocused({ timeout: 2000 });
    await page.keyboard.press("Escape");
    await expect(modal).toHaveAttribute("aria-hidden", "true");
    expect(new URL(page.url()).pathname).toBe(pageCase.route);
  });

  test(`${pageCase.lang} About matches the tutorial reading frame and heading styles`, async ({ page }) => {
    const referenceRoute = "/es/tutoriales/llamar-a-otros-servicios";
    for (const width of [1440, 1920, 320, 992]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(referenceRoute);
      await expect(page).toHaveURL(/\/es\/tutoriales\/llamar-a-otros-servicios\/?$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
      const reference = await page.locator(".editor-tutorial-reading").evaluate((node) => {
        const rect = node.getBoundingClientRect();
        const h2 = node.querySelector("h2");
        const h1 = node.querySelector("h1");
        if (!h2 || !h1) throw new Error("Expected tutorial H1 and H2 headings");
        const h2Style = getComputedStyle(h2);
        const h2Marker = getComputedStyle(h2, "::before");
        const h1Style = getComputedStyle(h1);
        const h1MarkerSpan = h1.querySelector<HTMLElement>(".heading__marker");
        const h1Marker = h1MarkerSpan ? getComputedStyle(h1MarkerSpan) : getComputedStyle(h1, "::before");
        return {
          x: rect.x,
          width: rect.width,
          h1: {
            fontFamily: h1Style.fontFamily,
            fontSize: h1Style.fontSize,
            fontWeight: h1Style.fontWeight,
            lineHeight: h1Style.lineHeight,
            markerColor: h1Marker.color,
            markerContent: h1MarkerSpan?.textContent?.trim() ?? h1Marker.content,
          },
          h2: {
            fontSize: h2Style.fontSize,
            fontWeight: h2Style.fontWeight,
            lineHeight: h2Style.lineHeight,
            color: h2Style.color,
          },
          h2MarkerColor: h2Marker.color,
          h2MarkerContent: h2Marker.content,
        };
      });
      await page.locator("#theme-toggle").click();
      const referenceLight = await page.locator(".editor-tutorial-reading").evaluate((node) => {
        const rect = node.getBoundingClientRect();
        const h2 = node.querySelector("h2");
        if (!h2) throw new Error("Expected tutorial H2 heading");
        const style = getComputedStyle(h2);
        const marker = getComputedStyle(h2, "::before");
        return { x: rect.x, width: rect.width, color: style.color, markerColor: marker.color };
      });
      await page.locator("#theme-toggle").click();
      if (process.env.CAPTURE_DIR && (width === 1920 || width === 320)) {
        if (width === 320) await page.locator("#theme-toggle").click();
        const referenceClip = await page.locator(".editor-tutorial-reading").evaluate((node) => {
          const rect = node.getBoundingClientRect();
          const breadcrumbs = node.querySelector(".breadcrumbs");
          const masthead = node.querySelector(".editor-tutorial-reading__masthead");
          if (!breadcrumbs || !masthead) throw new Error("Expected tutorial breadcrumb and masthead");
          const breadcrumbRect = breadcrumbs.getBoundingClientRect();
          const mastheadRect = masthead.getBoundingClientRect();
          return { x: rect.x, y: breadcrumbRect.y, width: rect.width, height: mastheadRect.bottom - breadcrumbRect.y };
        });
        await page.screenshot({
          path: `${process.env.CAPTURE_DIR}/reference-${pageCase.lang}-${width}-${width === 320 ? "light" : "dark"}.png`,
          clip: referenceClip,
        });
        if (width === 320) await page.locator("#theme-toggle").click();
      }
      await page.goto(pageCase.route);
      await expect(page).toHaveURL(new RegExp(`${pageCase.route.replaceAll("/", "\\/")}?$`));
      await expect(page.getByRole("heading", { level: 1, name: pageCase.title, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: pageCase.sections[0], exact: true })).toBeVisible();
      const breadcrumb = page.locator(".breadcrumbs");
      const breadcrumbCount = await breadcrumb.count();
      expect.soft(breadcrumbCount).toBe(1);
      if (breadcrumbCount === 1) {
        await expect(breadcrumb).toHaveAttribute("data-pagefind-ignore", "");
        await expect(breadcrumb).toHaveAttribute("aria-label", pageCase.breadcrumbLabel);
        const homeLink = breadcrumb.getByRole("link", { name: pageCase.home, exact: true });
        await expect(homeLink).toHaveAttribute("href", `/${pageCase.lang}`);
        await homeLink.focus();
        await expect(homeLink).toBeFocused();
        await expect(breadcrumb.locator('[aria-hidden="true"]')).toHaveText("/");
        await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(pageCase.title);
        await expect(breadcrumb.locator('a[aria-current="page"]')).toHaveCount(0);
      }
      const aboutFrame = await page.locator(".about-page").evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return { x: rect.x, width: rect.width };
      });
      expect(Math.abs(aboutFrame.x - reference.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(aboutFrame.width - reference.width)).toBeLessThanOrEqual(1);
      expect(aboutFrame.x + aboutFrame.width / 2).toBeCloseTo(reference.x + reference.width / 2, 0);
      expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(width);

      const aboutH1 = await page.locator(".about-page > h1").evaluate((node) => {
        const style = getComputedStyle(node);
        const markerSpan = node.querySelector(".heading__marker");
        return {
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          markerColor: markerSpan ? getComputedStyle(markerSpan).color : "",
          markerContent: markerSpan?.textContent?.trim() ?? "",
        };
      });
      expect(aboutH1).toEqual(reference.h1);

      const aboutH2 = page.locator(".about-page h2").first();
      const aboutHeadingStyle = await aboutH2.evaluate((node) => {
        const style = getComputedStyle(node);
        const markerSpan = node.querySelector(".heading__marker");
        return {
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          color: style.color,
          markerColor: markerSpan ? getComputedStyle(markerSpan).color : "",
          markerContent: markerSpan?.textContent?.trim() ?? "",
        };
      });
      expect(aboutHeadingStyle).toMatchObject(reference.h2);
      expect(aboutHeadingStyle.color).toBe(reference.h2.color);
      expect(aboutHeadingStyle.markerColor).toBe(reference.h2MarkerColor);
      expect(aboutHeadingStyle.color).not.toBe(aboutHeadingStyle.markerColor);
      expect(aboutHeadingStyle.markerContent).toContain("##");
      if (process.env.CAPTURE_DIR && width === 1920) {
        const aboutClip = await page.locator(".about-page").evaluate((node) => {
          const rect = node.getBoundingClientRect();
          const heading = node.querySelector(":scope > h1");
          if (!heading) throw new Error("Expected About H1");
          return {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: heading.getBoundingClientRect().bottom - rect.y + 120,
          };
        });
        await page.screenshot({
          path: `${process.env.CAPTURE_DIR}/about-${pageCase.lang}-1920-dark.png`,
          clip: aboutClip,
        });
      }
      await page.locator("#theme-toggle").click();
      const lightHeadingStyle = await aboutH2.evaluate((node) => {
        const style = getComputedStyle(node);
        const markerSpan = node.querySelector(".heading__marker");
        return {
          color: style.color,
          markerColor: markerSpan ? getComputedStyle(markerSpan).color : "",
          markerContent: markerSpan?.textContent?.trim() ?? "",
        };
      });
      expect(lightHeadingStyle.color).toBe(referenceLight.color);
      expect(lightHeadingStyle.markerColor).toBe(referenceLight.markerColor);
      const lightAboutFrame = await page.locator(".about-page").evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return { x: rect.x, width: rect.width };
      });
      expect(Math.abs(lightAboutFrame.x - referenceLight.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(lightAboutFrame.width - referenceLight.width)).toBeLessThanOrEqual(1);
      expect(lightHeadingStyle.color).not.toBe(lightHeadingStyle.markerColor);
      expect(lightHeadingStyle.markerContent).toContain("##");
      if (process.env.CAPTURE_DIR && width === 320) {
        const aboutClip = await page.locator(".about-page").evaluate((node) => {
          const rect = node.getBoundingClientRect();
          const heading = node.querySelector(":scope > h1");
          if (!heading) throw new Error("Expected About H1");
          return {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: heading.getBoundingClientRect().bottom - rect.y + 120,
          };
        });
        await page.screenshot({
          path: `${process.env.CAPTURE_DIR}/about-${pageCase.lang}-320-light.png`,
          clip: aboutClip,
        });
      }
      await page.locator("#theme-toggle").click();
      expect(await aboutH2.getAttribute("aria-label")).toBeNull();
    }
  });

  test(`${pageCase.lang} About uses article heading scale and balanced sections`, async ({ page }) => {
    await page.setViewportSize({ width: 1216, height: 1000 });
    await page.route("**/pagefind/**", (route) => {
      const pathname = new URL(route.request().url()).pathname;
      if (/pagefind-ui\.(css|js)$/.test(pathname)) return route.continue();
      if (/pagefind-entry\.json$/.test(pathname)) return route.continue();
      if (/\.pf_meta$/.test(pathname)) return route.continue();
      return route.abort();
    });
    await page.goto(pageCase.route);

    const articleRoute =
      pageCase.lang === "es"
        ? "/es/publicaciones/presentacion-curso-nodejs-para-backend/"
        : "/en/posts/history-of-computing-1/";
    await page.goto(articleRoute);
    const articleHeadingStyle = await page.locator(".editor-publication-article h1").evaluate((heading) => {
      const style = getComputedStyle(heading);
      return { fontSize: style.fontSize, lineHeight: style.lineHeight };
    });
    await page.goto(pageCase.route);
    const aboutHeading = page.locator(".about-page > h1");
    const sections = page.locator(".about-page__section");
    expect(
      await aboutHeading.evaluate((heading) => {
        const style = getComputedStyle(heading);
        return { fontSize: style.fontSize, lineHeight: style.lineHeight };
      }),
    ).toEqual(articleHeadingStyle);

    const columns = await sections.evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          borderInlineStart: style.borderInlineStartWidth,
        };
      }),
    );
    expect(columns[1].y).toBeGreaterThan(columns[0].y);
    expect(columns[1].x).toBe(columns[0].x);
    const paragraphTops = await sections.evaluateAll((nodes) =>
      nodes.map((section) => {
        const paragraph = section.querySelector(".buffer-text p");
        if (!paragraph) throw new Error("Expected each About section to contain a first paragraph");
        return paragraph.getBoundingClientRect().top;
      }),
    );
    expect(paragraphTops[1]).toBeGreaterThan(paragraphTops[0]);
    expect(columns[0].width).toBeLessThanOrEqual(672 + 1);
    expect(Math.abs(columns[0].width - columns[1].width)).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(articleRoute);
    const narrowArticleStyle = await page.locator(".editor-publication-article h1").evaluate((heading) => {
      const style = getComputedStyle(heading);
      return { fontSize: style.fontSize, lineHeight: style.lineHeight };
    });
    await page.goto(pageCase.route);
    expect(
      await aboutHeading.evaluate((heading) => {
        const style = getComputedStyle(heading);
        return { fontSize: style.fontSize, lineHeight: style.lineHeight };
      }),
    ).toEqual(narrowArticleStyle);
    const stacked = await sections.evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { x: rect.x, y: rect.y, borderInlineStart: getComputedStyle(node).borderInlineStartWidth };
      }),
    );
    expect(stacked[0].y).toBeLessThan(stacked[1].y);
    expect(stacked[1].borderInlineStart).toBe("0px");
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test(`${pageCase.lang} About uses the editor buffer and preserves its page contract`, async ({ page }) => {
    await page.route("**/pagefind/**", (route) => {
      const pathname = new URL(route.request().url()).pathname;
      if (/pagefind-ui\.(css|js)$/.test(pathname)) return route.continue();
      if (/pagefind-entry\.json$/.test(pathname)) return route.continue();
      if (/\.pf_meta$/.test(pathname)) return route.continue();
      return route.abort();
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(pageCase.route);

    const shell = page.locator(".editor-shell");
    await expect(shell).toHaveAttribute("data-editor-route", "about");
    await expect(page.locator("main.editor-shell__buffer h1")).toHaveCount(1);
    await expect(page.locator(".about-page > h1")).toHaveText(`# ${pageCase.title}`);
    await expect(page.locator('.about-page [data-pagefind-meta="title"]')).toHaveCount(0);
    await expect(page.locator("main.editor-shell__buffer h2")).toHaveText(
      pageCase.sections.map((section) => `## ${section}`),
    );
    for (const section of pageCase.sections) {
      await expect(page.getByRole("heading", { level: 2, name: section, exact: true })).toBeVisible();
    }
    await expect(
      page.locator(
        `.editor-shell__rail [data-visual-filename="${pageCase.lang === "es" ? "sobre-mi.md" : "about.md"}"][aria-current="page"]`,
      ),
    ).toHaveCount(1);
    await expect(page.locator(".editor-shell__buffer .buffer-text")).toHaveCount(2);
    await expect(page.locator("main.editor-shell__buffer main")).toHaveCount(0);
    const canonical = `https://fjp.es${pageCase.route}`;
    const title = `${pageCase.title} - Francisco Javier Palacios Pérez`;
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    const alternates = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((nodes) => nodes.map((node) => [node.getAttribute("hreflang"), node.getAttribute("href")]));
    expect(alternates).toEqual(
      pageCase.lang === "es"
        ? [
            ["es", canonical],
            ["en", "https://fjp.es/en/about/"],
          ]
        : [
            ["en", canonical],
            ["es", "https://fjp.es/es/acerca-de/"],
          ],
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "website");
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", description);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://fjp.es/images/defaults/post-default.jpg",
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[name="twitter:site"]')).toHaveAttribute("content", "@fjpalacios");
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title);
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", description);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      "content",
      "https://fjp.es/images/defaults/post-default.jpg",
    );
    const schemas = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent ?? "{}")));
    const graph = schemas.flatMap(
      (schema: { "@graph"?: Array<{ "@type"?: string | string[] }>; "@type"?: string | string[] }) =>
        schema["@graph"] ?? [schema],
    );
    const types = graph.flatMap((node: { "@type"?: string | string[] }) =>
      Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]],
    );
    expect(types.sort()).toEqual(["Person", "WebPage", "WebSite"]);
    const schemasByType = Object.fromEntries(
      graph.map((node: { "@type"?: string; [key: string]: unknown }) => [node["@type"] ?? "", node]),
    );
    expect(schemasByType.WebPage).toEqual({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
      inLanguage: pageCase.lang,
    });
    expect(schemasByType.WebSite).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Francisco Javier Palacios Pérez",
      url: "https://fjp.es",
      inLanguage: pageCase.lang,
      author: { "@type": "Person", name: "Francisco Javier Palacios Pérez" },
    });
    expect(schemasByType.Person).toEqual({
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Francisco Javier Palacios Pérez",
      jobTitle: pageCase.lang === "es" ? "Desarrollador de software" : "Software Developer",
      url: "https://fjp.es",
      sameAs: ["https://www.linkedin.com/in/fjpalacios/", "https://github.com/fjpalacios"],
      address: { "@type": "PostalAddress", addressLocality: "Valencia", addressCountry: "ES" },
    });
    await expect(page.locator('link[type="application/rss+xml"]')).toHaveCount(pageCase.lang === "es" ? 3 : 2);
    await expect(page.locator("main.editor-shell__buffer")).toHaveAttribute("data-pagefind-body");
    await expect(page.locator(".editor-shell__rail[data-pagefind-ignore]")).toHaveCount(1);
    await expect(page.locator(".about-page[data-pagefind-ignore]")).toHaveCount(0);
    await expect(page.locator(".about-page")).toContainText(
      pageCase.lang === "es" ? "Mi nombre es Francisco Javier" : "My name is Francisco Javier",
    );
    await expect(page.locator(".editor-shell__buffer .text-area")).toHaveCount(0);
    await expect(page.locator(".editor-toolbar__tabs a[aria-current=page]")).toHaveCount(1);
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(1440);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/${pageCase.lang}-1440-dark.png`,
        fullPage: true,
      });
    }
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/${pageCase.lang}-1440-light.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/${pageCase.lang}-320-light.png`,
        fullPage: true,
      });
    }
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/${pageCase.lang}-320-dark.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1920, height: 1000 });
    if (process.env.CAPTURE_DIR) {
      await page.screenshot({
        path: `${process.env.CAPTURE_DIR}/${pageCase.lang}-1920-dark.png`,
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 1440, height: 1000 });

    const switcher = page.locator(".editor-shell__language a");
    await expect(switcher).toHaveAttribute("href", pageCase.lang === "es" ? "/en/about" : "/es/acerca-de");
    await switcher.focus();
    await expect(switcher).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(pageCase.lang === "es" ? "/en/about/?$" : "/es/acerca-de/?$"));
    await expect(page.locator(".about-page > h1")).toHaveText(pageCase.lang === "es" ? "# About me" : "# Sobre mí");
  });
}
