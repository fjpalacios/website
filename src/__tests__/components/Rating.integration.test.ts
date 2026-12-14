// Rendered-behavior tests for the Rating component.
// Runs with `vitest.astro.config.ts` (the Astro container seam), not the plain unit config.

import Rating from "@components/Rating.astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type RatingSize = "xs" | "sm" | "md" | "lg" | "xl";

// Type alias, not interface: TS grants the implicit index signature AstroContainer's `props` requires.
type RatingProps = {
  score: number | "fav";
  lang: "es" | "en";
  showText?: boolean;
  size?: RatingSize;
};

let container: Awaited<ReturnType<typeof AstroContainer.create>>;
const windows: Window[] = [];

beforeAll(async (): Promise<void> => {
  container = await AstroContainer.create();
});

afterAll((): void => {
  for (const testWindow of windows) {
    testWindow.close();
  }
});

async function renderRating(props: RatingProps): Promise<Window> {
  const html = await container.renderToString(Rating, { props });
  const testWindow = new Window();
  testWindow.document.body.innerHTML = html;
  windows.push(testWindow);
  return testWindow;
}

describe("Rating rendered output", () => {
  it("exposes the numeric score as an accessible name and fills that many icons", async (): Promise<void> => {
    const { document } = await renderRating({ score: 3, lang: "en" });
    const rating = document.querySelector(".rating");

    expect(rating?.getAttribute("role")).toBe("img");
    expect(rating?.getAttribute("aria-label")).toBe("Rated 3 out of 5 stars");
    expect(document.querySelectorAll(".rating__stars svg")).toHaveLength(5);
    expect(document.querySelectorAll(".rating__icon--filled")).toHaveLength(3);
    expect(document.querySelectorAll(".rating__icon--empty")).toHaveLength(2);
  });

  it("fills no icons at the zero boundary and all five at the maximum", async (): Promise<void> => {
    const zero = await renderRating({ score: 0, lang: "en" });

    expect(zero.document.querySelector(".rating")?.getAttribute("aria-label")).toBe("Rated 0 out of 5 stars");
    expect(zero.document.querySelectorAll(".rating__icon--filled")).toHaveLength(0);
    expect(zero.document.querySelectorAll(".rating__icon--empty")).toHaveLength(5);

    const max = await renderRating({ score: 5, lang: "en" });

    expect(max.document.querySelector(".rating")?.getAttribute("aria-label")).toBe("Rated 5 out of 5 stars");
    expect(max.document.querySelectorAll(".rating__icon--filled")).toHaveLength(5);
    expect(max.document.querySelectorAll(".rating__icon--empty")).toHaveLength(0);
  });

  it("renders star icons and passes the filled state down to the SVG paint attributes", async (): Promise<void> => {
    const { document } = await renderRating({ score: 2, lang: "en" });

    expect(document.querySelector(".rating__stars svg polygon")).not.toBeNull();
    expect(document.querySelector(".rating__icon--filled")?.getAttribute("fill")).toBe("currentColor");
    expect(document.querySelector(".rating__icon--empty")?.getAttribute("fill")).toBe("none");
  });

  it("renders five filled heart icons for a favorite score", async (): Promise<void> => {
    const { document } = await renderRating({ score: "fav", lang: "en" });

    const rating = document.querySelector(".rating");

    expect(rating?.classList.contains("rating--favorite")).toBe(true);
    expect(rating?.getAttribute("aria-label")).toBe("Rated as favorite");
    expect(document.querySelector(".rating__stars svg polygon")).toBeNull();
    expect(document.querySelectorAll(".rating__stars svg path")).toHaveLength(5);
    expect(document.querySelectorAll(".rating__icon--filled")).toHaveLength(5);
  });

  it("hides the decorative icons from assistive technology", async (): Promise<void> => {
    const { document } = await renderRating({ score: 4, lang: "en" });

    expect(document.querySelectorAll('.rating__stars svg[aria-hidden="true"]')).toHaveLength(5);
  });

  it("omits the score text by default and renders it when showText is set", async (): Promise<void> => {
    const withoutText = await renderRating({ score: 3, lang: "en" });
    expect(withoutText.document.querySelector(".rating__text")).toBeNull();

    const withText = await renderRating({ score: 3, lang: "en", showText: true });
    expect(withText.document.querySelector(".rating__text")?.textContent?.trim()).toBe("3/5");

    const favoriteText = await renderRating({ score: "fav", lang: "en", showText: true });
    expect(favoriteText.document.querySelector(".rating__text")?.textContent?.trim()).toBe("Favorite");
  });

  it("applies the md size modifier by default and the requested one otherwise", async (): Promise<void> => {
    const defaultSize = await renderRating({ score: 3, lang: "en" });
    expect(defaultSize.document.querySelector(".rating")?.classList.contains("rating--md")).toBe(true);

    const extraLarge = await renderRating({ score: 3, lang: "en", size: "xl" });
    expect(extraLarge.document.querySelector(".rating")?.classList.contains("rating--xl")).toBe(true);
    expect(extraLarge.document.querySelector(".rating")?.classList.contains("rating--md")).toBe(false);
  });

  it("renders Spanish accessible names and text from the locale files", async (): Promise<void> => {
    const numeric = await renderRating({ score: 4, lang: "es" });

    expect(numeric.document.querySelector(".rating")?.getAttribute("aria-label")).toBe("Puntuación 4 de 5 estrellas");

    const favorite = await renderRating({ score: "fav", lang: "es", showText: true });

    expect(favorite.document.querySelector(".rating")?.getAttribute("aria-label")).toBe("Marcado como favorito");
    expect(favorite.document.querySelector(".rating__text")?.textContent?.trim()).toBe("Favorito");
  });
});
