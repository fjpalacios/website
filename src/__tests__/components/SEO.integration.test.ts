// Rendered-behavior tests for the SEO component.
// Runs with `vitest.astro.config.ts` (the Astro container seam), not the plain unit config.

import SEO from "@components/SEO.astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Type alias, not interface: TS grants the implicit index signature AstroContainer's `props` requires.
type SeoProps = {
  title: string;
  description: string;
  image?: string;
  type?: "website" | "article" | "book";
  lang: "es" | "en";
  translationSlug?: string;
  hasTargetContent?: boolean;
  schema?: Record<string, unknown>;
  currentPage?: number;
  totalPages?: number;
  basePath?: string;
};

const SITE_URL = "https://fjp.es";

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

async function renderSEO(props: SeoProps, path: string): Promise<Window> {
  const html = await container.renderToString(SEO, {
    props,
    request: new Request(`${SITE_URL}${path}`),
  });
  const testWindow = new Window();
  testWindow.document.head.innerHTML = html;
  windows.push(testWindow);
  return testWindow;
}

function headContent(testWindow: Window, selector: string): string | null {
  return testWindow.document.head.querySelector(selector)?.getAttribute("content") ?? null;
}

function headHref(testWindow: Window, selector: string): string | null {
  return testWindow.document.head.querySelector(selector)?.getAttribute("href") ?? null;
}

function jsonLdSchema(testWindow: Window): unknown {
  const script = testWindow.document.head.querySelector('script[type="application/ld+json"]');

  expect(script).not.toBeNull();

  return JSON.parse(script?.textContent ?? "");
}

const baseProps: SeoProps = {
  title: "Sobre mí",
  description: "Página personal",
  lang: "es",
};

describe("SEO rendered output", () => {
  it("renders the Open Graph and Twitter tags from its props", async (): Promise<void> => {
    const testWindow = await renderSEO(baseProps, "/es/acerca-de/");

    expect(headContent(testWindow, 'meta[property="og:title"]')).toBe("Sobre mí");
    expect(headContent(testWindow, 'meta[property="og:description"]')).toBe("Página personal");
    expect(headContent(testWindow, 'meta[property="og:url"]')).toBe(`${SITE_URL}/es/acerca-de/`);
    expect(headContent(testWindow, 'meta[property="og:locale"]')).toBe("es_ES");
    expect(headContent(testWindow, 'meta[name="twitter:card"]')).toBe("summary_large_image");
    expect(headContent(testWindow, 'meta[name="twitter:site"]')).toBe("@fjpalacios");
    expect(headContent(testWindow, 'meta[name="twitter:title"]')).toBe("Sobre mí");
    expect(headContent(testWindow, 'meta[name="twitter:description"]')).toBe("Página personal");
  });

  it("defaults og:type to website and passes an explicit type through", async (): Promise<void> => {
    const defaulted = await renderSEO(baseProps, "/es/acerca-de/");

    expect(headContent(defaulted, 'meta[property="og:type"]')).toBe("website");

    const article = await renderSEO({ ...baseProps, type: "article" }, "/es/acerca-de/");

    expect(headContent(article, 'meta[property="og:type"]')).toBe("article");
    expect(headContent(article, 'meta[property="og:locale"]')).toBe("es_ES");
  });

  it("builds the canonical link from the requested path and site URL", async (): Promise<void> => {
    const spanish = await renderSEO(baseProps, "/es/acerca-de/");

    expect(headHref(spanish, 'link[rel="canonical"]')).toBe(`${SITE_URL}/es/acerca-de/`);

    const english = await renderSEO({ ...baseProps, lang: "en" }, "/en/about/");

    expect(headHref(english, 'link[rel="canonical"]')).toBe(`${SITE_URL}/en/about/`);
    expect(headContent(english, 'meta[property="og:locale"]')).toBe("en_US");
  });

  it("omits image tags when no image is provided", async (): Promise<void> => {
    const testWindow = await renderSEO(baseProps, "/es/acerca-de/");

    expect(testWindow.document.head.querySelector('meta[property="og:image"]')).toBeNull();
    expect(testWindow.document.head.querySelector('meta[name="twitter:image"]')).toBeNull();
  });

  it("makes relative image URLs absolute and keeps absolute URLs unchanged", async (): Promise<void> => {
    const relative = await renderSEO({ ...baseProps, image: "/images/cover.webp" }, "/es/acerca-de/");

    expect(headContent(relative, 'meta[property="og:image"]')).toBe(`${SITE_URL}/images/cover.webp`);
    expect(headContent(relative, 'meta[name="twitter:image"]')).toBe(`${SITE_URL}/images/cover.webp`);

    const absolute = await renderSEO({ ...baseProps, image: "https://cdn.example.com/cover.png" }, "/es/acerca-de/");

    expect(headContent(absolute, 'meta[property="og:image"]')).toBe("https://cdn.example.com/cover.png");
  });

  it("renders hreflang for the current and the alternate language of a static page", async (): Promise<void> => {
    const testWindow = await renderSEO(baseProps, "/es/acerca-de/");

    expect(headHref(testWindow, 'link[rel="alternate"][hreflang="es"]')).toBe(`${SITE_URL}/es/acerca-de/`);
    expect(headHref(testWindow, 'link[rel="alternate"][hreflang="en"]')).toBe(`${SITE_URL}/en/about/`);
  });

  it("renders the alternate hreflang from translationSlug on a detail page", async (): Promise<void> => {
    const testWindow = await renderSEO(
      { ...baseProps, translationSlug: "the-runtime-you-already-have" },
      "/es/libros/x/",
    );

    expect(headHref(testWindow, 'link[rel="alternate"][hreflang="en"]')).toBe(
      `${SITE_URL}/en/books/the-runtime-you-already-have/`,
    );
  });

  it("suppresses hreflang on a detail page whose translation is missing", async (): Promise<void> => {
    const testWindow = await renderSEO({ ...baseProps, hasTargetContent: false }, "/es/libros/un-libro/");

    expect(testWindow.document.head.querySelectorAll('link[rel="alternate"]')).toHaveLength(0);
  });

  it("keeps hreflang on a list page even when hasTargetContent is false", async (): Promise<void> => {
    const testWindow = await renderSEO({ ...baseProps, hasTargetContent: false }, "/es/libros/");

    expect(headHref(testWindow, 'link[rel="alternate"][hreflang="en"]')).toBe(`${SITE_URL}/en/books/`);
  });

  it("renders rel=prev and rel=next for paginated pages using the localized page segment", async (): Promise<void> => {
    const testWindow = await renderSEO(
      { ...baseProps, currentPage: 3, totalPages: 5, basePath: "/es/libros" },
      "/es/libros/",
    );

    expect(headHref(testWindow, 'link[rel="prev"]')).toBe(`${SITE_URL}/es/libros/pagina/2/`);
    expect(headHref(testWindow, 'link[rel="next"]')).toBe(`${SITE_URL}/es/libros/pagina/4/`);
    expect(testWindow.document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it("links the second page's rel=prev to the unpaginated base URL", async (): Promise<void> => {
    const testWindow = await renderSEO(
      { ...baseProps, currentPage: 2, totalPages: 5, basePath: "/es/libros" },
      "/es/libros/",
    );

    expect(headHref(testWindow, 'link[rel="prev"]')).toBe(`${SITE_URL}/es/libros/`);
  });

  it("adds noindex,follow and omits rel=next on the last paginated page", async (): Promise<void> => {
    const testWindow = await renderSEO(
      { ...baseProps, currentPage: 6, totalPages: 6, basePath: "/es/libros" },
      "/es/libros/",
    );

    expect(headContent(testWindow, 'meta[name="robots"]')).toBe("noindex, follow");
    expect(headHref(testWindow, 'link[rel="prev"]')).toBe(`${SITE_URL}/es/libros/pagina/5/`);
    expect(testWindow.document.head.querySelector('link[rel="next"]')).toBeNull();
  });

  it("renders the default WebPage JSON-LD schema", async (): Promise<void> => {
    const testWindow = await renderSEO(baseProps, "/es/acerca-de/");

    expect(jsonLdSchema(testWindow)).toEqual({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Sobre mí",
      description: "Página personal",
      url: `${SITE_URL}/es/acerca-de/`,
      inLanguage: "es",
    });
  });

  it("renders a provided schema instead of the default one", async (): Promise<void> => {
    const schema = {
      "@context": "https://schema.org",
      "@type": "Book",
      name: "The Book",
    };
    const testWindow = await renderSEO({ ...baseProps, schema }, "/es/libros/x/");

    expect(jsonLdSchema(testWindow)).toEqual(schema);
  });
});
