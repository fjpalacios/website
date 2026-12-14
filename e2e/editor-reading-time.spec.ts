import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { expect, test } from "./fixtures";

import { estimateReadingTime } from "../src/utils/readingTime";

const captures = process.env.CAPTURE_DIR;
const cases = [
  {
    route: "/es/publicaciones/historia-de-la-informatica-1/",
    entryFile: "src/content/posts/historia-de-la-informatica-1.mdx",
    kind: "article",
    lang: "es",
  },
  {
    route: "/en/posts/history-of-computing-1/",
    entryFile: "src/content/posts/history-of-computing-1.mdx",
    kind: "article",
    lang: "en",
  },
  {
    route: "/es/tutoriales/el-event-loop-el-modelo-mental/",
    entryFile: "src/content/tutorials/el-event-loop-el-modelo-mental.mdx",
    kind: "tutorial",
    lang: "es",
  },
  {
    route: "/en/tutorials/the-event-loop-the-mental-model/",
    entryFile: "src/content/tutorials/the-event-loop-the-mental-model.mdx",
    kind: "tutorial",
    lang: "en",
  },
  {
    route: "/es/libros/el-amante-japones-de-isabel-allende/",
    entryFile: "src/content/books/el-amante-japones-de-isabel-allende.mdx",
    kind: "book",
    lang: "es",
  },
] as const;

for (const item of cases) {
  test(`${item.route} presents a localized estimate from its source entry without indexing the label`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(item.route);
      const label = page.locator("[data-reading-time]");
      const isSpanish = item.lang === "es";
      const sourceFile = await readFile(resolve(process.cwd(), item.entryFile), "utf8");
      const body = sourceFile.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
      const minutes = estimateReadingTime(body);
      expect(minutes).toBeDefined();
      const expected = isSpanish ? `${minutes} min de lectura` : `${minutes} min read`;
      await expect(label).toHaveText(expected);
      await expect(label).toHaveAttribute("data-pagefind-ignore", "");
      await expect(page.locator("[data-pagefind-body]")).toHaveCount(1);

      const placement = await label.evaluate((element, kind) => {
        const parent = element.parentElement!;
        const before = element.previousElementSibling;
        const after = element.nextElementSibling;
        const rect = element.getBoundingClientRect();
        return {
          beforeText: before?.textContent?.trim() ?? "",
          afterText: after?.textContent?.trim() ?? "",
          className: element.className,
          parentClass: parent.className,
          parentScrollWidth: parent.scrollWidth,
          parentClientWidth: parent.clientWidth,
          labelWidth: rect.width,
          parentWidth: parent.getBoundingClientRect().width,
          separator: getComputedStyle(element, "::before").content,
          kind,
        };
      }, item.kind);
      if (item.kind === "article") {
        await expect(page.locator(".editor-publication-masthead__date-row time")).toHaveAttribute(
          "datetime",
          /^2017-10-18T/,
        );
        expect(placement.beforeText).toMatch(/18 oct 2017|Oct 18, 2017/);
        expect(placement.parentClass).toContain("editor-publication-masthead__date-row");
      } else if (item.kind === "tutorial") {
        const metadata = page.locator(".editor-tutorial-masthead__metadata");
        await expect(metadata.locator("time")).toBeVisible();
        expect(
          await metadata.locator(".editor-tutorial-masthead__metadata-item").last().getAttribute("data-reading-time"),
        ).not.toBeNull();
        expect(placement.className).toContain("editor-tutorial-masthead__metadata-item");
        expect(placement.beforeText).toMatch(/Lesson 4|Lección 4|Node\.js/);
      } else {
        await expect(page.locator(".editor-book__date time")).toHaveAttribute("datetime", "2017-12-30");
        expect(placement.beforeText).toMatch(/Reseña publicada el 30 de diciembre de 2017/);
        expect(placement.parentClass).toContain("editor-book__date");
      }
      expect(placement.separator).toBe('"·" / ""');
      expect(placement.parentScrollWidth).toBeLessThanOrEqual(placement.parentClientWidth);
      const pageWidth = await page.locator("html").evaluate((html) => html.scrollWidth);
      expect(pageWidth).toBeLessThanOrEqual(width);
      console.info(`${item.route} ${width}px: ${JSON.stringify({ ...placement, pageWidth })}`);

      for (const theme of ["dark", "light"] as const) {
        if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
          await page.locator("#theme-toggle").click();
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          await page.waitForFunction(() =>
            document.getAnimations().every((animation) => animation.playState !== "running"),
          );
        }
        const date = page.locator(
          item.kind === "article"
            ? ".editor-publication-masthead__date-row time"
            : item.kind === "tutorial"
              ? ".editor-tutorial-masthead__metadata time"
              : ".editor-book__date time",
        );
        const [dateColor, readingTimeColor, accent] = await Promise.all([
          date.evaluate((element) => getComputedStyle(element).color),
          label.evaluate((element) => getComputedStyle(element).color),
          label.evaluate((element) => {
            const probe = document.createElement("span");
            probe.style.color = "var(--editor-accent)";
            element.parentElement!.append(probe);
            const value = getComputedStyle(probe).color;
            probe.remove();
            return value;
          }),
        ]);
        expect([dateColor, readingTimeColor]).toEqual([accent, accent]);
        const [dateFontSize, readingTimeFontSize] = await Promise.all([
          date.evaluate((element) => getComputedStyle(element).fontSize),
          label.evaluate((element) => getComputedStyle(element).fontSize),
        ]);
        const expectedFontSize = item.kind === "book" ? (width === 320 ? "12px" : "13px") : "11px";
        expect([dateFontSize, readingTimeFontSize]).toEqual([expectedFontSize, expectedFontSize]);
        if (captures)
          await page.screenshot({
            path: `${captures}/${item.kind}-${item.lang}-${width}-${theme}.png`,
            fullPage: true,
          });
      }
    }
    expect(errors).toEqual([]);
  });
}
