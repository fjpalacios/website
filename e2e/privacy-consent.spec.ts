import { test, expect } from "./fixtures";

test.describe("privacy consent choices", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/https:\/\/(cloud\.umami\.is|cloudflareinsights\.com|i\.ytimg\.com|www\.youtube\.com)/, (route) =>
      route.abort(),
    );
    await page.goto("/en/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test("offers balanced first-layer choices, remembers independent settings, and reopens for withdrawal", async ({
    page,
  }) => {
    const banner = page.locator("[data-consent-banner]");
    await expect(banner).toBeVisible();
    const accept = page.getByRole("button", { name: "Accept all" });
    const reject = page.getByRole("button", { name: "Reject all" });
    await expect(accept).toBeVisible();
    await expect(reject).toBeVisible();
    await expect(page.getByRole("button", { name: "Configure" })).toBeVisible();
    await expect(page.locator("[data-consent-analytics]")).not.toBeChecked();
    await expect(page.locator("[data-consent-videos]")).not.toBeChecked();

    await page.getByRole("button", { name: "Configure" }).click();
    await page.locator("[data-consent-analytics]").check();
    await page.getByRole("button", { name: "Save choices" }).click();
    await expect(banner).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
      .toMatchObject({ analytics: true, videos: false });

    await page.goto("/en/privacy/");
    const persistent = page.locator("[data-consent-banner]").getByRole("button", { name: "Privacy choices" });
    await persistent.focus();
    await page.keyboard.press("Enter");
    await expect(banner).toBeVisible();
    await expect(page.locator("[data-consent-analytics]")).toBeChecked();
    await page.locator("[data-consent-videos]").check();
    await page.getByRole("button", { name: "Save choices" }).click();
    await expect(persistent).toBeFocused();
    await page.reload();
    await expect(banner).toBeVisible();

    await persistent.click();
    await expect(page.locator("[data-consent-panel]")).toBeVisible();
    await page.locator("[data-consent-analytics]").uncheck();
    await page.locator("[data-consent-videos]").uncheck();
    await page.getByRole("button", { name: "Save choices" }).click();
    await expect(banner).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
      .toMatchObject({ analytics: false, videos: false });
  });

  test("keeps visible choices and settings readable and reachable at 320 by 568 in both themes", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const banner = page.locator("[data-consent-banner]");
    await expect(banner).toBeVisible();

    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => localStorage.setItem("theme", value), theme);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const firstLayer = banner.locator("[data-consent-first-layer]");
      await expect(firstLayer).toBeVisible();
      const firstLayerMetrics = await banner.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const color = (value: string): number[] => value.match(/[\d.]+/g)?.map(Number) ?? [];
        const luminance = (rgb: number[]): number =>
          rgb
            .slice(0, 3)
            .map((channel) => {
              const value = channel / 255;
              return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        const paintedBackground = (target: Element): number[] => {
          const layers: number[][] = [];
          for (let ancestor: Element | null = target; ancestor; ancestor = ancestor.parentElement) {
            const parsed = color(getComputedStyle(ancestor).backgroundColor);
            if (parsed.length < 3) continue;
            const alpha = parsed[3] ?? 1;
            if (alpha > 0) layers.push([...parsed.slice(0, 3), alpha]);
            if (alpha === 1) break;
          }
          let background = [255, 255, 255];
          for (const [red, green, blue, alpha] of layers.reverse()) {
            background = [red, green, blue].map((channel, index) => channel * alpha + background[index] * (1 - alpha));
          }
          return background;
        };
        const contrast = (foreground: string, background: number[]): number => {
          const [first, second] = [luminance(color(foreground)), luminance(background)].sort((a, b) => b - a);
          return (first + 0.05) / (second + 0.05);
        };
        const controls = [...element.querySelectorAll<HTMLButtonElement>("[data-consent-first-layer] button")];
        return {
          height: rect.height,
          textContrast: contrast(style.color, color(style.backgroundColor)),
          buttonContrasts: controls.map((button) =>
            contrast(getComputedStyle(button).color, paintedBackground(button)),
          ),
          targetHeights: controls.map((button) => button.getBoundingClientRect().height),
          viewportBounds: controls.map((button) => {
            const bounds = button.getBoundingClientRect();
            return bounds.top >= 0 && bounds.bottom <= innerHeight;
          }),
        };
      });
      expect(firstLayerMetrics.height).toBeGreaterThan(0);
      expect(firstLayerMetrics.textContrast).toBeGreaterThanOrEqual(7);
      expect(firstLayerMetrics.buttonContrasts.every((contrast) => contrast >= 7)).toBe(true);
      expect(firstLayerMetrics.targetHeights.every((height) => height >= 44)).toBe(true);
      expect(firstLayerMetrics.viewportBounds.every(Boolean)).toBe(true);

      await page.getByRole("button", { name: "Configure" }).click();
      const settingsMetrics = await banner.evaluate((element) => {
        const style = getComputedStyle(element);
        const color = (value: string): number[] => value.match(/[\d.]+/g)?.map(Number) ?? [];
        const luminance = (rgb: number[]): number =>
          rgb
            .slice(0, 3)
            .map((channel) => {
              const value = channel / 255;
              return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        const paintedBackground = (target: Element): number[] => {
          const layers: number[][] = [];
          for (let ancestor: Element | null = target; ancestor; ancestor = ancestor.parentElement) {
            const parsed = color(getComputedStyle(ancestor).backgroundColor);
            if (parsed.length < 3) continue;
            const alpha = parsed[3] ?? 1;
            if (alpha > 0) layers.push([...parsed.slice(0, 3), alpha]);
            if (alpha === 1) break;
          }
          let background = [255, 255, 255];
          for (const [red, green, blue, alpha] of layers.reverse()) {
            background = [red, green, blue].map((channel, index) => channel * alpha + background[index] * (1 - alpha));
          }
          return background;
        };
        const contrast = (foreground: string, background: number[]): number => {
          const [first, second] = [luminance(color(foreground)), luminance(background)].sort((a, b) => b - a);
          return (first + 0.05) / (second + 0.05);
        };
        const controls = [...element.querySelectorAll<HTMLButtonElement>("[data-consent-panel] button")];
        const labels = [...element.querySelectorAll<HTMLLabelElement>("[data-consent-panel] label")];
        return {
          textContrast: contrast(style.color, color(style.backgroundColor)),
          buttonContrasts: controls.map((button) =>
            contrast(getComputedStyle(button).color, paintedBackground(button)),
          ),
          targetHeights: controls.map((button) => button.getBoundingClientRect().height),
          labelHeights: labels.map((label) => label.getBoundingClientRect().height),
          viewportBounds: [...controls, ...labels].map((control) => {
            const bounds = control.getBoundingClientRect();
            return bounds.top >= 0 && bounds.bottom <= innerHeight;
          }),
        };
      });
      expect(settingsMetrics.textContrast).toBeGreaterThanOrEqual(7);
      expect(settingsMetrics.buttonContrasts.every((contrast) => contrast >= 7)).toBe(true);
      expect(settingsMetrics.targetHeights.every((height) => height >= 44)).toBe(true);
      expect(settingsMetrics.labelHeights.every((height) => height >= 44)).toBe(true);
      expect(settingsMetrics.viewportBounds.every(Boolean)).toBe(true);
      await page.getByRole("button", { name: "Configure" }).click();
    }
  });

  test("shows only the Privacy disclosure for saved choices in both languages", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 960 });
    for (const language of ["en", "es"] as const) {
      const route = language === "es" ? "/es/privacidad/" : "/en/privacy/";
      await page.goto(language === "es" ? "/es/" : "/en/");
      await page.evaluate(() => {
        localStorage.clear();
        localStorage.setItem("theme", "dark");
      });
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      const privacyLink = page.locator("[data-consent-banner]").getByRole("link", {
        name: language === "es" ? "Privacidad" : "Privacy",
      });
      await expect(privacyLink).toHaveAttribute("href", route);

      await page.goto(route);
      const firstLayerActions =
        language === "es" ? ["Aceptar todo", "Rechazar todo", "Configurar"] : ["Accept all", "Reject all", "Configure"];
      const banner = page.locator("[data-consent-banner]");
      const disclosure = banner.getByRole("button", {
        name: language === "es" ? "Preferencias de privacidad" : "Privacy choices",
      });
      await expect(banner).toBeVisible();
      await expect(banner).toHaveCount(1);
      if (language === "es") {
        await page.screenshot({ path: testInfo.outputPath("es-privacy-first-1440-dark.png"), fullPage: true });
      }
      await page.getByRole("button", { name: language === "es" ? "Rechazar todo" : "Reject all" }).click();
      await expect
        .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
        .toMatchObject({ analytics: false, videos: false });
      await expect(disclosure).toBeVisible();
      await expect(banner.locator(".consent-banner__inner")).toBeHidden();
      await expect(banner.getByRole("heading")).toHaveCount(0);
      await expect(banner.getByRole("link")).toHaveCount(0);
      for (const action of firstLayerActions) {
        await expect(banner.getByRole("button", { name: action })).toHaveCount(0);
      }
      await expect(banner.locator("[data-consent-panel]")).toBeHidden();
      if (language === "es") {
        await page.screenshot({
          path: testInfo.outputPath("es-privacy-saved-collapsed-1440-dark.png"),
          fullPage: true,
        });
      }
      await expect(banner).toHaveCSS("padding", "0px");
      await expect(banner).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(disclosure).toHaveAttribute("aria-expanded", "false");

      await disclosure.click();
      await expect(banner.locator(".consent-banner__inner")).toBeVisible();
      await expect(banner.locator(".consent-banner__copy")).toBeHidden();
      await expect(banner.getByRole("heading")).toHaveCount(0);
      await expect(banner.getByRole("link")).toHaveCount(0);
      for (const action of firstLayerActions) {
        await expect(banner.getByRole("button", { name: action })).toHaveCount(0);
      }
      await expect(banner.locator("[data-consent-panel]")).toBeVisible();
      await expect(banner.locator("[data-consent-analytics]")).toBeVisible();
      await expect(banner.locator("[data-consent-videos]")).toBeVisible();
      await expect(banner.locator("[data-consent-panel] p")).toBeVisible();
      await expect(disclosure).toHaveAttribute("aria-expanded", "true");
      if (language === "es") {
        await page.screenshot({ path: testInfo.outputPath("es-privacy-saved-expanded-1440-dark.png"), fullPage: true });
      }

      await disclosure.click();
      await expect(banner.locator(".consent-banner__inner")).toBeHidden();
      await expect(disclosure).toHaveAttribute("aria-expanded", "false");
      await expect(disclosure).toBeFocused();
      await expect
        .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
        .toMatchObject({ analytics: false, videos: false });

      await disclosure.click();
      await banner.locator("[data-consent-analytics]").check();
      await banner.getByRole("button", { name: language === "es" ? "Guardar preferencias" : "Save choices" }).click();
      await expect(disclosure).toBeFocused();
      await expect(banner.locator(".consent-banner__inner")).toBeHidden();
      await page.reload();
      await expect(banner.locator(".consent-banner__inner")).toBeHidden();
      await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    }
  });

  test("keeps the policy disclosure fixed while the consent body opens", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/es/privacidad/");
    await page.getByRole("button", { name: "Rechazar todo" }).click();
    const banner = page.locator("[data-consent-banner]");
    const disclosure = banner.locator("[data-consent-toggle]");

    const matrix = [
      { width: 320, height: 568, theme: "light", input: "click" },
      { width: 320, height: 568, theme: "light", input: "keyboard" },
      { width: 320, height: 568, theme: "dark", input: "click" },
      { width: 320, height: 568, theme: "dark", input: "keyboard" },
      { width: 1920, height: 928, theme: "light", input: "click" },
      { width: 1920, height: 928, theme: "light", input: "keyboard" },
      { width: 1920, height: 928, theme: "dark", input: "click" },
      { width: 1920, height: 928, theme: "dark", input: "keyboard" },
    ] as const;

    for (const scenario of matrix) {
      await page.setViewportSize({ width: scenario.width, height: scenario.height });
      await page.evaluate((theme) => localStorage.setItem("theme", theme), scenario.theme);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", scenario.theme);
      await expect(disclosure).toBeVisible();
      await expect(disclosure).toHaveAttribute("aria-expanded", "false");

      const sampleFrames = async () =>
        page.evaluate(
          () =>
            new Promise((resolve: (frames: Array<{ x: number; y: number; scroll: number[] }>) => void) => {
              const frames: Array<{ x: number; y: number; scroll: number[] }> = [];
              const sample = (): void => {
                const button = document.querySelector<HTMLElement>("[data-consent-toggle]");
                if (!button) throw new Error("Privacy disclosure button is missing");
                const rect = button.getBoundingClientRect();
                const scroll: number[] = [window.scrollX, window.scrollY];
                let x = rect.left + window.scrollX;
                let y = rect.top + window.scrollY;
                for (let ancestor = button.parentElement; ancestor; ancestor = ancestor.parentElement) {
                  x += ancestor.scrollLeft;
                  y += ancestor.scrollTop;
                  scroll.push(ancestor.scrollLeft, ancestor.scrollTop);
                }
                frames.push({ x, y, scroll });
                if (frames.length === 5) resolve(frames);
                else requestAnimationFrame(sample);
              };
              requestAnimationFrame(sample);
            }),
        );
      const captureCrop = async (path: string) => {
        const clip = await page.evaluate(() => {
          const button = document.querySelector<HTMLElement>("[data-consent-toggle]");
          const bannerElement = document.querySelector<HTMLElement>("[data-consent-banner]");
          const heading = document.querySelector<HTMLElement>(".prose--privacy > h2");
          if (!button || !bannerElement || !heading) throw new Error("Privacy disclosure crop target is missing");
          const buttonRect = button.getBoundingClientRect();
          const bannerRect = bannerElement.getBoundingClientRect();
          const headingRect = heading.getBoundingClientRect();
          const x = Math.max(0, Math.floor(buttonRect.left - 16));
          const y = Math.max(0, Math.floor(buttonRect.top - 16));
          return {
            x,
            y,
            width: Math.min(innerWidth - x, Math.ceil(bannerRect.width + 32)),
            height: Math.ceil(headingRect.bottom - y + 16),
          };
        });
        await page.screenshot({ path, clip });
      };
      const collapsedFrames = await sampleFrames();
      const collapsed = collapsedFrames[collapsedFrames.length - 1];
      expect(collapsed).toBeDefined();
      const collapsedGap = await page.evaluate(() => {
        const button = document.querySelector<HTMLElement>("[data-consent-toggle]");
        const heading = document.querySelector<HTMLElement>(".prose--privacy > h2");
        if (!button || !heading) throw new Error("Privacy disclosure gap target is missing");
        return heading.getBoundingClientRect().top - button.getBoundingClientRect().bottom;
      });
      expect.soft(collapsedGap).toBeGreaterThanOrEqual(16);
      const noHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(noHorizontalOverflow).toBe(true);

      if (scenario.width === 1920 && scenario.theme === "dark" && scenario.input === "keyboard") {
        await captureCrop(testInfo.outputPath("privacy-disclosure-collapsed-1920-dark.png"));
      }
      if (scenario.input === "keyboard") {
        await disclosure.focus();
        await page.keyboard.press("Enter");
      } else {
        await disclosure.click();
      }
      await expect(disclosure).toHaveAttribute("aria-expanded", "true");
      await expect(banner.locator("[data-consent-panel]")).toBeVisible();
      const focusTargetVisible = await page.evaluate(() => {
        const target = document.activeElement;
        if (!(target instanceof HTMLElement)) return false;
        const rect = target.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
      });
      expect(focusTargetVisible).toBe(true);
      const expandedFrames = await sampleFrames();
      for (const frame of expandedFrames) {
        expect.soft(Math.abs(frame.x - collapsed!.x)).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(frame.y - collapsed!.y)).toBeLessThanOrEqual(0.5);
        expect.soft(frame.scroll).toEqual(collapsed!.scroll);
      }
      const expandedGap = await page.evaluate(() => {
        const inner = document.querySelector<HTMLElement>("[data-consent-banner] .consent-banner__inner");
        const heading = document.querySelector<HTMLElement>(".prose--privacy > h2");
        if (!inner || !heading) throw new Error("Expanded privacy disclosure gap target is missing");
        return heading.getBoundingClientRect().top - inner.getBoundingClientRect().bottom;
      });
      expect.soft(expandedGap).toBeGreaterThanOrEqual(16);
      const expandedNoHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(expandedNoHorizontalOverflow).toBe(true);

      if (scenario.width === 1920 && scenario.theme === "dark" && scenario.input === "keyboard") {
        await captureCrop(testInfo.outputPath("privacy-disclosure-expanded-1920-dark.png"));
      }
      if (scenario.input === "keyboard") {
        await page.keyboard.press("Shift+Tab");
        await expect(disclosure).toBeFocused();
        await page.keyboard.press("Enter");
      } else {
        await disclosure.click();
      }
      await expect(disclosure).toHaveAttribute("aria-expanded", "false");
      await expect(disclosure).toBeFocused();
      const disclosureVisibleAfterClose = await page.evaluate(() => {
        const button = document.querySelector<HTMLElement>("[data-consent-toggle]");
        if (!button) return false;
        const rect = button.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
      });
      expect(disclosureVisibleAfterClose).toBe(true);
      const closedFrames = await sampleFrames();
      for (const frame of closedFrames) {
        expect.soft(Math.abs(frame.x - collapsed!.x)).toBeLessThanOrEqual(0.5);
        expect.soft(Math.abs(frame.y - collapsed!.y)).toBeLessThanOrEqual(0.5);
        expect.soft(frame.scroll).toEqual(collapsed!.scroll);
      }
      if (scenario.width === 1920 && scenario.theme === "dark" && scenario.input === "keyboard") {
        const expanded = expandedFrames[expandedFrames.length - 1];
        const closed = closedFrames[closedFrames.length - 1];
        console.info(
          `Privacy disclosure geometry at 1920x928: closed=${collapsed!.x},${collapsed!.y}; open=${expanded.x},${expanded.y}; closed-again=${closed.x},${closed.y}; gaps=${collapsedGap}/${expandedGap}px; scroll unchanged`,
        );
      }
    }
  });

  test("does not print the consent notice", async ({ page }) => {
    const banner = page.locator("[data-consent-banner]");
    await expect(banner).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(banner).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await expect(banner).toBeVisible();
  });

  test("keeps the first notice in the legacy shelf and standalone CV and remembers rejection", async ({ page }) => {
    for (const route of ["/es/libros/estanteria/", "/en/cv/"]) {
      await page.goto("/en/");
      await page.evaluate(() => localStorage.clear());
      await page.goto(route);
      const banner = page.locator("[data-consent-banner]");
      await expect(banner).toHaveCount(1);
      await expect(banner).toBeVisible();
      await page.getByRole("button", { name: route.startsWith("/es/") ? "Rechazar todo" : "Reject all" }).click();
      await expect(banner).toBeHidden();
      await expect
        .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
        .toMatchObject({ analytics: false, videos: false });
      await page.reload();
      await expect(banner).toBeHidden();
    }
  });

  test("renders one shared inline consent panel on a direct first Privacy visit", async ({ page }) => {
    await page.goto("/en/privacy/");

    const panels = page.locator("[data-consent-banner]");
    await expect(panels).toHaveCount(1);
    await expect(panels).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept all" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reject all" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Configure" })).toBeVisible();
    await expect.poll(() => panels.evaluate((element) => getComputedStyle(element).position)).not.toBe("fixed");

    const policyChoices = panels.getByRole("button", { name: "Privacy choices" });
    await policyChoices.click();
    await expect(page.locator("[data-consent-panel]")).toBeVisible();
    await expect(page.locator("[data-consent-banner]")).toHaveCount(1);
  });

  test("keeps the language switch reachable while inline settings are open and preserves the saved choice", async ({
    page,
  }) => {
    await page.goto("/en/privacy/");

    await page.getByRole("button", { name: "Configure" }).click();
    await page.locator("[data-consent-analytics]").check();
    await page.getByRole("button", { name: "Save choices" }).click();
    await page.locator("[data-consent-banner]").getByRole("button", { name: "Privacy choices" }).click();
    await expect(page.locator("[data-consent-panel]")).toBeVisible();

    await page.locator("a.language-switcher").click();
    await expect(page).toHaveURL(/\/es\/privacidad\/?$/);
    await expect(page.locator("[data-consent-banner]")).toBeVisible();
    await expect(page.locator("[data-consent-first-layer]")).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fjp-consent") ?? "{}")))
      .toMatchObject({ analytics: true, videos: false });
  });

  test("toggles the localized Privacy disclosure, closes without saving, and preserves language behavior", async ({
    page,
  }) => {
    await page.goto("/es/privacidad/");
    const privacyChoices = page
      .locator("[data-consent-banner]")
      .getByRole("button", { name: "Preferencias de privacidad" });
    await expect(privacyChoices).toBeVisible();
    expect((await privacyChoices.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("button", { name: "Aceptar todo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Rechazar todo" })).toBeVisible();
    await expect(privacyChoices).toHaveAttribute("aria-controls", "consent-settings");
    await expect(privacyChoices).toHaveAttribute("aria-expanded", "false");
    const disclosureStyle = await privacyChoices.evaluate((button) => {
      const style = getComputedStyle(button);
      const root = getComputedStyle(document.documentElement);
      const resolveColor = (value: string): string => {
        const probe = document.createElement("span");
        probe.style.color = value;
        document.body.append(probe);
        const resolved = getComputedStyle(probe).color;
        probe.remove();
        return resolved;
      };
      return {
        fontFamily: style.fontFamily,
        backgroundColor: style.backgroundColor,
        borderColor: style.borderTopColor,
        accent: resolveColor(root.getPropertyValue("--editor-accent").trim()),
        rule: resolveColor(root.getPropertyValue("--editor-rule").trim()),
        tint: resolveColor(root.getPropertyValue("--editor-tint").trim()),
        surface: resolveColor(root.getPropertyValue("--editor-surface").trim()),
        foreground: resolveColor(root.getPropertyValue("--editor-foreground").trim()),
      };
    });
    expect(disclosureStyle.fontFamily).toContain("Noto Sans Mono");
    expect(disclosureStyle.backgroundColor).toBe(disclosureStyle.surface);
    expect(disclosureStyle.borderColor).toBe(disclosureStyle.rule);
    expect(await privacyChoices.evaluate((button) => getComputedStyle(button).color)).toBe(disclosureStyle.foreground);
    await privacyChoices.hover();
    await expect
      .poll(() => privacyChoices.evaluate((button) => getComputedStyle(button).backgroundColor))
      .toBe(disclosureStyle.tint);
    await privacyChoices.focus();
    await expect.poll(() => privacyChoices.evaluate((button) => getComputedStyle(button).outlineWidth)).toBe("2px");
    await page.keyboard.press("Enter");
    await expect(privacyChoices).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("[data-consent-panel]")).toBeVisible();
    await page.locator("[data-consent-analytics]").check();
    await privacyChoices.click();
    await expect(page.locator("[data-consent-panel]")).toBeHidden();
    await expect(privacyChoices).toHaveAttribute("aria-expanded", "false");
    await expect(privacyChoices).toBeFocused();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("fjp-consent"))).toBeNull();
    await privacyChoices.click();
    await expect(page.locator("[data-consent-analytics]")).toBeChecked();
    await page.getByRole("button", { name: "Guardar preferencias" }).click();
    await expect(privacyChoices).toBeFocused();
    await expect(page).toHaveURL(/\/es\/privacidad\/?$/);
    await expect(privacyChoices).toHaveAttribute("aria-expanded", "false");
    await privacyChoices.click();
    await expect(page.locator("[data-consent-analytics]")).toBeChecked();

    await page.locator("a.language-switcher").click();
    await expect(page).toHaveURL(/\/en\/privacy\/?$/);
    const englishChoices = page.locator("[data-consent-banner]").getByRole("button", { name: "Privacy choices" });
    await englishChoices.click();
    await expect(page.locator("[data-consent-analytics]")).toBeChecked();
  });
});
