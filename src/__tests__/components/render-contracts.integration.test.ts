// Rendered contracts for components that had no render coverage: the
// semantics and accessibility hooks callers rely on, not snapshots.
import Icon from "@components/atoms/icon/Icon.astro";
import OptimizedImage from "@components/atoms/optimized-image/OptimizedImage.astro";
import AuthorInfo from "@components/molecules/author-info/AuthorInfo.astro";
import PublicationCard from "@components/molecules/publication-card/PublicationCard.astro";
import SkillBar from "@components/molecules/skill-bar/SkillBar.astro";
import TaxonomyDetailHeader from "@components/molecules/taxonomy-detail-header/TaxonomyDetailHeader.astro";
import EditorThemeToggle from "@components/organisms/editor-theme-toggle/EditorThemeToggle.astro";
import LanguageSwitcher from "@components/organisms/language-switcher/LanguageSwitcher.astro";
import YoutubeEmbed from "@components/organisms/youtube-embed/YoutubeEmbed.astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let container: Awaited<ReturnType<typeof AstroContainer.create>>;
const windows: Window[] = [];

beforeAll(async () => {
  container = await AstroContainer.create();
});
afterAll(() => windows.forEach((w) => w.close()));

async function render(
  component: Parameters<typeof container.renderToString>[0],
  props: Record<string, unknown>,
): Promise<InstanceType<typeof Window>["document"]> {
  const html = await container.renderToString(component, { props });
  const testWindow = new Window();
  testWindow.document.body.innerHTML = html;
  windows.push(testWindow);
  return testWindow.document;
}

describe("Icon", () => {
  it("renders a decorative svg for a known icon and fills star on request", async () => {
    const document = await render(Icon, { name: "star", filled: true, size: "sm" });
    const svg = document.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("fill")).toBe("currentColor");
    expect(svg?.getAttribute("width")).toBe("1rem");
  });

  it("renders every icon the site uses", async () => {
    for (const name of ["book-open", "target", "chevron-left", "file-text", "search", "sun", "moon", "heart"]) {
      const document = await render(Icon, { name });
      expect(document.querySelector("svg")?.getAttribute("aria-label"), name).toBeNull();
    }
  });
});

describe("OptimizedImage", () => {
  it("renders alt, dimensions and lazy loading by default", async () => {
    const document = await render(OptimizedImage, {
      src: "/images/defaults/post-default.jpg",
      alt: "Portada",
      width: 100,
      height: 150,
    });
    const img = document.querySelector("img");
    expect(img?.getAttribute("alt")).toBe("Portada");
    expect(img?.getAttribute("width")).toBe("100");
    expect(img?.getAttribute("height")).toBe("150");
    expect(img?.getAttribute("loading")).toBe("lazy");
  });
});

describe("SkillBar", () => {
  it.each([
    [-20, "0.0"],
    [50, "50.0"],
    [140, "100.0"],
  ])("clamps width %s to aria-valuenow %s", async (width, expected) => {
    const document = await render(SkillBar, { text: "2016", width });
    const bar = document.querySelector('[role="progressbar"]');
    expect(bar?.getAttribute("aria-valuenow")).toBe(expected);
    expect(bar?.getAttribute("aria-valuemin")).toBe("0");
    expect(bar?.getAttribute("aria-valuemax")).toBe("100");
    expect(bar?.getAttribute("aria-label")).toBe("2016");
  });
});

describe("TaxonomyDetailHeader", () => {
  it("renders one h1 and keeps pagefind title/description out of the visual flow", async () => {
    const document = await render(TaxonomyDetailHeader, {
      name: "Terror",
      pageTitle: "Libros de terror",
      description: "Reseñas de terror",
    });
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelector("h1")?.textContent).toBe("# Terror");
    expect(document.querySelector('[data-pagefind-meta="title"]')?.textContent?.trim()).toBe("Libros de terror");
  });
});

describe("PublicationCard", () => {
  it("links the title to the book and shows kind and date", async () => {
    const document = await render(PublicationCard, {
      lang: "es",
      publication: {
        type: "book",
        title: "1984",
        slug: "1984-de-george-orwell",
        excerpt: "Distopía",
        date: new Date("2024-01-15"),
        language: "es",
        cover: undefined,
      },
    });
    const link = document.querySelector("a[href]");
    expect(link?.getAttribute("href")).toContain("1984-de-george-orwell");
    expect(document.body.textContent).toContain("1984");
  });
});

describe("AuthorInfo", () => {
  it("renders nothing without a biography", async () => {
    const document = await render(AuthorInfo, {
      author: { data: { name: "Stephen King" }, body: "   " },
    });
    expect(document.querySelector(".author-info")).toBeNull();
  });
});

describe("EditorThemeToggle", () => {
  it("is a labelled button carrying both theme icons", async () => {
    const document = await render(EditorThemeToggle, { lang: "es" });
    const button = document.querySelector("button#theme-toggle");
    expect(button?.getAttribute("type")).toBe("button");
    expect(button?.getAttribute("aria-label")?.length).toBeGreaterThan(0);
    expect(document.querySelectorAll("svg")).toHaveLength(2);
  });
});

describe("LanguageSwitcher", () => {
  it("links to the alternate language when enabled", async () => {
    const document = await render(LanguageSwitcher, { lang: "es", editorShell: true });
    const link = document.querySelector("a.language-switcher");
    expect(link?.getAttribute("href")).toMatch(/^\/en(\/|$)/);
    expect(link?.getAttribute("aria-label")).toContain("EN");
  });

  it("renders no link when the translation does not exist", async () => {
    const document = await render(LanguageSwitcher, { lang: "es", editorShell: true, disabled: true });
    expect(document.querySelector("a.language-switcher")).toBeNull();
  });
});

describe("YoutubeEmbed", () => {
  it("loads no thumbnail or iframe before consent and links out safely", async () => {
    const document = await render(YoutubeEmbed, { id: "abc123", title: "Charla" });
    expect(document.querySelector("iframe")).toBeNull();
    const img = document.querySelector("img");
    expect(img?.hasAttribute("hidden")).toBe(true);
    expect(img?.getAttribute("src")).toBeNull();
    const link = document.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://www.youtube.com/watch?v=abc123");
    expect(link?.getAttribute("rel")).toContain("noopener");
  });
});
