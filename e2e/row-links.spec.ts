import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Linked rows answer as one surface, as the book index always has:
 * hovering or clicking anywhere in the row — date, excerpt, order,
 * count — is hovering or clicking the row's one link, and keyboard
 * focus rings the whole row. Rows with real secondary links (roles
 * nested under a company) keep those links above the stretched
 * primary instead of nesting anchors.
 */

async function hoverPoint(page: Page, locator: Locator, xRatio: number, yRatio: number) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width * xRatio, box!.y + box!.height * yRatio);
  await page.waitForTimeout(250);
}

async function clickPoint(page: Page, locator: Locator, xRatio: number, yRatio: number) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box!.x + box!.width * xRatio, box!.y + box!.height * yRatio);
}

async function rowState(row: Locator, title: Locator) {
  return row.evaluate(
    (element, titleElement) => ({
      rowBackground: getComputedStyle(element).backgroundColor,
      titleColor: getComputedStyle(titleElement as Element).color,
      links: element.querySelectorAll("a").length,
    }),
    await title.elementHandle(),
  );
}

test("home entry rows link and hover as a whole row", async ({ page }) => {
  await page.goto("/es/");
  const row = page.locator(".entry-row").first();
  const link = row.locator(".entry-row__name-link");
  await expect(row.locator("a")).toHaveCount(1);
  await expect(link).toHaveAccessibleName(/.+/);

  // The excerpt is not the title: hovering it still answers.
  await hoverPoint(page, row.locator(".entry-row__desc"), 0.5, 0.5);
  const hovered = await rowState(row, link);
  expect(hovered.rowBackground).toContain("rgba");
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");

  const href = await link.getAttribute("href");
  await clickPoint(page, row.locator(".entry-row__desc"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("entry row focus rings the whole row", async ({ page }) => {
  await page.goto("/es/");
  const row = page.locator(".entry-row").nth(1);
  const link = row.locator(".entry-row__name-link");
  await link.focus();
  const outline = await row.evaluate((element) => {
    const style = getComputedStyle(element);
    return { width: style.outlineWidth, style: style.outlineStyle, offset: style.outlineOffset };
  });
  expect(outline).toEqual({ width: "2px", style: "solid", offset: "-2px" });
});

test("category publication rows link and hover as a whole row", async ({ page }) => {
  await page.goto("/es/categorias/git/");
  const row = page.locator(".publication-row").first();
  const link = row.locator(".publication-row__title-link");
  await expect(row.locator("a")).toHaveCount(1);
  await hoverPoint(page, row.locator(".publication-row__excerpt"), 0.5, 0.5);
  const hovered = await rowState(row, link);
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  const href = await link.getAttribute("href");
  await clickPoint(page, row.locator(".publication-row__meta"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("publication index rows link and hover as a whole row", async ({ page }) => {
  await page.goto("/es/publicaciones/");
  const row = page.locator("[data-publication-row]").nth(1);
  const link = row.locator(".publication-row__title-link");
  await expect(row.locator("a")).toHaveCount(1);
  await expect(link).toHaveAccessibleName(/.+/);
  await hoverPoint(page, row.locator(".publication-row__excerpt"), 0.5, 0.5);
  const hovered = await rowState(row, link);
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  const href = await link.getAttribute("href");
  await clickPoint(page, row.locator(".publication-row__meta"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("current and hovered rows cannot be confused on home or publications", async ({ page }) => {
  for (const [path, rowSelector] of [
    ["/es/", ".entry-row"],
    ["/es/publicaciones/", "[data-publication-row]"],
    ["/es/tutoriales/", "[data-publication-row]"],
  ] as const) {
    await page.goto(path);
    const rows = page.locator(`main ${rowSelector}`);
    const current = rows.first();
    const second = rows.nth(1);
    await expect(current).toHaveClass(/--current/);
    // Resting current: accent rail and accent date, no fill.
    const resting = await current.evaluate((row) => ({
      background: getComputedStyle(row).backgroundColor,
      shadow: getComputedStyle(row).boxShadow,
      dateColor: getComputedStyle(row.querySelector("time")!).color,
    }));
    expect(resting.background, path).toBe("rgba(0, 0, 0, 0)");
    expect(resting.shadow, path).toContain("inset");
    const secondDateColor = await second.evaluate((row) => getComputedStyle(row.querySelector("time")!).color);
    expect(resting.dateColor, path).not.toBe(secondDateColor);
    // Hovering the second row tints it and only it; it gains no rail.
    await hoverPoint(page, second, 0.5, 0.5);
    const hovered = await second.evaluate((row) => ({
      background: getComputedStyle(row).backgroundColor,
      shadow: getComputedStyle(row).boxShadow,
    }));
    expect(hovered.background, path).not.toBe("rgba(0, 0, 0, 0)");
    expect(hovered.shadow, path).toBe("none");
    await expect(current).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
});

test("author review compact rows link and hover as a whole row", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "fjp-consent",
      JSON.stringify({ version: 1, analytics: false, videos: false, expiresAt: Date.now() + 86400000 }),
    ),
  );

  await page.goto("/es/autores/stephen-king/");
  const row = page.locator(".publication-row--compact").first();
  const link = row.locator(".publication-row__link");
  await expect(row.locator("a")).toHaveCount(1);
  await hoverPoint(page, row.locator(".publication-row__date"), 0.5, 0.5);
  const hovered = await rowState(row, link);
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  const href = await link.getAttribute("href");
  await clickPoint(page, row.locator(".publication-row__date"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("course catalog lessons link and hover as a whole row", async ({ page }) => {
  await page.goto("/es/cursos/");
  const row = page.locator(".course-lesson-row").first();
  const link = row.locator(".course-lesson-row__link");
  await expect(row.locator("a")).toHaveCount(1);
  await hoverPoint(page, row.locator(".course-lesson-row__date"), 0.5, 0.5);
  const hovered = await rowState(row, link);
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  const href = await link.getAttribute("href");
  await clickPoint(page, row.locator(".course-lesson-row__order"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("course timeline lessons link and hover as a whole entry", async ({ page }) => {
  await page.goto("/es/cursos/domina-git-desde-cero/");
  const entry = page.locator(".course-lesson-row").first();
  const link = entry.locator(".course-lesson-row__link");
  await expect(entry.locator("a")).toHaveCount(1);
  await hoverPoint(page, entry.locator(".course-lesson-row__excerpt"), 0.5, 0.5);
  const hovered = await rowState(entry, link);
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  const href = await link.getAttribute("href");
  await clickPoint(page, entry.locator(".course-lesson-row__date"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("taxonomy directory cells link and hover including the count", async ({ page }) => {
  await page.goto("/es/categorias/");
  const row = page.locator(".taxonomy-row").first();
  const link = row.locator("a");
  await expect(link).toHaveCount(1);
  await hoverPoint(page, row.locator(".taxonomy-row__count"), 0.5, 0.5);
  const background = await row.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).not.toBe("rgba(0, 0, 0, 0)");
  const geometry = await row.evaluate((element) => {
    const cell = element.getBoundingClientRect();
    const name = element.querySelector(".taxonomy-row__name")!.getBoundingClientRect();
    const count = element.querySelector(".taxonomy-row__count")!.getBoundingClientRect();
    return { nameInset: name.x - cell.x, countInset: count.x - cell.x, cellHeight: cell.height };
  });
  expect(geometry).toEqual({ nameInset: 12, countInset: 12, cellHeight: expect.any(Number) });
  expect(geometry.cellHeight).toBeGreaterThanOrEqual(44);
  const href = await link.getAttribute("href");
  await clickPoint(page, row.locator(".taxonomy-row__count"), 0.5, 0.5);
  await expect(page).toHaveURL(new RegExp(`${href!.replaceAll("/", "\\/")}/?$`));
});

test("CV experience and project rows link and hover as a whole row", async ({ page }) => {
  await page.route("https://www.ust.com/**", (route) => route.fulfill({ body: "UST" }));
  await page.goto("/es/cv/");
  const row = page.locator(".cv-experience .entry-row").first();
  const link = row.locator(".entry-row__name-link");
  await expect(row.locator("a")).toHaveCount(1);
  await hoverPoint(page, row.locator(".entry-row__stack").first(), 0.5, 0.5);
  const hovered = await rowState(row, link);
  expect(hovered.rowBackground).not.toBe("rgba(0, 0, 0, 0)");
  await clickPoint(page, row.locator(".entry-row__desc").first(), 0.5, 0.5);
  await expect(page).toHaveURL("https://www.ust.com/");
});

test("statistics special lists are row links, never browser-coloured", async ({ page }) => {
  const themes = [
    { name: "dark", foreground: "rgb(255, 255, 255)", rule: "rgb(100, 116, 139)", accent: "rgb(239, 187, 53)" },
    { name: "light", foreground: "rgb(26, 26, 46)", rule: "rgb(74, 85, 104)", accent: "rgb(92, 71, 13)" },
  ] as const;
  for (const theme of themes) {
    await page.goto("/es/libros/estadisticas/");
    await page.evaluate((value) => localStorage.setItem("theme", value), theme.name);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.name);

    const lists = page.locator(".editor-book-stats__book-list");
    await expect(lists).toHaveCount(4);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll(".editor-book-stats__book-list")].map((list) =>
        [...list.querySelectorAll("a")].map((anchor) => {
          const style = getComputedStyle(anchor);
          const box = anchor.getBoundingClientRect();
          return {
            x: box.x,
            width: box.width,
            height: box.height,
            color: style.color,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            decoration: style.textDecorationLine,
            decorationColor: style.textDecorationColor,
            underlineOffset: style.textUnderlineOffset,
            paddingLeft: style.paddingLeft,
          };
        }),
      ),
    );
    expect(rows.flat()).toHaveLength(20);
    for (const list of rows) {
      expect(list).toHaveLength(5);
      for (const row of list) {
        // Equivalent rows share one column edge and one text inset.
        expect(row.x).toBeCloseTo(list[0].x, 1);
        expect(row.width).toBeCloseTo(list[0].width, 1);
        expect(row.height).toBeGreaterThanOrEqual(44);
        expect(row.color).toBe(theme.foreground);
        expect(row.fontSize).toBe("14px");
        expect(row.fontWeight).toBe("700");
        expect(row.decoration).toBe("underline");
        expect(row.decorationColor).toBe(theme.rule);
        expect(row.underlineOffset).toBe("3px");
        expect(row.paddingLeft).toBe("12px");
      }
    }

    const first = lists.first().locator("a").first();
    await first.scrollIntoViewIfNeeded();
    await expect
      .poll(
        async () => {
          const before = await first.boundingBox();
          await page.waitForTimeout(120);
          const after = await first.boundingBox();
          return before && after && Math.abs(before.y - after.y) < 0.5 && Math.abs(before.height - after.height) < 0.5
            ? "stable"
            : "moving";
        },
        { timeout: 5000 },
      )
      .toBe("stable");
    await hoverPoint(page, first, 0.5, 0.5);
    const hovered = await first.evaluate((anchor) => {
      const style = getComputedStyle(anchor);
      return { background: style.backgroundColor, color: style.color, decorationColor: style.textDecorationColor };
    });
    expect(hovered.background).not.toBe("rgba(0, 0, 0, 0)");
    expect(hovered.color).toBe(theme.accent);
    expect(hovered.decorationColor).toBe(theme.accent);

    const second = lists.first().locator("a").nth(1);
    await second.focus();
    const focus = await second.evaluate((anchor) => {
      const style = getComputedStyle(anchor);
      return { outlineWidth: style.outlineWidth, outlineStyle: style.outlineStyle, outlineOffset: style.outlineOffset };
    });
    expect(focus).toEqual({ outlineWidth: "2px", outlineStyle: "solid", outlineOffset: "-2px" });
  }
});

test("author biography and CV contact links join their families", async ({ page }) => {
  const themes = [
    { name: "dark", accent: "rgb(239, 187, 53)", accentHover: "rgb(255, 211, 92)" },
    { name: "light", accent: "rgb(92, 71, 13)", accentHover: "rgb(61, 47, 8)" },
  ] as const;
  for (const theme of themes) {
    await page.goto("/es/autores/george-orwell/");
    await page.evaluate((value) => localStorage.setItem("theme", value), theme.name);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme.name);

    const biographyLink = page.locator(".author-info__text a").first();
    await expect(biographyLink).toHaveText("1984");
    const resting = await biographyLink.evaluate((anchor) => {
      const style = getComputedStyle(anchor);
      return {
        color: style.color,
        decoration: style.textDecorationLine,
        decorationColor: style.textDecorationColor,
        underlineOffset: style.textUnderlineOffset,
        background: style.backgroundColor,
      };
    });
    expect(resting).toEqual({
      color: theme.accent,
      decoration: "underline",
      decorationColor: theme.accent,
      underlineOffset: "3px",
      background: "rgba(0, 0, 0, 0)",
    });
    await biographyLink.scrollIntoViewIfNeeded();
    await hoverPoint(page, biographyLink, 0.5, 0.5);
    const hovered = await biographyLink.evaluate((anchor) => {
      const style = getComputedStyle(anchor);
      return { color: style.color, thickness: style.textDecorationThickness, background: style.backgroundColor };
    });
    expect(hovered).toEqual({ color: theme.accentHover, thickness: "2px", background: "rgba(0, 0, 0, 0)" });

    await page.goto("/es/cv/");
    const contacts = page.locator(".cv__contact-item a");
    const contactColours = await contacts.evaluateAll((anchors) =>
      anchors
        .filter((anchor) => (anchor as HTMLElement).offsetParent !== null)
        .map((anchor) => getComputedStyle(anchor).color),
    );
    expect(contactColours.length).toBeGreaterThan(0);
    expect(contactColours).not.toContain("rgb(158, 158, 255)");
    expect(contactColours).not.toContain("rgb(0, 0, 238)");
    const contact = contacts.first();
    await contact.scrollIntoViewIfNeeded();
    await hoverPoint(page, contact, 0.5, 0.5);
    const contactHover = await contact.evaluate((anchor) => {
      const style = getComputedStyle(anchor);
      return { background: style.backgroundColor, color: style.color };
    });
    expect(contactHover.background).not.toBe("rgba(0, 0, 0, 0)");
    expect(contactHover.color).toBe(theme.accent);
  }
});
