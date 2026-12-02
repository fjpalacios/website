import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;
test.use({
  baseURL: process.env.T56_BASE_URL ?? "http://localhost:4321",
  launchOptions: { executablePath: "/usr/sbin/chromium" },
});

for (const [route, label, courseHref, alternateCourseHref] of [
  [
    "es/cursos",
    "Cursos",
    "/es/cursos/nodejs-para-desarrolladores-backend",
    "/en/courses/nodejs-for-backend-developers",
  ],
  [
    "en/courses",
    "Courses",
    "/en/courses/nodejs-for-backend-developers",
    "/es/cursos/nodejs-para-desarrolladores-backend",
  ],
]) {
  test(`${label} catalog groups recent lessons and links to the real course timeline`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") pageErrors.push(message.text());
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/${route}/`);

    const catalog = page.locator("[data-editor-courses-catalog]");
    await expect(catalog).toBeVisible();
    await expect(page.locator('.shell[data-editor-route="courses"]')).toBeVisible();
    await expect(page.locator("[data-editor-statusline]")).toContainText(
      route.startsWith("es/") ? "cursos.md" : "courses.md",
    );
    await expect(page.locator("main.shell__buffer[data-pagefind-body]")).toBeVisible();
    await expect(page.locator(".shell__rail[data-pagefind-ignore]")).toBeVisible();
    await expect(page.locator("[data-editor-statusline][data-pagefind-ignore]")).toBeVisible();
    const alternateIndexHref = route.startsWith("es/") ? "/en/courses" : "/es/cursos";
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", alternateIndexHref);
    await expect(page.locator('.cv__tabs a[aria-current="page"]')).toHaveCount(0);
    const selectedCourseFiles = page.locator('[data-editor-explorer] a[aria-current="page"]');
    await expect(selectedCourseFiles).toHaveCount(2);
    expect(await selectedCourseFiles.evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual([
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
    ]);
    await expect(selectedCourseFiles).toHaveText([label, label]);
    await expect(page.locator(".shell__rail [aria-current='page']")).toHaveCount(1);
    await expect(page.locator("details[data-editor-mobile-explorer] [aria-current='page']")).toHaveCount(1);
    await expect(catalog.locator("h1")).toHaveText(label);
    const group = catalog.locator(`[data-course-group]`).filter({ has: page.locator(`a[href="${courseHref}"]`) });
    await expect(group.locator("[data-course-tutorial]")).toHaveCount(3);
    const twoLessonGroup = catalog.locator("[data-course-group]").filter({ hasText: "SQL" });
    await expect(twoLessonGroup.locator(".editor-courses__count")).toHaveText(
      route.startsWith("es/") ? "2 lecciones publicadas" : "2 published lessons",
    );
    const tutorialPrefix = route.startsWith("es/") ? "/es/tutoriales/" : "/en/tutorials/";
    await expect(group.locator(`a[href^="${tutorialPrefix}"]`)).toHaveCount(3);
    await expect(page.locator(`[data-editor-courses-catalog] a[href="${courseHref}"]`)).toHaveAttribute(
      "href",
      courseHref,
    );
    const canonicalCourseIndex = route.startsWith("es/") ? "https://fjp.es/es/cursos/" : "https://fjp.es/en/courses/";
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonicalCourseIndex);
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      "https://fjp.es/es/cursos/",
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      "https://fjp.es/en/courses/",
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "website");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      `${label} - Francisco Javier Palacios Pérez`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      route.startsWith("es/") ? "Todos los cursos" : "All courses",
    );
    await expect(catalog.locator(".editor-courses__groups [data-course-tutorial]")).not.toHaveCount(0);
    await expect(catalog.locator(".editor-courses__breadcrumbs[data-pagefind-ignore]")).toBeVisible();
    expect(
      await group.evaluate(
        (element) => element.closest("[data-pagefind-ignore]")?.classList.contains("editor-courses__groups") ?? false,
      ),
    ).toBe(true);
    expect(
      await group
        .locator("[data-course-tutorial]")
        .first()
        .evaluate(
          (element) => element.closest("[data-pagefind-ignore]")?.classList.contains("editor-courses__groups") ?? false,
        ),
    ).toBe(true);
    expect(
      await catalog
        .locator("h1")
        .evaluate(
          (element) =>
            element.closest("main[data-pagefind-body]") !== null && element.closest("[data-pagefind-ignore]") === null,
        ),
    ).toBe(true);
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-catalog-dark-1440.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-catalog-light-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    const mobileCatalogExplorer = page.locator("details[data-editor-mobile-explorer]");
    if (!(await mobileCatalogExplorer.evaluate((element) => element.open)))
      await mobileCatalogExplorer.locator("summary").click();
    const mobileCatalogSelection = mobileCatalogExplorer.locator('a[aria-current="page"]');
    await expect(mobileCatalogSelection).toHaveAttribute(
      "href",
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
    );
    expect(await mobileCatalogSelection.evaluate((link) => getComputedStyle(link).backgroundColor)).not.toBe(
      "rgba(0, 0, 0, 0)",
    );
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-catalog-light-320.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-catalog-dark-320.png`, fullPage: true });

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(courseHref);
    const timeline = page.locator("[data-editor-course-timeline]");
    await expect(timeline).toBeVisible();
    await expect(page.locator('.shell[data-editor-route="courses"]')).toBeVisible();
    await expect(page.locator("[data-editor-statusline]")).toContainText(
      route.startsWith("es/") ? "nodejs-para-desarrolladores-backend.md" : "nodejs-for-backend-developers.md",
    );
    await expect(page.locator('.cv__tabs a[aria-current="page"]')).toHaveCount(0);
    const selectedCourseDetailFiles = page.locator('[data-editor-explorer] a[aria-current="page"]');
    await expect(selectedCourseDetailFiles).toHaveCount(2);
    expect(
      await selectedCourseDetailFiles.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
    ).toEqual([
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
    ]);
    await expect(selectedCourseDetailFiles).toHaveText([label, label]);
    await expect(page.locator(".shell__rail [aria-current='page']")).toHaveCount(1);
    await expect(page.locator("details[data-editor-mobile-explorer] [aria-current='page']")).toHaveCount(1);
    await expect(page.locator(".language-switcher")).toHaveAttribute("href", alternateCourseHref);
    const detailCanonical = `https://fjp.es${courseHref}/`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", detailCanonical);
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      route.startsWith("es/") ? detailCanonical : "https://fjp.es/es/cursos/nodejs-para-desarrolladores-backend/",
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      route.startsWith("es/") ? "https://fjp.es/en/courses/nodejs-for-backend-developers/" : detailCanonical,
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "website");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      `${route.startsWith("es/") ? "Curso: Node.js para desarrolladores backend" : "Course: Node.js for Backend Developers"} - Francisco Javier Palacios Pérez`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      route.startsWith("es/") ? "12 tutoriales en este curso" : "12 tutorials in this course",
    );
    await expect(timeline.locator("ol.editor-course-timeline__list[data-pagefind-ignore]")).toBeVisible();
    const breadcrumb = timeline.locator("nav.editor-courses__breadcrumbs[data-pagefind-ignore]");
    await expect(breadcrumb).toBeVisible();
    await expect(breadcrumb.locator(`a[href="/${route.split("/")[0]}/"]`)).toHaveCount(1);
    await expect(breadcrumb.locator(`a[href="/${route}"]`)).toHaveCount(1);
    await expect(timeline.locator(".editor-course-timeline__eyebrow")).toHaveCount(0);
    await expect(timeline.locator(".editor-course-timeline__description")).toHaveCount(0);
    await expect(timeline.locator("a[data-course-return]")).toHaveCount(0);
    await expect(timeline.locator("ol > li[data-course-lesson]")).not.toHaveCount(0);
    const lessonOrders = await timeline.locator("[data-lesson-order]").allTextContents();
    expect(lessonOrders.map(Number)).toEqual([...lessonOrders].map(Number).sort((a, b) => a - b));
    const structuredData = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
      scripts.map(
        (script) =>
          JSON.parse(script.textContent ?? "{}") as {
            "@type"?: string;
            "@graph"?: {
              "@type"?: string;
              hasPart?: { name: string }[];
              itemListElement?: { item: { name: string } }[];
              description?: string;
            }[];
            hasPart?: { name: string }[];
            description?: string;
            itemListElement?: { item: { name: string } }[];
          },
      ),
    );
    const visibleLessons = await timeline.locator("[data-course-lesson] h2").allTextContents();
    const headingSequence = await timeline
      .locator("h1, h2, h3")
      .evaluateAll((headings) => headings.map((heading) => heading.tagName));
    expect(headingSequence).toEqual(["H1", ...Array.from({ length: 12 }, () => "H2")]);
    await expect(timeline.locator("h3")).toHaveCount(0);
    const schemas = structuredData.flatMap((schema) => schema["@graph"] ?? [schema]);
    const courseSchema = schemas.find((schema) => schema["@type"] === "Course");
    const itemListSchema = schemas.find((schema) => schema["@type"] === "ItemList");
    expect(courseSchema?.hasPart?.map(({ name }) => name)).toEqual(visibleLessons);
    expect(typeof courseSchema?.description).toBe("string");
    expect(courseSchema?.description).not.toBe("");
    expect(itemListSchema?.itemListElement?.map(({ item }) => item.name)).toEqual(visibleLessons);
    await expect(timeline.locator("ol > li[data-course-lesson] p")).toHaveCount(12);
    for (const lesson of await timeline.locator("li[data-course-lesson]").all()) {
      await expect(lesson.locator("a[href^='/']")).toHaveCount(1);
      await expect(lesson.locator("time[datetime]")).toHaveCount(1);
    }
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      const firstLesson = timeline.locator("li[data-course-lesson]").first();
      const orderBox = await firstLesson.locator("[data-lesson-order]").boundingBox();
      const titleBox = await firstLesson.locator("h2").boundingBox();
      expect(orderBox).not.toBeNull();
      expect(titleBox).not.toBeNull();
      expect(Math.abs(orderBox!.y - titleBox!.y)).toBeLessThanOrEqual(2);
      const laterTitleBox = await timeline.locator("li[data-course-lesson] h2").nth(1).boundingBox();
      expect(laterTitleBox?.x).toBe(titleBox?.x);
      if (width === 320) {
        const mobileDetailExplorer = page.locator("details[data-editor-mobile-explorer]");
        if (!(await mobileDetailExplorer.evaluate((element) => element.open)))
          await mobileDetailExplorer.locator("summary").click();
        const mobileDetailSelection = mobileDetailExplorer.locator('a[aria-current="page"]');
        await expect(mobileDetailSelection).toHaveAttribute(
          "href",
          route.startsWith("es/") ? "/es/cursos" : "/en/courses",
        );
        expect(await mobileDetailSelection.evaluate((link) => getComputedStyle(link).backgroundColor)).not.toBe(
          "rgba(0, 0, 0, 0)",
        );
        const textStarts = await firstLesson.evaluate((lesson) => {
          const title = lesson.querySelector("h2 a");
          const date = lesson.querySelector("time");
          const excerpt = lesson.querySelector("p");
          if (!title || !date || !excerpt || !title.firstChild) return null;
          const range = document.createRange();
          range.setStart(title.firstChild, 0);
          range.setEnd(title.firstChild, 1);
          return {
            title: range.getBoundingClientRect().x,
            date: date.getBoundingClientRect().x,
            excerpt: excerpt.getBoundingClientRect().x,
          };
        });
        expect(textStarts).not.toBeNull();
        expect(textStarts!.title).toBe(textStarts!.date);
        expect(textStarts!.title).toBe(textStarts!.excerpt);
      }
      const titleLink = firstLesson.locator("h2 a");
      await expect(titleLink).toHaveAttribute("href", /\/(tutorials|tutoriales)\//);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await expect(page.locator(".paginator")).toHaveCount(0);
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-timeline-dark-1440.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-timeline-light-1440.png`, fullPage: true });
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus-visible")).toBeVisible();
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.locator("html").evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-timeline-light-320.png`, fullPage: true });
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (captures)
      await page.screenshot({ path: `${captures}/${route.replace("/", "-")}-timeline-dark-320.png`, fullPage: true });

    const pageTwoHref = `${courseHref}/${route.startsWith("es/") ? "pagina" : "page"}/2/`;
    await page.goto(pageTwoHref);
    await expect(page.locator('.shell[data-editor-route="courses"]')).toBeVisible();
    await expect(page.locator('.cv__tabs a[aria-current="page"]')).toHaveCount(0);
    const selectedHistoricalCourseFiles = page.locator('[data-editor-explorer] a[aria-current="page"]');
    await expect(selectedHistoricalCourseFiles).toHaveCount(2);
    expect(
      await selectedHistoricalCourseFiles.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
    ).toEqual([
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
      route.startsWith("es/") ? "/es/cursos" : "/en/courses",
    ]);
    await expect(page.locator("[data-editor-course-timeline] [data-course-lesson]")).toHaveCount(2);
    await expect(page.locator(".editor-course-timeline__header [data-course-count]")).toContainText(
      route.startsWith("es/") ? "12 lecciones publicadas" : "12 published lessons",
    );
    await expect(page.locator(".paginator__button--prev")).toHaveAttribute("href", `${courseHref}/`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://fjp.es${pageTwoHref}`);
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      route.startsWith("es/")
        ? `https://fjp.es${pageTwoHref}`
        : `https://fjp.es/es/cursos/nodejs-para-desarrolladores-backend/`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      route.startsWith("es/")
        ? "https://fjp.es/en/courses/nodejs-for-backend-developers/"
        : `https://fjp.es${pageTwoHref}`,
    );
    const pageTwoSchemas = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
      scripts.flatMap((script) => {
        const schema = JSON.parse(script.textContent ?? "{}") as {
          "@type"?: string;
          "@graph"?: {
            "@type"?: string;
            hasPart?: { name: string }[];
            itemListElement?: { item: { name: string } }[];
          }[];
        };
        return schema["@graph"] ?? [schema];
      }),
    );
    const pageTwoCourse = pageTwoSchemas.find((schema) => schema["@type"] === "Course");
    const pageTwoList = pageTwoSchemas.find((schema) => schema["@type"] === "ItemList");
    const pageTwoTitles = await page.locator("[data-editor-course-timeline] [data-course-lesson] h2").allTextContents();
    expect(
      await page
        .locator("[data-editor-course-timeline] h1, [data-editor-course-timeline] h2, [data-editor-course-timeline] h3")
        .evaluateAll((headings) => headings.map((heading) => heading.tagName)),
    ).toEqual(["H1", "H2", "H2"]);
    await expect(page.locator("[data-editor-course-timeline] h3")).toHaveCount(0);
    expect(pageTwoCourse?.hasPart).toHaveLength(12);
    expect(pageTwoList?.itemListElement?.map(({ item }) => item.name)).toEqual(pageTwoTitles);
    await expect(page.locator(".paginator")).toBeVisible();
    expect(
      await page.locator(".paginator").evaluate((element) => element.closest("[data-pagefind-ignore]") !== null),
    ).toBe(true);
    await expect(page.locator(".paginator__button--prev")).toHaveAttribute("href", `${courseHref}/`);
    expect(pageTwoTitles).toEqual(
      route.startsWith("es/")
        ? ["Errores, validación y estructura: el servicio que aguanta", "Proyecto final: una API de verdad, ensamblada"]
        : ["Errors, validation and structure: the service that holds", "Final project: a real API, assembled"],
    );
    expect(pageErrors).toEqual([]);
  });
}

for (const [lang, detailHref] of [
  ["es", "/es/cursos/nodejs-para-desarrolladores-backend/"],
  ["en", "/en/courses/nodejs-for-backend-developers/"],
]) {
  test(`${lang} course detail preserves its Pagefind boundary and heading order`, async ({ page }) => {
    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") browserErrors.push(message.text());
    });
    await page.goto(detailHref);
    const main = page.locator("main.shell__buffer[data-pagefind-body]");
    const timeline = main.locator("[data-editor-course-timeline]");
    const breadcrumb = timeline.locator("nav.editor-courses__breadcrumbs[data-pagefind-ignore]");
    const heading = timeline.locator("header h1");
    const count = timeline.locator("header [data-course-count]");
    const pagefindTitle = timeline.locator('[data-pagefind-meta="title"]');
    const lessonList = timeline.locator("ol.editor-course-timeline__list[data-pagefind-ignore]");
    await expect(breadcrumb).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(count).toBeVisible();
    await expect(pagefindTitle).toHaveText(
      lang === "es" ? "Curso: Node.js para desarrolladores backend" : "Course: Node.js for Backend Developers",
    );
    await expect(timeline.locator(".editor-course-timeline__eyebrow")).toHaveCount(0);
    await expect(timeline.locator(".editor-course-timeline__description")).toHaveCount(0);
    await expect(timeline.locator("a[data-course-return]")).toHaveCount(0);
    await expect(lessonList.locator("[data-course-lesson]")).toHaveCount(12);
    await expect(lessonList.locator("h2")).toHaveCount(12);
    await expect(lessonList.locator("h3")).toHaveCount(0);
    expect(
      await timeline.locator("h1, h2, h3").evaluateAll((headings) => headings.map((heading) => heading.tagName)),
    ).toEqual(["H1", ...Array.from({ length: 12 }, () => "H2")]);
    await expect(page.locator("main h1")).toHaveCount(1);
    for (const positiveContent of [heading, count]) {
      expect(
        await positiveContent.evaluate(
          (element) =>
            element.closest("main[data-pagefind-body]") !== null && element.closest("[data-pagefind-ignore]") === null,
        ),
      ).toBe(true);
    }
    expect(await lessonList.evaluate((element) => element.closest("[data-pagefind-ignore]") === element)).toBe(true);
    expect(await breadcrumb.evaluate((element) => element.closest("[data-pagefind-ignore]") === element)).toBe(true);
    expect(
      await timeline.evaluate((element) => {
        const crumb = element.querySelector("nav.editor-courses__breadcrumbs");
        const header = element.querySelector("header");
        const list = element.querySelector("ol.editor-course-timeline__list");
        if (!crumb || !header || !list) return false;
        return (
          (crumb.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
          (header.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        );
      }),
    ).toBe(true);
    expect(browserErrors).toEqual([]);
  });
}

for (const [lang, pageTwoHref, expectedTitles] of [
  [
    "es",
    "/es/cursos/nodejs-para-desarrolladores-backend/pagina/2/",
    ["Errores, validación y estructura: el servicio que aguanta", "Proyecto final: una API de verdad, ensamblada"],
  ],
  [
    "en",
    "/en/courses/nodejs-for-backend-developers/page/2/",
    ["Errors, validation and structure: the service that holds", "Final project: a real API, assembled"],
  ],
] as const) {
  test(`${lang} historical course page 2 preserves its source slice`, async ({ page }) => {
    await page.goto(pageTwoHref);
    const timeline = page.locator("[data-editor-course-timeline]");
    const lessons = timeline.locator("ol.editor-course-timeline__list[data-pagefind-ignore] [data-course-lesson]");
    await expect(lessons).toHaveCount(2);
    expect(await lessons.locator("h2").allTextContents()).toEqual(expectedTitles);
    await expect(lessons.locator("h2")).toHaveCount(2);
    await expect(lessons.locator("h3")).toHaveCount(0);
    expect(
      await timeline.locator("h1, h2, h3").evaluateAll((headings) => headings.map((heading) => heading.tagName)),
    ).toEqual(["H1", "H2", "H2"]);
    const schemas = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
      scripts.flatMap((script) => {
        const schema = JSON.parse(script.textContent ?? "{}") as {
          "@type"?: string;
          "@graph"?: {
            "@type"?: string;
            hasPart?: { name: string }[];
            itemListElement?: { item: { name: string } }[];
          }[];
        };
        return schema["@graph"] ?? [schema];
      }),
    );
    const courseSchema = schemas.find((schema) => schema["@type"] === "Course");
    const itemListSchema = schemas.find((schema) => schema["@type"] === "ItemList");
    expect(courseSchema?.hasPart).toHaveLength(12);
    expect(itemListSchema?.itemListElement?.map(({ item }) => item.name)).toEqual(expectedTitles);
    await expect(timeline.locator("header [data-course-count]")).toContainText(
      lang === "es" ? "12 lecciones publicadas" : "12 published lessons",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://fjp.es${pageTwoHref}`);
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      "href",
      lang === "es" ? `https://fjp.es${pageTwoHref}` : "https://fjp.es/es/cursos/nodejs-para-desarrolladores-backend/",
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      lang === "es" ? "https://fjp.es/en/courses/nodejs-for-backend-developers/" : `https://fjp.es${pageTwoHref}`,
    );
    await expect(page.locator(".paginator")).toBeVisible();
    await expect(page.locator(".paginator__button--prev")).toHaveAttribute(
      "href",
      lang === "es" ? "/es/cursos/nodejs-para-desarrolladores-backend/" : "/en/courses/nodejs-for-backend-developers/",
    );
    expect(
      await page.locator(".paginator").evaluate((element) => element.closest("[data-pagefind-ignore]") !== null),
    ).toBe(true);
  });
}

test("Python course timelines align marker and lesson number to the first title line", async ({ page }) => {
  for (const [lang, route] of [
    ["es", "/es/cursos/aprende-a-programar-desde-cero-python/"],
    ["en", "/en/courses/learn-to-code-from-scratch-python/"],
  ] as const) {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") pageErrors.push(message.text());
    });

    for (const width of [320, 1216]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      for (const theme of ["dark", "light"] as const) {
        if ((await page.locator("html").getAttribute("data-theme")) !== theme)
          await page.locator("#theme-toggle").click();
        const measurements = await page.locator("ol.editor-course-timeline__list").evaluate((list) => {
          const listBox = list.getBoundingClientRect();
          const lineCenter = listBox.x + Number.parseFloat(getComputedStyle(list).borderInlineStartWidth) / 2;
          return [...list.querySelectorAll("li[data-course-lesson]")].slice(0, 3).map((lesson) => {
            const title = lesson.querySelector("h2 a");
            const number = lesson.querySelector("[data-lesson-order]");
            const marker = lesson.querySelector(".editor-course-timeline__marker");
            if (!title || !number || !marker) return null;

            const rects = (element: Element): DOMRect[] => {
              const range = document.createRange();
              range.selectNodeContents(element);
              return [...range.getClientRects()];
            };
            const firstLine = rects(title)[0];
            const numberText = rects(number)[0];
            const markerBox = marker.getBoundingClientRect();
            const headingBox = title.getBoundingClientRect();
            if (!firstLine || !numberText) return null;

            return {
              order: number.textContent?.trim(),
              title: title.textContent?.trim(),
              firstLineCenter: firstLine.y + firstLine.height / 2,
              numberCenter: numberText.y + numberText.height / 2,
              markerCenter: markerBox.y + markerBox.height / 2,
              markerCenterX: markerBox.x + markerBox.width / 2,
              lineCenter,
              firstLineCount: rects(title).length,
              headingHeight: headingBox.height,
            };
          });
        });
        expect(measurements).toHaveLength(3);
        expect(measurements.map((measurement) => measurement?.order)).toEqual(["1", "2", "2.5"]);
        for (const measurement of measurements) {
          expect(measurement).not.toBeNull();
          expect(Math.abs(measurement!.firstLineCenter - measurement!.numberCenter)).toBeLessThanOrEqual(0.5);
          expect(Math.abs(measurement!.firstLineCenter - measurement!.markerCenter)).toBeLessThanOrEqual(0.5);
          expect(Math.abs(measurement!.markerCenterX - measurement!.lineCenter)).toBeLessThanOrEqual(0.5);
        }
        if (width === 320) expect(measurements[2]!.firstLineCount).toBeGreaterThan(1);
        if (captures)
          await page.screenshot({ path: `${captures}/python-timeline-${lang}-${width}-${theme}.png`, fullPage: false });
      }
    }
    expect(pageErrors).toEqual([]);
  }
});
