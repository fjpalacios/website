import { mkdir, writeFile } from "node:fs/promises";

import { expect, test } from "./fixtures";

/**
 * Shared screen-theme contract (odd/tasks/site-editor-shell.md, T6/S37).
 * These public rendered-page checks deliberately cover each region independently
 * so a stale region does not hide behind the first failed assertion.
 */

const ROUTES = { es: "/es/", en: "/en/" } as const;

const THEME_FRAME_ROUTES = [
  {
    name: "home",
    path: "/es/",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab--home[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-toolbar__actions .editor-toolbar__action",
      ".editor-shell__rail",
      ".editor-explorer__file[aria-current]",
      ".editor-explorer__file:not([aria-current])",
      ".editor-shell__buffer",
      ".editor-shell__buffer a",
      "footer[data-editor-statusline]",
    ],
  },
  {
    name: "English home",
    path: "/en/",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab--home[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-toolbar__actions .editor-toolbar__action",
      ".editor-shell__rail",
      ".editor-explorer__file[aria-current]",
      ".editor-explorer__file:not([aria-current])",
      ".editor-shell__buffer",
      ".editor-shell__buffer a",
      "footer[data-editor-statusline]",
    ],
  },
  {
    name: "article",
    path: "/es/publicaciones/historia-de-la-informatica-1/",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-toolbar__actions .editor-toolbar__action",
      ".editor-shell__rail",
      ".editor-explorer__file[aria-current]",
      ".editor-explorer__file:not([aria-current])",
      ".editor-shell__buffer",
      ".editor-shell__buffer a",
      "footer[data-editor-statusline]",
    ],
  },
  {
    name: "article mobile",
    path: "/es/publicaciones/historia-de-la-informatica-1/",
    width: 320,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-toolbar__actions .editor-toolbar__action",
      ".editor-mobile-explorer",
      ".editor-shell__buffer",
      ".editor-shell__buffer a",
      "footer[data-editor-statusline]",
    ],
  },
  {
    name: "tutorial",
    path: "/es/tutoriales/el-event-loop-el-modelo-mental/",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-toolbar__actions .editor-toolbar__action",
      ".editor-shell__rail",
      ".editor-explorer__file[aria-current]",
      ".editor-explorer__file:not([aria-current])",
      ".editor-shell__buffer",
      ".editor-shell__buffer a",
      "footer[data-editor-statusline]",
    ],
  },
  {
    name: "book",
    path: "/es/libros/el-amante-japones-de-isabel-allende/",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-toolbar__actions .editor-toolbar__action",
      ".editor-shell__rail",
      ".editor-explorer__file[aria-current]",
      ".editor-explorer__file:not([aria-current])",
      ".editor-shell__buffer",
      ".editor-shell__buffer a",
      "footer[data-editor-statusline]",
    ],
  },
  {
    name: "CV summary",
    path: "/es/cv/",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".cv__sidebar",
      ".editor-explorer__file--buffer",
      ".editor-explorer__file--detail",
      ".cv__card",
      ".cv__buffer",
      ".cv__buffer a",
      ".editor-statusline",
    ],
  },
  {
    name: "CV experience",
    path: "/es/cv/#cv-experience-buffer",
    width: 1440,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".cv__sidebar",
      ".editor-explorer__file--buffer",
      ".editor-explorer__file--detail",
      ".cv__card",
      ".cv__buffer",
      ".cv__buffer a",
      ".editor-statusline",
    ],
  },
  {
    name: "CV mobile",
    path: "/es/cv/",
    width: 320,
    selectors: [
      "body",
      ".editor-toolbar",
      ".editor-toolbar__tab[aria-current]",
      ".editor-toolbar__tab:not([aria-current])",
      ".editor-explorer",
      ".editor-explorer__file--buffer",
      ".cv__card",
      ".cv__buffer",
      ".editor-statusline",
    ],
  },
] as const;

test("theme palette reaches every rendered editor region in the first frame in both directions", async ({
  page,
}, testInfo) => {
  const observations: {
    route: string;
    direction: string;
    source: string[][];
    frames: string[][][];
    settled: string[][];
  }[] = [];
  await mkdir(testInfo.outputPath(), { recursive: true });
  for (const route of THEME_FRAME_ROUTES) {
    await page.setViewportSize({ width: route.width, height: 900 });
    await page.goto(route.path);
    await expect(page.locator("#theme-toggle")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    for (const destination of ["light", "dark"] as const) {
      const source = destination === "light" ? "dark" : "light";
      await page.evaluate((theme) => {
        localStorage.setItem("theme", theme);
        document.documentElement.classList.toggle("dark", theme === "dark");
        document.documentElement.classList.toggle("light", theme === "light");
        document.documentElement.dataset.theme = theme;
        document.body.classList.toggle("dark", theme === "dark");
        document.body.classList.toggle("light", theme === "light");
      }, source);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", source);
      const sourcePalette = await page.evaluate(
        (selectors) =>
          selectors.map((selector) => {
            const element = document.querySelector<HTMLElement>(selector);
            if (!element) return [`missing:${selector}`];
            const style = getComputedStyle(element);
            return [style.color, style.backgroundColor, style.borderColor];
          }),
        route.selectors,
      );

      const frames = await page.evaluate(
        async ({ selectors, destination }) => {
          const root = document.documentElement;
          const observed: string[][][] = [];
          const properties = ["color", "backgroundColor", "borderColor"] as const;
          let resolveFrames!: (value: string[][][]) => void;
          const collected = new Promise<string[][][]>((resolve) => (resolveFrames = resolve));
          const observer = new MutationObserver(() => {
            if (root.dataset.theme !== destination) return;
            observer.disconnect();
            const capture = (): void => {
              observed.push(
                selectors.map((selector) => {
                  const element = document.querySelector<HTMLElement>(selector);
                  if (!element) return ["missing"];
                  const style = getComputedStyle(element);
                  return properties.map((property) => style[property]);
                }),
              );
              if (observed.length === 3) resolveFrames(observed);
              else requestAnimationFrame(capture);
            };
            requestAnimationFrame(capture);
          });
          observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
          document.querySelector<HTMLButtonElement>("#theme-toggle")!.click();
          return collected;
        },
        { selectors: route.selectors, destination },
      );

      await expect(page.locator("html")).toHaveAttribute("data-theme", destination);
      await page.waitForTimeout(650);
      const settled = await page.evaluate(
        (selectors) =>
          selectors.map((selector) => {
            const element = document.querySelector<HTMLElement>(selector);
            if (!element) return ["missing"];
            const style = getComputedStyle(element);
            return [style.color, style.backgroundColor, style.borderColor];
          }),
        route.selectors,
      );
      observations.push({
        route: route.name,
        direction: `${source}→${destination}`,
        source: sourcePalette,
        frames,
        settled,
      });
      expect(
        frames.flat().every((values) => !values.includes("missing")),
        `${route.name}: expected public DOM`,
      ).toBe(true);
      expect(frames, `${route.name} ${source}→${destination}: every frame should match the settled palette`).toEqual([
        settled,
        settled,
        settled,
      ]);
      const surfaceSelector = route.selectors.includes(".editor-shell__buffer") ? ".editor-shell__buffer" : ".cv__card";
      const surfaceIndex = route.selectors.indexOf(surfaceSelector);
      expect(settled[surfaceIndex][1], `${route.name}: destination canvas changes from ${source}`).not.toBe(
        sourcePalette[surfaceIndex][1],
      );
      await expect(page.locator("html")).not.toHaveAttribute("data-theme-switching", "");
      await writeFile(testInfo.outputPath(`${route.name}-${destination}.png`), await page.screenshot());

      if (route.name === "article mobile") {
        const explorer = page.locator(".editor-mobile-explorer");
        const summary = explorer.locator("summary");
        expect(await summary.evaluate((element) => getComputedStyle(element, "::after").transitionDuration)).toBe(
          "0.12s",
        );
        await summary.focus();
        await page.keyboard.press("Enter");
        await expect(explorer).toHaveAttribute("open", "");
        await expect(summary).toHaveCSS("outline-style", "solid");
        await page.keyboard.press("Enter");
        await expect(explorer).not.toHaveAttribute("open", "");
      }
    }
  }
  await writeFile(testInfo.outputPath("theme-first-frame-palette.json"), JSON.stringify(observations, null, 2));
});

for (const lang of ["es", "en"] as const) {
  test(`${lang} theme repaints the home shell and remains shared with CV`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(ROUTES[lang]);
    await expect(page.locator("#theme-toggle")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".editor-shell__rail")).toBeVisible();
    await expect(page.locator(".editor-shell__buffer")).toBeVisible();
    await expect(page.locator("footer[data-editor-statusline]")).toBeVisible();

    const regions = [
      { name: "toolbar", selector: "header[data-editor-toolbar]" },
      { name: "active tab", selector: ".editor-toolbar__tab--home[aria-current]" },
      { name: "buffer", selector: ".editor-shell__buffer" },
      { name: "explorer", selector: ".editor-shell__rail" },
      { name: "statusline", selector: "footer[data-editor-statusline]" },
    ];
    const readColors = async () =>
      page.evaluate((targets) => {
        const rgb = (value: string): [number, number, number] => {
          const channels = value.match(/[\d.]+/g)?.map(Number) ?? [];
          return [channels[0] ?? 0, channels[1] ?? 0, channels[2] ?? 0];
        };
        const luminance = (color: [number, number, number]): number => {
          const linear = color.map((channel) => {
            const normalized = channel / 255;
            return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
          });
          return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
        };
        const effectiveBackground = (element: HTMLElement): [number, number, number] => {
          const layers: { color: [number, number, number]; alpha: number }[] = [];
          for (let current: HTMLElement | null = element; current; current = current.parentElement) {
            const channels =
              getComputedStyle(current)
                .backgroundColor.match(/[\d.]+/g)
                ?.map(Number) ?? [];
            if (channels.length >= 3 && (channels[3] ?? 1) > 0) {
              layers.push({ color: channels.slice(0, 3) as [number, number, number], alpha: channels[3] ?? 1 });
            }
          }
          let result: [number, number, number] = [255, 255, 255];
          for (const layer of layers.reverse()) {
            result = layer.color.map((channel, index) => channel * layer.alpha + result[index] * (1 - layer.alpha)) as [
              number,
              number,
              number,
            ];
          }
          return result;
        };
        return targets.map(({ name, selector }) => {
          const element = document.querySelector<HTMLElement>(selector);
          if (!element) return { name, found: false, foreground: 0, background: 0, ratio: 0 };
          const style = getComputedStyle(element);
          const foreground = luminance(rgb(style.color));
          const background = luminance(effectiveBackground(element));
          const ratio = (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
          return { name, found: true, foreground, background, ratio };
        });
      }, regions);
    const dark = await readColors();
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const light = await readColors();
    for (let index = 0; index < regions.length; index += 1) {
      const region = regions[index];
      expect.soft(light[index].found, `${region.name} exists`).toBe(true);
      expect
        .soft(light[index].background, `${region.name} has a distinct light background`)
        .toBeGreaterThan(dark[index].background + 0.15);
      expect.soft(light[index].ratio, `${region.name} text contrast in light mode`).toBeGreaterThanOrEqual(4.5);
    }

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const menu = page.locator(".editor-shell__rail");
    const menuLink = menu.getByRole("link").first();
    await expect(menuLink).toBeVisible();
    const dialogName = lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts";
    await page.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: dialogName });
    await expect(dialog).toBeVisible();
    const helpColors = await dialog.evaluate((element) => {
      const style = getComputedStyle(element);
      const channel = (value: string): number[] => value.match(/[\d.]+/g)?.map(Number) ?? [];
      const luminance = (values: number[]): number => {
        const linear = values.slice(0, 3).map((value) => {
          const normalized = value / 255;
          return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
        });
        return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
      };
      const foreground = luminance(channel(style.color));
      const background = luminance(channel(style.backgroundColor));
      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
    });
    expect(helpColors).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press("Escape");

    const geometry = async () =>
      page.evaluate(() => {
        const selectors = [
          "header[data-editor-toolbar]",
          ".editor-shell__rail",
          ".editor-shell__buffer",
          "footer[data-editor-statusline]",
        ];
        return selectors.map((selector) => {
          const element = document.querySelector<HTMLElement>(selector);
          const rect = element?.getBoundingClientRect();
          return rect ? { width: rect.width, height: rect.height, x: rect.x, y: rect.y } : null;
        });
      });
    const before = await geometry();
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await geometry()).toEqual(before);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.goto(ROUTES[lang]);
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.goto(`/${lang}/cv/`);
    const cvToggle = page.locator("#theme-toggle");
    await expect(cvToggle).toBeVisible();
    await expect(cvToggle).toHaveAccessibleName(lang === "es" ? "Cambia tema" : "Switch Theme");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const cv = page.locator(".cv__buffer");
    await expect(cv).toBeVisible();
    const effectiveCvBackground = () =>
      cv.evaluate((element) => {
        for (let current: HTMLElement | null = element as HTMLElement; current; current = current.parentElement) {
          const color = getComputedStyle(current).backgroundColor;
          if (!color.includes("0, 0, 0, 0")) return color;
        }
        return getComputedStyle(document.documentElement).backgroundColor;
      });
    const cvLight = await effectiveCvBackground();
    await cvToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const cvDark = await effectiveCvBackground();
    expect(cvDark).not.toBe(cvLight);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("#theme-toggle")).toBeVisible();
    await page.goto(ROUTES[lang]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
}
