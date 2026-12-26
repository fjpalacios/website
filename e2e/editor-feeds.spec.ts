import { expect, test } from "./fixtures";

const captures = process.env.CAPTURE_DIR;

const pages = [
  {
    lang: "es",
    path: "/es/feeds/",
    title: "Feeds RSS",
    heading: "# Feeds RSS",
    filename: "rss.md",
    links: [
      ["/es/rss.xml", "application/rss+xml", "Suscribirse - Feed General"],
      ["/es/libros/rss.xml", "application/rss+xml", "Suscribirse - Feed de Libros"],
      ["/es/tutoriales/rss.xml", "application/rss+xml", "Suscribirse - Feed de Tutoriales"],
    ],
  },
  {
    lang: "en",
    path: "/en/feeds/",
    title: "RSS Feeds",
    heading: "# RSS Feeds",
    filename: "rss.md",
    links: [
      ["/en/rss.xml", "application/rss+xml", "Subscribe - General Feed"],
      ["/en/books/rss.xml", "application/rss+xml", "Subscribe - Books Feed"],
      ["/en/tutorials/rss.xml", "application/rss+xml", "Subscribe - Tutorials Feed"],
    ],
  },
] as const;

for (const pageSpec of pages) {
  test(`${pageSpec.lang} Feeds keeps its content in the editor shell`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.setViewportSize({ width: 1440, height: 1000 });
    const response = await page.goto(pageSpec.path);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(new RegExp(pageSpec.title));
    await expect(page.locator(`.editor-shell[data-editor-route="feeds"]`)).toBeVisible();
    await expect(page.locator("main.editor-shell__buffer[data-pagefind-body] > article > h1")).toHaveText(
      pageSpec.heading,
    );
    await expect(page.locator("main.editor-shell__buffer h1")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const [desktopFrame, bufferFrame] = await Promise.all([
      page.locator(".feeds-page").boundingBox(),
      page.locator(".editor-shell__buffer").boundingBox(),
    ]);
    expect(desktopFrame?.width).toBeLessThanOrEqual(1000);
    expect(
      Math.abs(
        (desktopFrame?.x ?? 0) +
          (desktopFrame?.width ?? 0) / 2 -
          ((bufferFrame?.x ?? 0) + (bufferFrame?.width ?? 0) / 2),
      ),
    ).toBeLessThanOrEqual(1);
    if (captures) await page.screenshot({ path: `${captures}/${pageSpec.lang}-1440-dark.png`, fullPage: true });
    await expect(page.locator("main.editor-shell__buffer h2")).toHaveCount(4);
    const feedItems = page.locator(".feeds-page__item");
    await expect(feedItems).toHaveCount(3);
    await expect(feedItems.first()).toHaveCSS("border-block-start-width", "1px");
    const intro = page.locator(".feeds-page > .text-area");
    const introBounds = await intro.boundingBox();
    const firstRuleBounds = await feedItems.first().boundingBox();
    const firstHeadingBounds = await feedItems.first().locator(".feeds-page__item-title").boundingBox();
    const lastButtonBounds = await feedItems.last().locator(".feeds-page__item-link").boundingBox();
    const informationRuleBounds = await page.locator(".feeds-page__information").boundingBox();
    expect(introBounds).not.toBeNull();
    expect(firstRuleBounds).not.toBeNull();
    expect(firstHeadingBounds).not.toBeNull();
    expect(lastButtonBounds).not.toBeNull();
    expect(informationRuleBounds).not.toBeNull();
    const introToFeedGap = (firstRuleBounds?.y ?? 0) - ((introBounds?.y ?? 0) + (introBounds?.height ?? 0));
    const firstRuleToHeadingGap =
      (firstHeadingBounds?.y ?? 0) - ((firstRuleBounds?.y ?? 0) + (firstRuleBounds?.height ? 1 : 0));
    const lastItemBounds = await feedItems.last().boundingBox();
    const lastButtonToInformationGap =
      (informationRuleBounds?.y ?? 0) - ((lastItemBounds?.y ?? 0) + (lastItemBounds?.height ?? 0));
    console.info(
      `${pageSpec.lang} spacing: intro ${introToFeedGap}px, rule-to-heading ${firstRuleToHeadingGap}px, explanation ${lastButtonToInformationGap}px`,
    );
    expect(Math.abs(introToFeedGap - 40)).toBeLessThanOrEqual(1);
    expect(Math.abs(firstRuleToHeadingGap - 12)).toBeLessThanOrEqual(2);
    expect(Math.abs(lastButtonToInformationGap - 40)).toBeLessThanOrEqual(2);
    await expect(feedItems.first()).toHaveCSS("padding-block-start", "12px");
    for (const [index, feedItem] of (await feedItems.all()).entries()) {
      await expect.soft(feedItem.locator(".feeds-page__item-header svg")).toHaveCount(0);
      if (index > 0) await expect.soft(feedItem).toHaveCSS("padding-block-start", "12px");
      await expect.soft(feedItem).toHaveCSS("border-block-start-width", "1px");
      await expect.soft(feedItem.locator(".feeds-page__item-link svg.feeds-page__item-icon")).toHaveCount(1);
    }
    await expect.soft(feedItems.last()).toHaveCSS("border-block-end-width", "0px");
    await expect.soft(page.locator(".feeds-page__information")).toHaveCSS("border-block-start-width", "1px");
    const alignment = await page.evaluate(() => {
      const intro = document.querySelector(".feeds-page > .text-area")!.getBoundingClientRect();
      const items = [...document.querySelectorAll(".feeds-page__item")];
      return {
        introX: intro.x,
        introRight: intro.right,
        titleXs: items.map((item) => item.querySelector(".feeds-page__item-title")!.getBoundingClientRect().x),
        buttonRights: items.map((item) => item.querySelector(".feeds-page__item-link")!.getBoundingClientRect().right),
        urls: items.map((item) => item.querySelector(".feeds-page__item-url")?.textContent?.trim() ?? null),
        urlSelect: items.map((item) => {
          const url = item.querySelector(".feeds-page__item-url");
          return url ? getComputedStyle(url).userSelect : null;
        }),
      };
    });
    for (const titleX of alignment.titleXs) expect(Math.abs(titleX - alignment.introX)).toBeLessThanOrEqual(1);
    for (const right of alignment.buttonRights) expect(Math.abs(right - alignment.introRight)).toBeLessThanOrEqual(1);
    expect(alignment.urls).toEqual(pageSpec.links.map(([href]) => `https://fjp.es${href}`));
    expect(alignment.urlSelect).toEqual(["all", "all", "all"]);
    await expect(page.locator(".editor-statusline__status-file:visible")).toHaveText(pageSpec.filename);
    const switcher = page.locator(".editor-shell__language a");
    const translatedPath = pageSpec.lang === "es" ? "/en/feeds" : "/es/feeds";
    await expect(switcher).toHaveAttribute("href", translatedPath);
    const feedLinks = page.locator("main.editor-shell__buffer .feeds-page__item-link");
    await expect(feedLinks).toHaveCount(pageSpec.links.length);
    for (const [index, [href, type, label]] of pageSpec.links.entries()) {
      const link = feedLinks.nth(index);
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toHaveAttribute("type", type);
      await expect(link).toHaveAttribute("aria-label", label);
      const bounds = await link.boundingBox();
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      expect(bounds?.height).toBeGreaterThanOrEqual(44);

      await page.mouse.move(0, 0);
      await expect(link).toHaveCSS("text-decoration-line", "none");
      await expect(link).toHaveCSS("border-top-width", "1px");
      await expect(link).toHaveCSS("display", "flex");
      const normalBackground = await link.evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(normalBackground).toBe("rgb(17, 21, 28)");

      await link.hover();
      await expect(link).toHaveCSS("text-decoration-line", "none");
      const tintBackground = await link.evaluate((element) => {
        const tint = getComputedStyle(element).getPropertyValue("--editor-tint").trim();
        const probe = document.createElement("span");
        probe.style.backgroundColor = tint;
        document.body.append(probe);
        const resolvedTint = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return resolvedTint;
      });
      await expect
        .poll(() => link.evaluate((element) => getComputedStyle(element).backgroundColor))
        .toBe(tintBackground);

      await page.mouse.move(0, 0);
      await expect(link).not.toHaveCSS("background-color", tintBackground);
      await link.focus();
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS("outline-style", "solid");
      await expect(link).toHaveCSS("outline-width", "2px");
      await expect(link).toHaveCSS("border-top-width", "1px");
    }
    await expect(page.locator('.editor-shell__rail a[href$="/feeds"][aria-current="page"]')).toBeVisible();
    await expect(page.locator('.editor-mobile-explorer a[href$="/feeds"][aria-current="page"]')).toHaveCount(1);
    await expect(page.locator("[data-editor-toolbar]")).toHaveAttribute("data-pagefind-ignore", "");
    await expect(page.locator(".editor-shell__rail")).toHaveAttribute("data-pagefind-ignore", "");
    await expect(page.locator(".editor-shell__buffer")).toHaveAttribute("data-pagefind-body", "");
    await expect(page.locator(".editor-shell__buffer .feeds-page__item-link")).toHaveCount(3);
    await expect(page.locator(".editor-shell__buffer")).toContainText(
      pageSpec.lang === "es" ? "¿Qué es RSS?" : "What is RSS?",
    );
    await expect(page.locator(".feeds-page__information p")).toHaveText(
      pageSpec.lang === "es"
        ? "RSS te permite seguir las novedades de un sitio desde un lector de feeds. Para suscribirte, copia la dirección del feed que te interese y añádela a tu lector."
        : "RSS lets you follow a site's updates in a feed reader. To subscribe, copy the address of the feed you want and add it to your reader.",
    );
    await page.setViewportSize({ width: 320, height: 844 });
    const mobileIntro = await intro.boundingBox();
    const mobileFirstRule = await feedItems.first().boundingBox();
    const mobileFirstHeading = await feedItems.first().locator(".feeds-page__item-title").boundingBox();
    const mobileLastButton = await feedItems.last().locator(".feeds-page__item-link").boundingBox();
    const mobileInformationRule = await page.locator(".feeds-page__information").boundingBox();
    const mobileIntroToFeedGap = (mobileFirstRule?.y ?? 0) - ((mobileIntro?.y ?? 0) + (mobileIntro?.height ?? 0));
    const mobileRuleToHeadingGap =
      (mobileFirstHeading?.y ?? 0) - ((mobileFirstRule?.y ?? 0) + (mobileFirstRule?.height ? 1 : 0));
    const mobileLastItem = await feedItems.last().boundingBox();
    const mobileLastButtonToInformationGap =
      (mobileInformationRule?.y ?? 0) - ((mobileLastItem?.y ?? 0) + (mobileLastItem?.height ?? 0));
    console.info(
      `${pageSpec.lang} mobile spacing: intro ${mobileIntroToFeedGap}px, rule-to-heading ${mobileRuleToHeadingGap}px, explanation ${mobileLastButtonToInformationGap}px`,
    );
    expect(Math.abs(mobileIntroToFeedGap - 40)).toBeLessThanOrEqual(1);
    expect(Math.abs(mobileRuleToHeadingGap - 12)).toBeLessThanOrEqual(2);
    expect(Math.abs(mobileLastButtonToInformationGap - 40)).toBeLessThanOrEqual(2);
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await page.locator("html").evaluate((root) => root.scrollWidth)).toBeLessThanOrEqual(320);
    if (captures) await page.screenshot({ path: `${pageSpec.lang}-320-light.png`, fullPage: true });
    await switcher.focus();
    await expect(switcher).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${translatedPath}/?$`));
  });
}
