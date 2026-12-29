import { expect, test } from "./fixtures";

const A4_WIDTH_PX = Math.round((210 * 96) / 25.4);
const A4_HEIGHT_PX = (297 * 96) / 25.4;
const A4_VIEWPORT = { width: A4_WIDTH_PX, height: Math.round(A4_HEIGHT_PX) };
const MOBILE_VIEWPORT = { width: 320, height: 800 };
const DESKTOP_VIEWPORT = { width: 1920, height: 870 };
const TABLET_VIEWPORT = { width: 900, height: 1024 };
const FONT = "Noto Sans Mono";
const EXAMPLES = [
  {
    lang: "es",
    about: "Sobre mí",
    explorer: "Explorador del CV",
    experience: "experiencia.md",
    subtitle: "# Desarrollador de software",
    extended: "Automatización de procesos operativos y de plataforma mediante los motores StackStorm y Dolphin",
    currentRole: "Arquitectura Frontend",
    previousRole: "Automatización y Plataformas",
    ustLocation: "Madrid (remoto)",
    glueMeta: "Full Stack Developer \u00B7 Vigo (remoto)",
    profile: "Autodidacta. Arquitectura frontend y rendimiento web; automatizo lo demás.",
    previous: "Anteriores",
    switchLabel: "Cambia a Inglés",
    cvTitle: "Currículum Vitae — Francisco Javier Palacios Pérez",
    extraFiles: ["contacto.md", "voluntariado.md", "charlas.md", "sobre-mi.md"],
  },
  {
    lang: "en",
    about: "About me",
    explorer: "CV file explorer",
    experience: "experience.md",
    subtitle: "# Software Developer",
    extended: "Automation of operational and platform processes using StackStorm and Dolphin engines",
    currentRole: "Frontend Architecture",
    previousRole: "Automation & Platforms",
    ustLocation: "Madrid (remote)",
    glueMeta: "Full Stack Developer \u00B7 Vigo (remote)",
    profile: "Self-taught. Frontend architecture and web performance; I automate the rest.",
    previous: "Earlier",
    switchLabel: "Switch to Spanish language",
    cvTitle: "Curriculum Vitae — Francisco Javier Palacios Pérez",
    extraFiles: ["contact.md", "volunteering.md", "talks.md", "about.md"],
  },
] as const;

for (const {
  lang,
  about,
  explorer,
  experience,
  subtitle,
  extended,
  currentRole,
  previousRole,
  ustLocation,
  glueMeta,
  profile,
  previous,
  extraFiles,
  switchLabel,
  cvTitle,
} of EXAMPLES) {
  test.describe(`${lang} CV`, () => {
    test.use({ viewport: A4_VIEWPORT });

    test.beforeEach(async ({ page }) => {
      const response = await page.goto(`/${lang}/cv`);
      expect(response?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
    });

    test("navigates the editor and keeps the full About text available without duplicating it", async ({ page }) => {
      const files = page.getByRole("navigation", { name: explorer });
      await expect(files.getByRole("link")).toHaveCount(10);
      for (const link of await files.getByRole("link").all()) {
        const fragment = await link.getAttribute("href");
        expect(fragment).toMatch(/^#cv-/);
        await expect(page.locator(fragment ?? "#missing")).toHaveCount(1);
      }

      await page.goto(`/${lang}/cv/#cv-exp-title`);
      await expect(page).toHaveURL(/#cv-exp-title$/);
      await expect(page.locator(":target")).toHaveAttribute("id", "cv-exp-title");
      await expect(page.getByRole("heading", { level: 3, name: "Avantio" })).toBeVisible();
      await expect(page.getByText(previous, { exact: true })).toBeVisible();
      await expect(page.getByText("NORMAL", { exact: true })).toBeVisible();
      await expect(page.getByText(":hardcopy", { exact: true })).toHaveCount(0);
      await expect(page.locator(".editor-statusline__mode")).toHaveText("NORMAL");
      await expect(page.locator(".editor-toolbar__tab--buffer")).toHaveCSS("color", "rgb(239, 187, 53)");

      await expect(page.locator(".cv__about")).toBeVisible();
      await expect(page.locator(".cv-header__profile")).toBeHidden();

      await page.setViewportSize(MOBILE_VIEWPORT);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBe(MOBILE_VIEWPORT.width);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });

    test("prints cv.md but omits the screen-only shared site tabs", async ({ page }) => {
      const tabBar = page.locator(".editor-toolbar__tabs");
      const sharedFiles =
        lang === "es" ? ["publicaciones.md", "tutoriales.md", "libros.md"] : ["posts.md", "tutorials.md"];
      const summaryTab = tabBar.getByRole("link", { name: "cv.md", exact: true });

      for (const filename of ["cv.md", experience, ...sharedFiles]) {
        await expect(tabBar.getByRole("link", { name: filename, exact: true })).toBeVisible();
      }
      await page.emulateMedia({ media: "print" });
      await expect(summaryTab).toBeVisible();
      await expect(tabBar.getByRole("link", { name: experience, exact: true })).toBeHidden();
      for (const filename of sharedFiles) {
        await expect(tabBar.getByRole("link", { name: filename, exact: true })).toBeHidden();
      }
    });

    test("opens a detailed experience buffer and updates the active file", async ({ page }) => {
      const tabs = page.locator(".editor-toolbar__tabs");
      const summaryTab = tabs.getByRole("link", { name: "cv.md", exact: true });
      const experienceTab = tabs.getByRole("link", { name: experience, exact: true });
      const filename = page.locator(".editor-statusline__status-file:visible");
      const detail = page.locator("#cv-experience-buffer");
      await expect(tabs.getByRole("link")).toHaveCount(lang === "es" ? 5 : 4);
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect(filename).toHaveText("cv.md");
      await expect(detail).toBeHidden();

      await experienceTab.press("Enter");
      await expect(page).toHaveURL(/#cv-experience-buffer$/);
      await expect(detail).toBeFocused();
      await expect(detail.getByText(subtitle, { exact: true })).toBeVisible();
      // `.cv-header__name` is the document h1 in cv.md and a div in the embedded experience copy.
      await expect(page.locator(".cv-header__name:visible")).toHaveText("Francisco Javier Palacios Pérez");
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await expect(filename).toHaveText(experience);
      await expect(detail.getByText(extended, { exact: false })).toBeVisible();
      await expect(detail.getByRole("heading", { name: "Jepsi", exact: true })).toBeVisible();
      await expect(page.locator("#cv-about-title")).toBeHidden();
      const files = page.getByRole("navigation", { name: explorer });
      await expect(files.getByRole("link", { name: experience })).toHaveCSS("color", "rgb(239, 187, 53)");
      await expect(files.getByRole("link", { name: "cv.md", exact: true })).not.toHaveCSS("color", "rgb(239, 187, 53)");

      await page.goBack();
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect(filename).toHaveText("cv.md");
      await expect(page.locator("#cv-about-title")).toBeVisible();
      await expect(detail).toBeHidden();

      await page.goForward();
      await expect(experienceTab).toHaveAttribute("aria-current", "location");
      await detail.focus();
      await page.keyboard.press("G");
      const buffer = page.locator(".cv__buffer");
      await expect.poll(() => buffer.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await summaryTab.press("Enter");
      await expect(summaryTab).toHaveAttribute("aria-current", "location");
      await expect.poll(() => buffer.evaluate((el) => el.scrollTop)).toBe(0);

      await experienceTab.press("Enter");
      await files.getByRole("link", { name: extraFiles[3], exact: true }).press("Enter");
      await expect(page.locator("#cv-about-title")).toBeFocused();
      await expect(page.locator("#cv-about-title")).toBeInViewport();
      await expect(filename).toHaveText("cv.md");
    });

    test("nests both UST roles under one company row with dates on one column", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const ust = page.locator(".cv-experience .entry-row").first();
      await expect(ust.getByRole("heading", { level: 3, name: "UST España & LATAM" })).toBeVisible();
      await expect(ust.getByRole("heading", { level: 4, name: currentRole })).toBeVisible();
      await expect(ust.getByRole("heading", { level: 4, name: previousRole })).toBeVisible();
      // Only the current role carries the highlight, never the company.
      await expect(ust.locator(".entry-row--current")).toHaveCount(1);
      await expect(ust.locator(".entry-row--current h4")).toHaveText(currentRole);
      const dateRights = await page.evaluate(() =>
        [...document.querySelectorAll(".cv-experience .entry-row")]
          .slice(0, 4)
          .map(
            (row) =>
              row
                .querySelector(":scope > .entry-row__content > .entry-row__header .entry-row__dates")!
                .getBoundingClientRect().right,
          ),
      );
      expect(Math.max(...dateRights) - Math.min(...dateRights)).toBeLessThanOrEqual(1);
      // Location sits beside the company name on the same line, and
      // flat jobs keep theirs on the role line.
      const location = ust.locator(":scope > .entry-row__content > .entry-row__header .entry-row__name-meta");
      await expect(location).toContainText(ustLocation);
      const [nameBox, locationBox] = await Promise.all([
        ust.getByRole("heading", { level: 3, name: "UST España & LATAM" }).boundingBox(),
        location.boundingBox(),
      ]);
      expect(locationBox!.x).toBeGreaterThan(nameBox!.x + nameBox!.width);
      expect(
        Math.abs(locationBox!.y + locationBox!.height / 2 - (nameBox!.y + nameBox!.height / 2)),
      ).toBeLessThanOrEqual(2);
      await expect(page.locator(".cv-experience .entry-row__meta").first()).toHaveText(glueMeta);
      // Every job header keeps the same air above it: the first nested
      // role, the second one and the flat jobs all step alike.
      const gaps = await page.evaluate(() => {
        const rows = [...document.querySelectorAll(".cv-experience .entry-row")].slice(0, 6);
        const header = (row: Element) =>
          row.querySelector(":scope > .entry-row__content > .entry-row__header")!.getBoundingClientRect();
        const stack = (row: Element) =>
          row.querySelector(":scope > .entry-row__content > .entry-row__stack")!.getBoundingClientRect();
        return [
          header(rows[1]).top - header(rows[0]).bottom,
          header(rows[2]).top - stack(rows[1]).bottom,
          header(rows[3]).top - stack(rows[2]).bottom,
          header(rows[4]).top - stack(rows[3]).bottom,
          header(rows[5]).top - stack(rows[4]).bottom,
        ];
      });
      for (const gap of gaps) expect(Math.abs(gap - 29)).toBeLessThanOrEqual(1);
    });

    test("keeps the same space above the title when opening either buffer", async ({ page }) => {
      const tabs = page.locator(".editor-toolbar__tabs");
      const title = page.locator(".cv-header__name:visible");
      for (const viewport of [DESKTOP_VIEWPORT, TABLET_VIEWPORT, MOBILE_VIEWPORT]) {
        await page.setViewportSize(viewport);
        await tabs.getByRole("link", { name: "cv.md", exact: true }).press("Enter");
        await expect(title).toBeInViewport();
        const summaryTop = (await title.boundingBox())!.y;

        await tabs.getByRole("link", { name: experience, exact: true }).press("Enter");
        await expect(page.locator("#cv-experience-buffer")).toBeFocused();
        await expect.poll(async () => (await title.boundingBox())?.y).toBe(summaryTop);
      }
    });

    test("hides the pane scrollbar in every engine while keeping scroll control", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const buffer = page.locator(".cv__buffer");
      const scrollbar = () =>
        page.evaluate(() => {
          const pane = document.querySelector<HTMLElement>(".cv__buffer")!;
          return {
            gutter: pane.offsetWidth - pane.clientWidth,
            painted: getComputedStyle(pane, "::-webkit-scrollbar").display,
            standardWidth: getComputedStyle(pane).scrollbarWidth,
          };
        });
      expect(await scrollbar()).toEqual({ gutter: 0, painted: "none", standardWidth: "none" });

      await page.keyboard.press("j");
      await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBe(64);
      await buffer.hover();
      await page.mouse.wheel(0, 400);
      await expect.poll(() => buffer.evaluate((pane) => pane.scrollTop)).toBeGreaterThan(64);
    });

    test("frames the experience buffer with the pane ring instead of a white box", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      await page.locator(".editor-toolbar__tab--detail").press("Enter");
      const detail = page.locator("#cv-experience-buffer");
      await expect(detail).toBeFocused();
      await expect(detail).toHaveCSS("outline-style", "none");
      await expect(page.locator(".cv__buffer")).toHaveCSS("outline-color", "rgba(239, 187, 53, 0.65)");
      await expect(page.locator(".cv__buffer")).toHaveCSS("outline-width", "2px");
    });

    test("marks the active pane with a subtle accent ring", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      await page.keyboard.press("j");
      const cue = await page.evaluate(() => {
        const pane = document.querySelector(".cv__buffer") as HTMLElement;
        const style = getComputedStyle(pane);
        const numbers = (value: string): number[] => (value.match(/[\d.]+/g) ?? []).map(Number);
        let base = pane.parentElement;
        while (base && getComputedStyle(base).backgroundColor.endsWith(", 0)")) base = base.parentElement;
        const backdrop = numbers(getComputedStyle(base ?? document.body).backgroundColor);
        const [red, green, blue, alpha = 1] = numbers(style.outlineColor);
        const blended = [red, green, blue].map((channel, index) => channel * alpha + backdrop[index] * (1 - alpha));
        const luminance = (channels: number[]): number =>
          channels
            .map((channel) => channel / 255)
            .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
            .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
        const [lighter, darker] = [luminance(blended), luminance(backdrop)].sort((a, b) => b - a);
        return {
          color: style.outlineColor,
          width: style.outlineWidth,
          offset: style.outlineOffset,
          contrast: (lighter + 0.05) / (darker + 0.05),
        };
      });
      expect(cue.color).toBe("rgba(239, 187, 53, 0.65)");
      expect(cue.width).toBe("2px");
      expect(cue.offset).toBe("-2px");
      expect(cue.contrast).toBeGreaterThanOrEqual(3);
    });

    test("links Contact, volunteering, talks and About from the web explorer", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const files = page.getByRole("navigation", { name: explorer });
      const targets = ["cv-contact-title", "cv-vol-title", "cv-talks-title", "cv-about-title"];
      for (const [index, name] of extraFiles.entries()) {
        const fragment = `#${targets[index]}`;
        const link = files.getByRole("link", { name, exact: true });
        await expect(link).toHaveAttribute("href", fragment);
        await link.press("Enter");
        await expect(page).toHaveURL(new RegExp(`${fragment}$`));
        const heading = page.locator(fragment);
        await expect(heading).toBeFocused();
        await expect(heading).toBeInViewport();
      }
      await page.emulateMedia({ media: "print" });
      await expect(files.getByRole("link")).toHaveCount(6);
    });

    test("uses the same job and project descriptions on the CV and home page", async ({ page }) => {
      const job = page
        .locator(".entry-row")
        .filter({ has: page.getByRole("heading", { name: "Avantio", exact: true }) });
      const project = page
        .locator(".cv-entry-list .entry-row")
        .filter({ has: page.getByRole("heading", { name: "fjp.es", exact: true }) });
      const jobDescription = await job.locator(".entry-row__desc").innerText();
      const projectDescription = await project.locator(".entry-row__desc").innerText();
      expect(jobDescription).not.toBe("");
      expect(projectDescription).not.toBe("");

      const response = await page.goto(`/${lang}/`);
      expect(response?.status()).toBe(200);
      await expect(page.getByText(projectDescription, { exact: true })).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(page.getByText(jobDescription, { exact: true })).toBeVisible();
      await expect(page.getByText(projectDescription, { exact: true })).toBeVisible();
    });

    test("fills the entire screen on desktop, tablet and mobile", async ({ page }) => {
      for (const viewport of [DESKTOP_VIEWPORT, TABLET_VIEWPORT, MOBILE_VIEWPORT]) {
        await page.setViewportSize(viewport);
        // The consent notice sits above the card in flow; together they fill
        // the viewport exactly and the document does not scroll.
        const card = (await page.locator(".cv__card").boundingBox())!;
        expect(card.x).toBe(0);
        expect(card.width).toBe(viewport.width);
        expect(card.y + card.height).toBe(viewport.height);
        const viewportScrollSize = await page.evaluate(() => ({
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
        }));
        expect(viewportScrollSize).toEqual(viewport);
      }
    });

    test("keeps About, volunteering and talks inside the buffer above the closing statusline", async ({ page }) => {
      const appendix = page.locator(".cv__buffer .cv__appendix");
      const statusline = page.locator(".editor-statusline");
      await expect(appendix.getByRole("heading", { name: about, exact: true, level: 2 })).toBeVisible();
      await expect(appendix.getByRole("heading", { level: 2 })).toHaveCount(3);
      await expect(appendix.locator(".cv__about")).toBeVisible();
      await expect(page.locator("astro-dev-toolbar")).toBeHidden();
      const contentBox = await page.locator(".cv__buffer").boundingBox();
      const statusBox = await statusline.boundingBox();
      const editorBox = await page.locator(".cv__card").boundingBox();
      expect(contentBox!.y + contentBox!.height).toBeLessThanOrEqual(statusBox!.y);
      expect(statusBox!.y + statusBox!.height).toBe(editorBox!.y + editorBox!.height);

      await page.emulateMedia({ media: "print" });
      await expect(appendix).toBeHidden();
    });

    test("places volunteering and talks above a divider before About", async ({ page }) => {
      const appendix = page.locator(".cv__appendix");
      const headingIds = await appendix
        .getByRole("heading", { level: 2 })
        .evaluateAll((headings) => headings.map((heading) => heading.id));
      expect(headingIds).toEqual(["cv-vol-title", "cv-talks-title", "cv-about-title"]);
      const aboutSection = appendix.getByRole("region", { name: about, exact: true });
      await expect(aboutSection).toHaveCSS("border-top-style", "solid");
    });

    test("shows the full About section across the buffer without a disclosure", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const appendix = page.locator(".cv__appendix");
      const aboutText = appendix.locator(".cv__about");
      await expect(aboutText).toBeVisible();
      await expect(appendix.locator("details, summary")).toHaveCount(0);
      const [appendixBox, aboutBox] = await Promise.all([appendix.boundingBox(), aboutText.boundingBox()]);
      expect(aboutBox?.x).toBe(appendixBox?.x);
      expect(aboutBox?.width).toBe(appendixBox?.width);
      await expect(page.locator(".cv-header__profile")).toBeHidden();
    });

    test("styles the web-only sections like the other Markdown sections", async ({ page }) => {
      const projectTitle = page.locator("#cv-projects-title");
      const typography = (title: typeof projectTitle): Promise<string[]> =>
        title.evaluate((element) => {
          const { color, fontSize, fontWeight } = getComputedStyle(element);
          return [color, fontSize, fontWeight];
        });
      const sectionStyle = await typography(projectTitle);
      for (const id of ["cv-about-title", "cv-vol-title", "cv-talks-title"]) {
        const title = page.locator(`#${id}`);
        expect(await typography(title)).toEqual(sectionStyle);
        await expect(title.locator('[aria-hidden="true"]')).toHaveText("##");
      }
    });

    test("switches the language from the statusline and keeps the open buffer", async ({ page }) => {
      const other = lang === "es" ? "en" : "es";
      const otherFile = other === "en" ? "experience.md" : "experiencia.md";
      const toggle = page.locator(".editor-statusline__folio--switch");
      await expect(toggle).toHaveText(other.toUpperCase());
      await expect(toggle).toHaveAttribute("href", `/${other}/cv/`);
      await expect(toggle).toHaveAccessibleName(switchLabel);
      const centering = await page.evaluate(() => {
        const bar = document.querySelector(".editor-statusline")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(".editor-statusline__folio--switch")!);
        const text = range.getBoundingClientRect();
        return Math.abs((bar.top + bar.bottom) / 2 - (text.top + text.bottom) / 2);
      });
      expect(centering).toBeLessThanOrEqual(1);

      await page.locator(".editor-toolbar__tab--detail").press("Enter");
      await expect(toggle).toHaveAttribute("href", `/${other}/cv/#cv-experience-buffer`);
      await toggle.click();
      await expect(page).toHaveURL(new RegExp(`/${other}/cv/#cv-experience-buffer$`));
      await expect(page.locator(".editor-statusline__status-file:visible")).toHaveText(otherFile);
      await expect(page.locator(".editor-statusline__folio--switch")).toHaveText(lang.toUpperCase());
    });

    test("publishes canonical, reciprocal hreflang and social metadata while staying noindex", async ({ page }) => {
      const other = lang === "es" ? "en" : "es";
      const head = await page.evaluate(() => ({
        robots: document.querySelector('meta[name="robots"]')?.getAttribute("content"),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
          link.getAttribute("hreflang"),
          link.getAttribute("href"),
        ]),
        openGraph: ["og:type", "og:url", "og:title", "og:description", "og:locale", "og:image"].map((property) =>
          document.querySelector(`meta[property="${property}"]`)?.getAttribute("content"),
        ),
        twitter: ["card", "site", "title", "description", "image"].map((name) =>
          document.querySelector(`meta[name="twitter:${name}"]`)?.getAttribute("content"),
        ),
      }));
      expect(head.robots).toBe("noindex, follow");
      expect(head.canonical).toBe(`https://fjp.es/${lang}/cv/`);
      expect(head.alternates).toEqual([
        [lang, `https://fjp.es/${lang}/cv/`],
        [other, `https://fjp.es/${other}/cv/`],
      ]);
      expect(head.openGraph).toEqual([
        "website",
        `https://fjp.es/${lang}/cv/`,
        cvTitle,
        head.openGraph[3],
        lang === "es" ? "es_ES" : "en_US",
        "https://fjp.es/images/defaults/post-default.jpg",
      ]);
      expect(head.openGraph[3]).not.toBe("");
      expect(head.twitter).toEqual([
        "summary_large_image",
        "@fjpalacios",
        cvTitle,
        head.openGraph[3],
        "https://fjp.es/images/defaults/post-default.jpg",
      ]);
    });

    test("removes only the skills divider when the explorer is hidden on screen", async ({ page }) => {
      const sidebar = page.locator(".cv__sidebar");
      const explorer = page.locator(".editor-explorer");
      const skills = page.locator("#cv-skills-title").locator("xpath=..");
      const education = page.locator("#cv-edu-title").locator("xpath=..");
      const contact = page.locator("#cv-contact-title").locator("xpath=..");
      const border = (section: typeof skills): Promise<string> =>
        section.evaluate((element) => getComputedStyle(element).borderBlockStartWidth);

      for (const width of [320, 767, 768]) {
        await page.setViewportSize({ width, height: 800 });
        const explorerVisible = width >= 768;
        if (explorerVisible) await expect(explorer).toBeVisible();
        else await expect(explorer).toBeHidden();
        await expect(sidebar).toHaveCSS("border-block-start-width", explorerVisible ? "0px" : "1px");
        expect(await border(skills)).toBe(explorerVisible ? "1px" : "0px");
        expect(await border(education)).toBe("1px");
        expect(await border(contact)).toBe("1px");
      }

      await page.locator(".editor-toolbar__tab--detail").click();
      await page.setViewportSize({ width: 320, height: 800 });
      expect(await border(skills)).toBe("0px");
      expect(await border(education)).toBe("1px");
      expect(await border(contact)).toBe("1px");

      await page.emulateMedia({ media: "print" });
      expect(await border(skills)).toBe("1px");
      expect(await border(education)).toBe("1px");
      expect(await border(contact)).toBe("1px");
    });

    test("keeps the narrow CV statusline in one row with reachable controls", async ({ page }) => {
      await page.setViewportSize(MOBILE_VIEWPORT);
      const statusline = page.locator(".editor-statusline");
      const branch = statusline.locator(".editor-statusline__branch");
      const summaryFilename = statusline.locator(".editor-statusline__status-file--summary");
      const detailFilename = statusline.locator(".editor-statusline__status-file--detail");
      const visibleFilenames = statusline.locator(".editor-statusline__status-file:visible");
      const help = statusline.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help" });
      const language = statusline.locator(".editor-statusline__folio--switch");

      await expect(branch).toBeHidden();
      for (const control of [help, language]) {
        await expect(control).toBeVisible();
        const box = await control.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
      await expect(summaryFilename).toHaveText("cv.md");
      await expect(visibleFilenames).toHaveCount(1);
      await expect(visibleFilenames).toHaveText("cv.md");
      const geometry = await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".editor-statusline")!;
        const boxes = [
          ".editor-statusline__mode",
          ".editor-statusline__status-file--summary",
          ".editor-statusline__shortcut-help",
          ".editor-statusline__folio--switch",
        ].map((selector) => document.querySelector<HTMLElement>(selector)!.getBoundingClientRect());
        return {
          oneRow: boxes.every((box) => Math.abs(box.top - boxes[0].top) < 1),
          width: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          barWidth: bar.getBoundingClientRect().width,
          fontSize: getComputedStyle(bar).fontSize,
          filenameMinWidth: getComputedStyle(
            document.querySelector<HTMLElement>(".editor-statusline__status-file--summary")!,
          ).minWidth,
        };
      });
      expect(geometry.oneRow).toBe(true);
      expect(geometry.width).toBe(geometry.clientWidth);
      expect(geometry.barWidth).toBe(320);
      expect(geometry.fontSize).toBe("10px");
      expect(geometry.filenameMinWidth).toBe("0px");

      await page.locator(".editor-toolbar__tab--detail").press("Enter");
      await expect(summaryFilename).toBeHidden();
      await expect(detailFilename).toBeVisible();
      await expect(visibleFilenames).toHaveCount(1);
      await expect(visibleFilenames).toHaveText(experience);
      const detailFileBox = await detailFilename.boundingBox();
      expect(detailFileBox?.height).toBeGreaterThanOrEqual(44);
      expect(await detailFilename.evaluate((element) => getComputedStyle(element).minWidth)).toBe("0px");
      const filenameText = detailFilename.locator("span");
      const originalFilename = await filenameText.innerText();
      await filenameText.evaluate((element) => {
        element.textContent = "an-extremely-long-cv-filename-that-must-truncate.md";
      });
      const truncation = await filenameText.evaluate((element) => ({
        display: getComputedStyle(element).display,
        overflow: getComputedStyle(element).textOverflow,
        clipped: element.scrollWidth > element.clientWidth,
        width: element.clientWidth,
      }));
      expect(truncation.display).toBe("block");
      expect(truncation.overflow).toBe("ellipsis");
      expect(truncation.clipped).toBe(true);
      expect(truncation.width).toBeGreaterThan(0);
      await filenameText.evaluate((element, filename) => {
        element.textContent = filename;
      }, originalFilename);
      await page.addStyleTag({ content: ".editor-statusline, .editor-statusline * { font-size: 16px; }" });
      await expect(visibleFilenames).toHaveCount(1);
      await expect(visibleFilenames).toHaveText(experience);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await page.locator(".editor-toolbar__tab--buffer").press("Enter");
      await expect(detailFilename).toBeHidden();
      await expect(visibleFilenames).toHaveCount(1);
      await expect(visibleFilenames).toHaveText("cv.md");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await page.locator(".editor-toolbar__tab--detail").press("Enter");
      await expect(visibleFilenames).toHaveCount(1);
      await expect(visibleFilenames).toHaveText(experience);
      const statuslineRows = await statusline
        .locator(":scope > *:visible")
        .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
      expect(new Set(statuslineRows.map((top) => Math.round(top))).size).toBe(1);

      await help.focus();
      await expect(help).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await language.focus();
      await expect(language).toBeFocused();
      await language.press("Enter");
      await expect(page).toHaveURL(new RegExp(`/${lang === "es" ? "en" : "es"}/cv/#cv-experience-buffer$`));
    });

    test("removes only the compact filename separator in both screen themes", async ({ page }) => {
      for (const theme of ["dark", "light"] as const) {
        await page.goto(`/${lang}/cv/`);
        await page.evaluate((preference) => localStorage.setItem("theme", preference), theme);
        await page.reload();
        await page.setViewportSize(MOBILE_VIEWPORT);
        const status = page.locator(".editor-statusline");
        const filename = status.locator(".editor-statusline__status-file:visible");
        const borderStart = (locator: typeof filename): Promise<string> =>
          locator.evaluate((element) => getComputedStyle(element).borderInlineStartWidth);

        await expect(status.locator(".editor-statusline__branch")).toBeHidden();
        await expect(filename).toHaveCount(1);
        expect(await borderStart(filename)).toBe("0px");
        expect(await borderStart(status.locator(".editor-statusline__shortcut-help"))).toBe("1px");
        expect(await borderStart(status.locator(".editor-statusline__folio--switch"))).toBe("1px");

        await page.locator(".editor-toolbar__tab--detail").click();
        await expect(filename).toHaveCount(1);
        expect(await borderStart(filename)).toBe("0px");

        await page.setViewportSize(DESKTOP_VIEWPORT);
        await expect(status.locator(".editor-statusline__branch")).toBeVisible();
        expect(await borderStart(filename)).toBe("1px");
        expect(await borderStart(status.locator(".editor-statusline__shortcut-help"))).toBe("1px");
        expect(await borderStart(status.locator(".editor-statusline__folio--switch"))).toBe("1px");
      }
    });

    test("lays out only the four screen contacts in two even, accessible rows", async ({ page }) => {
      await page.setViewportSize(MOBILE_VIEWPORT);
      const address = page.locator(".cv__contact");
      const links = address.locator("a:visible");
      await expect(links).toHaveCount(4);
      await expect(links).toHaveText(["Valencia, ES", "GitHub", "LinkedIn", "X"], { useInnerText: true });
      const contacts = await links.evaluateAll((anchors) =>
        anchors.map((anchor) => {
          const rect = anchor.getBoundingClientRect();
          const style = getComputedStyle(anchor);
          return {
            text: (anchor as HTMLElement).innerText.trim(),
            name: anchor.getAttribute("aria-label"),
            href: (anchor as HTMLAnchorElement).getAttribute("href"),
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            fontSize: style.fontSize,
          };
        }),
      );
      expect(contacts.map(({ text }) => text)).toEqual(["Valencia, ES", "GitHub", "LinkedIn", "X"]);
      expect(contacts.map(({ name }) => name)).toEqual([
        `${lang === "es" ? "Ubicación" : "Location"}: Valencia, ES`,
        "GitHub: fjpalacios",
        "LinkedIn: fjpalacios",
        "X: fjpalacios",
      ]);
      expect(contacts.map(({ href }) => href)).toEqual([
        "https://osm.org/go/b_qODpV--",
        "https://github.com/fjpalacios",
        "https://www.linkedin.com/in/fjpalacios/",
        "https://x.com/fjpalacios",
      ]);
      expect(contacts.every(({ width, height }) => width >= 44 && height >= 44)).toBe(true);
      expect(contacts[0].y).toBe(contacts[1].y);
      expect(contacts[2].y).toBe(contacts[3].y);
      expect(contacts[1].x - (contacts[0].x + contacts[0].width)).toBeGreaterThanOrEqual(8);
      expect(contacts[2].y - (contacts[0].y + contacts[0].height)).toBeGreaterThanOrEqual(8);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      expect(contacts.every(({ fontSize }) => fontSize === "11px")).toBe(true);

      await page.addStyleTag({
        content: ".editor-statusline, .editor-statusline *, .cv__contact, .cv__contact a { font-size: 16px; }",
      });
      const enlarged = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        labels: Array.from(document.querySelectorAll<HTMLElement>(".editor-statusline, .cv__contact a"))
          .filter((element) => getComputedStyle(element).display !== "none")
          .map((element) => parseFloat(getComputedStyle(element).fontSize)),
      }));
      expect(enlarged.scrollWidth).toBe(enlarged.clientWidth);
      expect(enlarged.labels.every((size) => size >= 16)).toBe(true);
    });

    test("preserves full contact text on desktop and in print", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const links = page.locator(".cv__contact a:visible");
      await expect(links).toHaveText(["Valencia, ES", "GitHub: fjpalacios", "LinkedIn: fjpalacios", "X: fjpalacios"], {
        useInnerText: true,
      });
      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".cv__contact a:visible")).toHaveText(
        ["Valencia, ES", "javi@fjp.es", "671995762", "fjp.es", "GitHub: fjpalacios", "LinkedIn: fjpalacios"],
        { useInnerText: true },
      );
    });

    test("shows only the current language at the end of the statusline", async ({ page }) => {
      const folio = page.locator(".editor-statusline__folio--switch");
      await expect(folio).toBeVisible();
      await expect(folio).toHaveText(lang === "es" ? "EN" : "ES");
      await page.emulateMedia({ media: "print" });
      await expect(folio).toBeHidden();
      const printed = page.locator(".editor-statusline__folio:visible");
      await expect(printed).toHaveCount(1);
      await expect(printed).toHaveText(lang.toUpperCase());
    });

    test("keeps the editor chrome visible while the desktop panes scroll independently", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const sidebar = page.locator(".cv__sidebar");
      const buffer = page.locator(".cv__buffer");
      const header = page.locator(".editor-toolbar");
      const footer = page.locator(".editor-statusline");
      await expect(header).toBeInViewport();
      await expect(footer).toBeInViewport();
      const chrome = [await header.boundingBox(), await footer.boundingBox()];
      const scrollTop = (pane: typeof sidebar): Promise<number> => pane.evaluate((element) => element.scrollTop);

      await sidebar.hover({ position: { x: 10, y: 100 } });
      await page.mouse.wheel(0, 240);
      await expect.poll(() => scrollTop(sidebar)).toBeGreaterThan(0);
      const sidebarPosition = await scrollTop(sidebar);
      expect(await scrollTop(buffer)).toBe(0);
      await buffer.hover({ position: { x: 100, y: 100 } });
      await page.mouse.wheel(0, 240);
      await expect.poll(() => scrollTop(buffer)).toBeGreaterThan(0);
      expect(await scrollTop(sidebar)).toBe(sidebarPosition);
      expect([await header.boundingBox(), await footer.boundingBox()]).toEqual(chrome);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });

    test("uses h/l to focus a pane and j/k to scroll only that pane", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const sidebar = page.locator(".cv__sidebar");
      const buffer = page.locator(".cv__buffer");
      const scrollTop = (pane: typeof sidebar): Promise<number> => pane.evaluate((element) => element.scrollTop);
      await page.reload();
      await page.keyboard.press("l");
      await expect(buffer).toBeFocused();
      await page.keyboard.press("h");
      await expect(sidebar).toBeFocused();
      const paneLabel = page.locator(".editor-toolbar__pane-label");
      await expect(paneLabel).toHaveCSS("color", "rgb(239, 187, 53)");
      const files = page.getByRole("navigation", { name: explorer });
      const links = files.getByRole("link");
      await page.keyboard.press("j");
      await expect(links.nth(0)).toBeFocused();
      await page.keyboard.press("j");
      await expect(links.nth(1)).toBeFocused();
      await page.keyboard.press("k");
      await expect(links.nth(0)).toBeFocused();
      expect(await scrollTop(buffer)).toBe(0);
      await page.keyboard.press("k");
      await expect(links.nth(0)).toBeFocused();
      await page.keyboard.press("h");
      await expect(sidebar).toBeFocused();
      await page.keyboard.press("k");
      await expect(links.last()).toBeFocused();

      const beforeFallback = await scrollTop(sidebar);
      await page.evaluate(() => {
        const navigation = document.querySelector<HTMLElement>(".cv__sidebar nav")!;
        navigation.inert = true;
      });
      await page.keyboard.press("h");
      await expect(sidebar).toBeFocused();
      await page.keyboard.press("j");
      await expect.poll(() => scrollTop(sidebar)).toBe(beforeFallback + 64);
      expect(await scrollTop(buffer)).toBe(0);
      await page.keyboard.press("k");
      await expect.poll(() => scrollTop(sidebar)).toBe(beforeFallback);
      expect(await scrollTop(buffer)).toBe(0);
      expect(await page.evaluate(() => scrollY)).toBe(0);

      await page.keyboard.press("l");
      await expect(buffer).toBeFocused();
      await expect(paneLabel).not.toHaveCSS("color", "rgb(239, 187, 53)");
      await page.keyboard.press("j");
      await expect.poll(() => scrollTop(buffer)).toBeGreaterThan(0);
      expect(await scrollTop(sidebar)).toBe(0);
      await page.keyboard.press("k");
      await expect.poll(() => scrollTop(buffer)).toBe(0);
      await page.locator(".editor-toolbar__tab--buffer").focus();
      await page.keyboard.press("j");
      expect(await scrollTop(buffer)).toBe(0);
    });

    test("continues scrolling the focused CV explorer beyond its last file", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 800 });
      const sidebar = page.locator(".cv__sidebar");
      const buffer = page.locator(".cv__buffer");
      const links = page.getByRole("navigation", { name: explorer }).getByRole("link");
      const scrollTop = (): Promise<number> => sidebar.evaluate((element) => element.scrollTop);
      const waitForNextFrame = (): Promise<void> =>
        page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

      await page.keyboard.press("h");
      await expect(sidebar).toBeFocused();
      const maxScroll = await sidebar.evaluate((element) => element.scrollHeight - element.clientHeight);
      expect(maxScroll).toBeGreaterThan(0);
      for (let index = 0; index < (await links.count()); index++) {
        await page.keyboard.press("j");
        await expect(links.nth(index)).toBeFocused();
      }
      const finalLink = links.last();
      await expect(finalLink).toBeFocused();
      const beforeTail = await scrollTop();

      await page.keyboard.press("j");
      await expect.poll(scrollTop).toBeGreaterThan(beforeTail);
      await expect(finalLink).toBeFocused();
      expect(await buffer.evaluate((element) => element.scrollTop)).toBe(0);
      expect(await page.evaluate(() => scrollY)).toBe(0);

      while ((await scrollTop()) < maxScroll) {
        const previous = await scrollTop();
        await page.keyboard.press("j");
        await expect.poll(scrollTop).toBeGreaterThan(previous);
        await waitForNextFrame();
      }
      await expect.poll(scrollTop).toBe(maxScroll);
      await expect(finalLink).toBeFocused();
      await expect(page.locator("#cv-contact-title")).toBeInViewport();
      expect(await buffer.evaluate((element) => element.scrollTop)).toBe(0);
      expect(await page.evaluate(() => scrollY)).toBe(0);

      const atBottom = await scrollTop();
      await page.keyboard.press("k");
      await expect.poll(scrollTop).toBeLessThan(atBottom);
      expect(await buffer.evaluate((element) => element.scrollTop)).toBe(0);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });

    test("scrolls the buffer with j on load without requiring pane selection", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const sidebar = page.locator(".cv__sidebar");
      const buffer = page.locator(".cv__buffer");
      await expect(buffer).not.toBeFocused();
      await page.keyboard.press("j");
      await expect.poll(() => buffer.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      expect(await sidebar.evaluate((element) => element.scrollTop)).toBe(0);
      await expect(buffer).toBeFocused();
    });

    test("jumps to the bottom of the selected pane with uppercase G", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const sidebar = page.locator(".cv__sidebar");
      await page.keyboard.press("h");
      await page.keyboard.press("Shift+KeyG");
      await expect
        .poll(() =>
          sidebar.evaluate((element) => Math.abs(element.scrollHeight - element.clientHeight - element.scrollTop)),
        )
        .toBeLessThanOrEqual(1);
      expect(await page.locator(".cv__buffer").evaluate((element) => element.scrollTop)).toBe(0);
    });

    test("jumps to the top only after two consecutive lowercase g presses", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const buffer = page.locator(".cv__buffer");
      const scrollTop = (): Promise<number> => buffer.evaluate((element) => element.scrollTop);
      await page.keyboard.press("l");
      await page.keyboard.press("j");
      const first = await scrollTop();
      expect(first).toBeGreaterThan(0);
      await page.keyboard.press("g");
      expect(await scrollTop()).toBe(first);
      await page.keyboard.press("j");
      const second = await scrollTop();
      expect(second).toBeGreaterThan(first);
      await page.keyboard.press("g");
      expect(await scrollTop()).toBe(second);
      await page.keyboard.press("g");
      await expect.poll(scrollTop).toBe(0);
    });

    test("switches panes even when focus is outside the panels", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const sidebar = page.locator(".cv__sidebar");
      const buffer = page.locator(".cv__buffer");
      await page.locator(".editor-statusline__encoding").click();
      await expect(buffer).not.toBeFocused();
      await page.keyboard.press("h");
      await expect(sidebar).toBeFocused();
      await page.locator(".editor-toolbar__tab--buffer").focus();
      await page.keyboard.press("l");
      await expect(buffer).toBeFocused();
    });

    test("shows shortcut help on screen and removes it from print without shifting CV content", async ({ page }) => {
      await page.setViewportSize(MOBILE_VIEWPORT);
      const label = lang === "es" ? "?: Ayuda" : "?: Help";
      const dialogName = lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts";
      const closeName = lang === "es" ? "Cerrar" : "Close";
      const statusline = page.getByRole("contentinfo");
      const help = statusline.getByRole("button", { name: label, exact: true });
      await expect(page.getByRole("button", { name: lang === "es" ? "Cambia tema" : "Switch Theme" })).toBeVisible();
      await expect(help).toHaveCount(1);
      await expect(statusline.getByRole("button", { name: /Atajos de teclado|Keyboard shortcuts/ })).toHaveCount(0);
      const padding = await help.evaluate((button) => {
        const style = getComputedStyle(button);
        return [parseFloat(style.paddingInlineStart), parseFloat(style.paddingInlineEnd)];
      });
      expect(padding[0]).toBeGreaterThanOrEqual(8);
      expect(padding[1]).toBeGreaterThanOrEqual(8);
      expect((await help.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(MOBILE_VIEWPORT.width);
      const dialog = page.getByRole("dialog", { name: dialogName });
      await help.click();
      const toggle = dialog.locator(".editor-statusline__shortcuts");
      await expect(toggle).toBeVisible();
      expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(dialog).toBeVisible();
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await page.setViewportSize(DESKTOP_VIEWPORT);
      await page.emulateMedia({ media: "print" });
      await expect(dialog).toBeHidden();
      const printBefore = await page.locator(".cv__buffer").boundingBox();
      await page.emulateMedia({ media: "screen" });
      await help.click();
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: closeName })).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(dialog).toBeHidden();
      await expect(help).toBeHidden();
      await expect(page.locator("#theme-toggle")).toBeHidden();
      expect(await page.locator(".cv__buffer").boundingBox()).toEqual(printBefore);
      await page.emulateMedia({ media: "screen" });
      await expect(help).toBeVisible();
    });

    test("does not switch buffers with gb while preserving direct tab navigation", async ({ page }) => {
      const filename = page.locator(".editor-statusline__status-file:visible");
      const summaryUrl = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("b");
      await expect(page).toHaveURL(summaryUrl);
      await expect(filename).toHaveText("cv.md");

      await page.locator(".editor-toolbar__tab--detail").press("Enter");
      await expect(page).toHaveURL(/#cv-experience-buffer$/);
      await expect(page.locator("#cv-experience-buffer")).toBeFocused();
      await expect(filename).toHaveText(experience);
    });

    test("lists implemented shortcuts in help and lets keyboard users turn them off", async ({ page }) => {
      const shortcuts = page.locator("button.editor-statusline__shortcuts");
      const help = page.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help", exact: true });
      await help.click();
      const dialog = page.getByRole("dialog", { name: lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts" });
      await expect(dialog.locator("kbd")).toHaveText([
        "h/l",
        "H/L",
        "j/k",
        "G/gg",
        "gt / gT",
        "g + 1–9",
        lang === "es" ? "Espacio/Mayús+Espacio" : "Space/Shift+Space",
        "Ctrl/Cmd-K",
        lang === "es" ? ":sección" : ":section",
        "?",
        "Esc",
      ]);
      await expect(shortcuts).toHaveAccessibleName(
        `${lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts"} [ ON ]`,
      );
      await expect(shortcuts).toHaveAttribute("aria-pressed", "true");
      await expect(shortcuts).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(help).toBeFocused();
      await page.keyboard.press("h");
      await expect(page.locator(".cv__sidebar")).toBeFocused();
      await page.keyboard.press("j");
      await expect(page.locator(".cv__sidebar a").first()).toBeFocused();

      await help.click();
      await expect(dialog).toBeVisible();
      await expect(shortcuts).toHaveAttribute("aria-pressed", "true");
      await shortcuts.click();
      await expect(shortcuts).toHaveAttribute("aria-pressed", "false");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(help).toBeFocused();
      await page.keyboard.press("Shift+Slash");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("h");
      await expect(help).toBeFocused();
      await page.keyboard.press("j");
      await expect(help).toBeFocused();
      const url = page.url();
      await page.keyboard.press("g");
      await page.keyboard.press("b");
      expect(page.url()).toBe(url);

      await help.click();
      await expect(dialog).toBeVisible();
      await shortcuts.press("Enter");
      await expect(shortcuts).toHaveAttribute("aria-pressed", "true");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await page.keyboard.press("h");
      await expect(page.locator(".cv__sidebar")).toBeFocused();
    });

    test("does not steal focus from a pane selected after closing shortcut help", async ({ page }) => {
      const help = page.getByRole("button", { name: lang === "es" ? "?: Ayuda" : "?: Help", exact: true });
      await help.click();
      const dialog = page.getByRole("dialog", { name: lang === "es" ? "Atajos de teclado" : "Keyboard shortcuts" });
      await expect(dialog).toBeVisible();

      const focusAfterCloseAndShortcut = await page.evaluate(async () => {
        const dialog = document.querySelector<HTMLDialogElement>(".editor-statusline__shortcut-dialog")!;
        const sidebar = document.querySelector<HTMLElement>(".cv__sidebar")!;
        const closeEvent = new Promise<void>((resolve) =>
          dialog.addEventListener("close", () => resolve(), { once: true }),
        );
        dialog.close();
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", { key: "h", bubbles: true, cancelable: true }),
        );
        const immediatelyFocusedPane = document.activeElement === sidebar;
        await closeEvent;
        return { immediatelyFocusedPane, remainsFocusedOnPane: document.activeElement === sidebar };
      });

      expect(focusAfterCloseAndShortcut).toEqual({ immediatelyFocusedPane: true, remainsFocusedOnPane: true });
    });

    test("switches panes after following an explorer link", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      const experienceLink = page.getByRole("navigation", { name: explorer }).getByRole("link", { name: experience });
      await experienceLink.press("Enter");
      await expect(page.locator("#cv-experience-buffer")).toBeFocused();
      await page.keyboard.press("h");
      await expect(page.locator(".cv__sidebar")).toBeFocused();
      await page.keyboard.press("l");
      await expect(page.locator(".cv__buffer")).toBeFocused();
      await expect(page).toHaveURL(/#cv-experience-buffer$/);
    });

    test("keeps the header and statusline visible around one mobile scroll area", async ({ page }) => {
      await page.setViewportSize(MOBILE_VIEWPORT);
      const header = page.locator(".editor-toolbar");
      const footer = page.locator(".editor-statusline");
      const workspace = page.locator(".cv__workspace");
      const tabs = header.locator(".editor-toolbar__tabs");
      await expect(header).toBeInViewport();
      const headerHeight = await header.evaluate((element) => element.getBoundingClientRect().height);
      expect(headerHeight).toBeGreaterThanOrEqual(44);
      expect(headerHeight).toBeLessThanOrEqual(45);
      const actions = header.locator(".editor-toolbar__actions > .editor-toolbar__action");
      await expect(actions).toHaveCount(3);
      for (const action of await actions.all()) {
        await expect(action).toBeVisible();
        expect((await action.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      const bufferTabs = tabs.getByRole("link");
      await expect(bufferTabs).toHaveCount(lang === "es" ? 5 : 4);
      for (const tab of await bufferTabs.all()) {
        await tab.focus();
        await expect(tab).toBeInViewport();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(MOBILE_VIEWPORT.width);
      await expect(footer).toBeInViewport();
      await workspace.hover({ position: { x: 100, y: 100 } });
      await page.mouse.wheel(0, 300);
      await expect.poll(() => workspace.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expect(header).toBeInViewport();
      await expect(footer).toBeInViewport();
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });

    test("keeps functional editor chrome text dark in print for either screen preference", async ({ page }) => {
      for (const theme of ["dark", "light"] as const) {
        await page.goto(`/${lang}/cv/`);
        await page.evaluate((preference) => localStorage.setItem("theme", preference), theme);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await page.emulateMedia({ media: "print" });

        for (const selector of [
          ".editor-toolbar__pane-label",
          ".editor-statusline__status-file--summary",
          ".editor-statusline__encoding",
        ]) {
          await expect(page.locator(selector)).toBeVisible();
          await expect(page.locator(selector)).toHaveCSS("color", "rgb(26, 26, 46)");
        }
      }
    });

    test("matches home hover styling for sidebar contacts while preserving links in print", async ({ page }) => {
      await page.setViewportSize(DESKTOP_VIEWPORT);
      for (const theme of ["dark", "light"] as const) {
        await page.evaluate((preference) => localStorage.setItem("theme", preference), theme);
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

        const contacts = page.locator(".cv__contact a:visible");
        const contact = contacts.first();
        const file = page
          .getByRole("navigation", { name: explorer })
          .getByRole("link", { name: experience, exact: true });
        const style = (link: typeof contact) =>
          link.evaluate((element) => {
            const computed = getComputedStyle(element);
            return {
              color: computed.color,
              backgroundColor: computed.backgroundColor,
              decoration: computed.textDecorationLine,
            };
          });

        const fileBase = await style(file);
        await file.hover();
        const fileHover = await style(file);
        const contactBase = await style(contact);
        await contact.hover();
        const contactHover = await style(contact);
        expect.soft(contactBase.decoration, `${lang} ${theme} contact has no resting underline`).toBe("none");
        expect
          .soft(contactBase.backgroundColor, `${lang} ${theme} contact has no resting tint`)
          .toBe(fileBase.backgroundColor);
        expect.soft(contactHover, `${lang} ${theme} contact shares file hover styling`).toEqual(fileHover);
        expect.soft(contactHover.decoration).toBe("none");

        await page.mouse.move(0, 0);
        await contact.focus();
        await expect(contact).toBeFocused();
        const focus = await contact.evaluate((element) => {
          const computed = getComputedStyle(element);
          return { outlineStyle: computed.outlineStyle, outlineWidth: computed.outlineWidth };
        });
        expect.soft(focus.outlineStyle, `${lang} ${theme} contact has visible keyboard focus`).not.toBe("none");
        expect.soft(focus.outlineWidth).not.toBe("0px");

        await page.emulateMedia({ media: "print" });
        const printedContact = await style(contact);
        expect
          .soft(printedContact.decoration, `${lang} ${theme} printed contact remains identifiable as a link`)
          .toBe("underline");
        expect
          .soft(printedContact.backgroundColor, `${lang} ${theme} printed contact has no screen tint`)
          .toBe("rgba(0, 0, 0, 0)");
        await page.emulateMedia({ media: "screen" });
      }
    });

    test("shows only location and social links on screen while retaining six links in A4 print", async ({ page }) => {
      const links = page.locator(".cv__contact a");
      const identify = (href: string): string => {
        if (href.startsWith("mailto:")) return "email";
        if (href.startsWith("tel:")) return "phone";
        return new URL(href).hostname;
      };
      const screenHrefs = await links.evaluateAll((anchors) =>
        anchors
          .filter((anchor) => anchor.getClientRects().length > 0)
          .map((anchor) => (anchor as HTMLAnchorElement).href),
      );
      expect.soft(screenHrefs.map(identify)).toEqual(["osm.org", "github.com", "www.linkedin.com", "x.com"]);

      await page.emulateMedia({ media: "print" });
      const printHrefs = await links.evaluateAll((anchors) =>
        anchors
          .filter((anchor) => anchor.getClientRects().length > 0)
          .map((anchor) => (anchor as HTMLAnchorElement).href),
      );
      expect
        .soft(printHrefs.map(identify))
        .toEqual(["osm.org", "email", "phone", "fjp.es", "github.com", "www.linkedin.com"]);
    });

    test("prints a light, full-bleed A4 editor with one page of text", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "PDF export is a Chromium Playwright capability");
      const card = page.locator(".cv__card");
      const screenBackground = await card.evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(screenBackground).toBe("rgb(26, 26, 46)");

      await page.locator(".editor-toolbar__tabs").getByRole("link", { name: experience, exact: true }).press("Enter");
      const buffer = page.locator(".cv__buffer");
      await buffer.focus();
      await page.emulateMedia({ media: "print" });
      await expect(page.locator("#cv-experience-buffer")).toBeHidden();
      await expect(page.locator(".editor-statusline__status-file:visible")).toHaveText("cv.md");
      await page.evaluate(() => document.fonts.ready);
      await expect(buffer).toHaveCSS("outline-style", "none");
      await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)");
      const tab = page.locator(".editor-toolbar__tab--buffer");
      await expect(tab).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(tab).toHaveCSS("color", "rgb(26, 26, 46)");
      await expect(page.locator(".editor-statusline__mode")).toHaveText("NORMAL");
      await expect(page.locator(".cv-header__profile")).toBeVisible();
      await expect(page.locator(".cv-header__profile")).toHaveText(profile);
      await expect(page.locator(".cv-experience .entry-row__name-meta").first()).toContainText(ustLocation);
      await expect(page.locator(".cv-experience .entry-row__meta").first()).toHaveText(glueMeta);
      const printGaps = await page.evaluate(() => {
        const rows = [...document.querySelectorAll(".cv-experience .entry-row")].slice(0, 6);
        const header = (row: Element) =>
          row.querySelector(":scope > .entry-row__content > .entry-row__header")!.getBoundingClientRect();
        const stack = (row: Element) =>
          row.querySelector(":scope > .entry-row__content > .entry-row__stack")!.getBoundingClientRect();
        const statusline = document.querySelector(".editor-statusline")!.getBoundingClientRect();
        return {
          gaps: [
            header(rows[1]).top - header(rows[0]).bottom,
            header(rows[2]).top - stack(rows[1]).bottom,
            header(rows[3]).top - stack(rows[2]).bottom,
            header(rows[4]).top - stack(rows[3]).bottom,
            header(rows[5]).top - stack(rows[4]).bottom,
          ],
          statuslineBottom: statusline.bottom,
        };
      });
      for (const gap of printGaps.gaps) expect(Math.abs(gap - 17)).toBeLessThanOrEqual(1);
      // The statusline footer ends flush with the A4 page edge.
      expect(Math.abs(printGaps.statuslineBottom - A4_HEIGHT_PX)).toBeLessThanOrEqual(1);
      await expect(page.locator("#cv-about-title")).toBeHidden();
      await expect(page.getByRole("heading", { level: 3, name: "Avantio" })).toBeVisible();
      await expect(page.getByText("sargantanacode.es", { exact: true })).toBeVisible();
      await expect(page.locator(".cv__print-stripe")).toHaveCount(0);
      const evidence = await card.evaluate((element, font) => {
        const pageRule = Array.from(document.styleSheets)
          .flatMap((sheet) => Array.from(sheet.cssRules))
          .find((rule): rule is CSSPageRule => rule instanceof CSSPageRule);
        return {
          width: element.getBoundingClientRect().width,
          height: element.getBoundingClientRect().height,
          fontFamily: getComputedStyle(element).fontFamily,
          loaded: Array.from(document.fonts).some((face) => face.family === font && face.status === "loaded"),
          margin: pageRule?.style.margin,
        };
      }, FONT);
      expect(Math.round(evidence.width)).toBe(A4_WIDTH_PX);
      expect(evidence.height).toBeLessThanOrEqual(A4_HEIGHT_PX + 1);
      expect(evidence.margin).toBe("0px");
      expect(evidence.fontFamily).toContain(FONT);
      expect(evidence.loaded).toBe(true);

      // The sheet budget is the real content: both UST roles spend
      // the headroom a hypothetical fifth job used to fit in.
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
      expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    });
  });
}
