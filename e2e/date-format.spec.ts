import { expect, test } from "./fixtures";

const locales = [
  {
    lang: "es",
    home: "/es/",
    privacy: "/es/privacidad/",
    posts: "/es/publicaciones/",
    locale: "es-ES",
  },
  { lang: "en", home: "/en/", privacy: "/en/privacy/", posts: "/en/posts/", locale: "en-US" },
];

for (const { lang, home, privacy, posts, locale } of locales) {
  test(`${lang} public dates use localized normal formatting`, async ({ page }) => {
    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") browserErrors.push(message.text());
    });
    await page.goto(home);
    const homeDates = page.locator(".entry-row__dates time");
    await expect(homeDates.first()).toBeVisible();
    for (const time of await homeDates.all()) {
      const datetime = await time.getAttribute("datetime");
      expect(datetime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await expect(time).toHaveText(
        new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(new Date(`${datetime}T00:00:00Z`)),
      );
    }

    await page.goto(privacy);
    const privacyDate = page.locator(".editor-publication-article__frontmatter time");
    await expect(privacyDate).toBeVisible();
    const datetime = await privacyDate.getAttribute("datetime");
    expect(datetime).toBe("2026-03-02");
    await expect(privacyDate).toHaveAttribute("datetime", datetime!);
    await expect(privacyDate).toHaveAttribute(
      "aria-label",
      new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(`${datetime}T00:00:00Z`)),
    );
    await expect(privacyDate).toHaveText(
      new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(`${datetime}T00:00:00Z`)),
    );

    await page.goto(posts);
    const postDates = page.locator(".publication-row__date");
    await expect(postDates.first()).toBeVisible();
    for (const time of await postDates.all()) {
      const iso = await time.getAttribute("datetime");
      expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await expect(time).toHaveText(
        new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(new Date(`${iso}T00:00:00Z`)),
      );
    }

    expect(browserErrors).toEqual([]);
  });
}
