import { expect, test, type Locator, type Route } from "./fixtures";

const CASES = [
  { lang: "es", label: "?: Ayuda", path: "" },
  { lang: "en", label: "?: Help", path: "" },
  { lang: "es", label: "?: Ayuda", path: "/cv" },
  { lang: "en", label: "?: Help", path: "/cv" },
] as const;

type HelpGeometry = {
  visible: boolean;
  buttonHeight: number;
  textX: number;
  textY: number;
  textHeight: number;
  lineHeight: string;
};

const snapHelp = (help: Locator): Promise<HelpGeometry> =>
  help.evaluate((button) => {
    const range = document.createRange();
    range.selectNodeContents(button);
    const textRect = range.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    return {
      visible: getComputedStyle(button).visibility === "visible" && buttonRect.width > 0,
      buttonHeight: buttonRect.height,
      textX: textRect.x,
      textY: textRect.y,
      textHeight: textRect.height,
      lineHeight: getComputedStyle(button).lineHeight,
    };
  });

test.describe("Help launcher reload geometry", () => {
  for (const { lang, label, path } of CASES) {
    test(`${lang} ${path || "home"} paints Help in its final position while resources are held`, async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 870 });
      const routePath = `/${lang}${path}`;
      const statusline = page.getByRole("contentinfo");
      const help = statusline.locator("button.editor-statusline__shortcut-help");

      await page.goto(routePath);
      await expect(help).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);
      const origin = new URL(page.url()).origin;

      let releaseResources: (() => void) | undefined;
      let routesCleaned = false;
      const resourceGate = new Promise<void>((resolve) => {
        releaseResources = resolve;
      });
      const heldFonts: string[] = [];
      const heldScripts: string[] = [];
      const holdRoute = async (route: Route): Promise<void> => {
        const request = route.request();
        const url = request.url();
        const sameOrigin = new URL(url).origin === origin;
        if (sameOrigin && /\.woff2?(?:\?|$)/i.test(url)) {
          heldFonts.push(url);
          await resourceGate;
        } else if (sameOrigin && request.resourceType() === "script") {
          heldScripts.push(url);
          await resourceGate;
        }
        await route.continue();
      };
      await page.route("**/*", holdRoute);

      try {
        await page.reload({ waitUntil: "commit" });
        await expect(help).toHaveCount(1);
        await expect(help).toBeDisabled();
        await expect(statusline).toHaveCSS("height", "45px");
        await expect.poll(() => heldFonts.length, { message: "self-hosted font request is held" }).toBeGreaterThan(0);
        await expect
          .poll(() => heldScripts.length, { message: "same-origin script request is held" })
          .toBeGreaterThan(0);

        // Do not use an accessible-role locator or wait for visibility before this sample:
        // the baseline deliberately renders the native disabled launcher hidden.
        const first = await snapHelp(help);
        expect.soft(first.visible, "Help should be visibly painted before delayed resources finish").toBe(true);
        expect.soft(first.buttonHeight, "Help target remains 44px high").toBe(44);

        releaseResources?.();
        await page.unrouteAll({ behavior: "wait" });
        routesCleaned = true;
        await expect(help).toBeEnabled();
        await page.evaluate(() => document.fonts.ready);
        const readyHelp = statusline.getByRole("button", { name: label, exact: true });
        const final = await snapHelp(readyHelp);
        expect.soft(final.visible).toBe(true);
        expect.soft(final.buttonHeight).toBe(44);
        expect.soft(Math.abs(final.textX - first.textX)).toBeLessThanOrEqual(0.125);
        expect.soft(final.textY).toBe(first.textY);
        expect.soft(final.textHeight).toBe(first.textHeight);
        expect.soft(final.lineHeight).toBe(first.lineHeight);

        await readyHelp.click();
        await expect(page.getByRole("dialog")).toBeVisible();
      } finally {
        releaseResources?.();
        if (!routesCleaned) await page.unrouteAll({ behavior: "wait" });
      }
    });
  }
});
