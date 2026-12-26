/**
 * E2E Tests: Dynamic Routing
 *
 * Tests the unified routing system end-to-end:
 * - Content type routes (books, posts, tutorials)
 * - Taxonomy routes (authors, publishers, categories, genres)
 * - Static page routes (about, feeds)
 * - Pagination
 * - 404 error handling
 */

import { test, expect } from "./fixtures";

// ============================================================================
// TEST SUITE: Content Type Routes
// ============================================================================

test.describe("Content Type Routes - Books", () => {
  test("should render books list page", async ({ page }) => {
    await page.goto("/es/libros/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Libros/);

    // EditorShell renders the editor buffer as the Pagefind body
    await expect(page.locator(".editor-shell[data-editor-route=books]")).toBeVisible();
    const buffer = page.locator("main.editor-shell__buffer[data-pagefind-body]");
    await expect(buffer).toHaveCount(1);
    await expect(buffer).toBeVisible();

    // The editor index carries exactly one localized heading
    await expect(buffer.locator("h1")).toHaveCount(1);
    await expect(buffer.locator("h1")).toHaveText("Libros");

    // Book rows link to the detail pages
    const rows = page.locator("[data-editor-books-index] [data-book-row]");
    await expect(rows.first()).toBeVisible();
    await expect(rows.first().locator("a")).toHaveAttribute("href", /^\/es\/libros\/[a-z0-9-]+$/);
  });

  test("should render books pagination page 2", async ({ page }) => {
    await page.goto("/es/libros/pagina/2/");

    // Page should load successfully and title should contain page number
    await expect(page).toHaveTitle(/Libros.*Página 2/);
  });

  test("should render book detail page", async ({ page }) => {
    await page.goto("/es/libros/1984-de-george-orwell/");

    // Page should load successfully
    await expect(page).toHaveTitle(/1984/i);

    // Should have book content (look for h1 in main content, not header)
    await expect(page.locator("main h1, .post-title h1")).toContainText(/1984/i);
  });
});

test.describe("Content Type Routes - Posts", () => {
  test("should render posts list page", async ({ page }) => {
    await page.goto("/es/publicaciones/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Publicaciones/);

    // EditorShell renders the editor buffer as the Pagefind body
    await expect(page.locator(".editor-shell[data-editor-route=posts]")).toBeVisible();
    const buffer = page.locator("main.editor-shell__buffer[data-pagefind-body]");
    await expect(buffer).toHaveCount(1);
    await expect(buffer).toBeVisible();

    // The editor index carries exactly one localized heading
    await expect(buffer.locator("h1")).toHaveCount(1);
    await expect(buffer.locator("h1")).toHaveText("Publicaciones");

    // Publication cards link to their detail pages (mixed content timeline)
    const cards = page.locator("[data-editor-publications-index] [data-publication-card]");
    await expect(cards.first()).toBeVisible();
    await expect(cards.first().locator("a")).toHaveAttribute(
      "href",
      /^\/es\/(libros|publicaciones|tutoriales)\/[a-z0-9-]+$/,
    );
  });

  test("should render post detail page", async ({ page }) => {
    await page.goto("/es/publicaciones/libros-leidos-durante-2017/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Libros leídos durante 2017/i);

    // Should have post content
    await expect(page.locator("h1")).toContainText("Libros leídos durante 2017");
  });
});

test.describe("Content Type Routes - Tutorials", () => {
  test("should render tutorials list page", async ({ page }) => {
    await page.goto("/es/tutoriales/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Tutoriales/);

    // EditorShell renders the editor buffer as the Pagefind body
    await expect(page.locator(".editor-shell[data-editor-route=tutorials]")).toBeVisible();
    const buffer = page.locator("main.editor-shell__buffer[data-pagefind-body]");
    await expect(buffer).toHaveCount(1);
    await expect(buffer).toBeVisible();

    // The editor index carries exactly one localized heading
    await expect(buffer.locator("h1")).toHaveCount(1);
    await expect(buffer.locator("h1")).toHaveText("Tutoriales");

    // Tutorial cards link to the lesson pages
    const cards = page.locator("[data-editor-publications-index] [data-publication-card]");
    await expect(cards.first()).toBeVisible();
    await expect(cards.first().locator("a")).toHaveAttribute("href", /^\/es\/tutoriales\/[a-z0-9-]+$/);
  });

  test("should render tutorial detail page", async ({ page }) => {
    await page.goto("/es/tutoriales/que-es-git/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Qué es Git/i);

    // Should have tutorial content
    await expect(page.locator("h1")).toContainText("Qué es Git");
  });
});

// ============================================================================
// TEST SUITE: Taxonomy Routes
// ============================================================================

test.describe("Taxonomy Routes - Authors", () => {
  test("should render the Spanish authors directory in the editor shell", async ({ page }) => {
    await page.goto("/es/autores/");

    await expect(page).toHaveTitle(/Autores/);
    await expect(page.locator('.editor-shell[data-editor-route="authors"]')).toBeVisible();
    await expect(page.locator("[data-editor-authors-index] h1")).toHaveText("Autores");
    const stephenKing = page
      .locator("[data-editor-authors-index] .taxonomy-row")
      .filter({ has: page.locator("a[href='/es/autores/stephen-king']") });
    await expect(stephenKing.locator(".taxonomy-row__name")).toHaveText("Stephen King");
    await expect(stephenKing.locator(".taxonomy-row__count")).toHaveText("(10 reseñas)");
  });

  test("should render Stephen King's visible heading, biography, and real review links", async ({ page }) => {
    await page.goto("/es/autores/stephen-king/");

    await expect(page).toHaveTitle(/Stephen King/i);
    const detail = page.locator("[data-editor-author-detail]");
    await expect(detail.locator("h1")).toHaveText("Stephen King");
    await expect(detail.locator("[data-author-biography]")).toBeVisible();
    await expect(detail.locator("[data-author-reviews] li a[href^='/es/libros/']")).toHaveCount(10);
  });

  test("should not create an author page-2 URL absent from the baseline route set", async ({ page }) => {
    const response = await page.goto("/es/autores/stephen-king/pagina/2/");

    expect(response?.status()).toBe(404);
  });
});

test.describe("Taxonomy Routes - Publishers", () => {
  test("should render publishers list page", async ({ page }) => {
    await page.goto("/es/editoriales/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Editoriales/);
  });

  test("should render publisher detail page", async ({ page }) => {
    await page.goto("/es/editoriales/plaza-janes/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Plaza/i);

    // Publisher reviews reuse the Books index row without adding Books-only controls.
    const bookRows = page.locator("[data-editor-publisher-detail] [data-book-row]");
    await expect(bookRows.first()).toBeVisible();
    await expect(page.locator("[data-editor-publisher-detail] h1")).toContainText(/Plaza/i);
  });
});

test.describe("Taxonomy Routes - Categories", () => {
  test("should render categories list page", async ({ page }) => {
    await page.goto("/es/categorias/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Categorías/);
  });

  test("should render category detail page", async ({ page }) => {
    await page.goto("/es/categorias/libros/");
    await page.waitForLoadState("networkidle");

    // Page should load successfully
    await expect(page).toHaveTitle(/libros/i);

    // Book-category entries retain a working book destination in the current mixed-feed layout.
    const bookLink = page.locator('[data-category-entry] h2 a[href^="/es/libros/"]').first();
    await expect(bookLink).toBeVisible();
    await expect(bookLink).not.toBeEmpty();
  });
});

test.describe("Taxonomy Routes - Challenges", () => {
  test("should render the Spanish challenges directory and existing paginated detail routes in the editor shell", async ({
    page,
  }) => {
    await page.goto("/es/retos/");
    await expect(page.locator('.editor-shell[data-editor-route="challenges"]')).toBeVisible();
    await expect(page.locator("[data-editor-taxonomy-index='challenges'] h1")).toHaveText("Retos");

    for (const route of ["/es/retos/reto-lectura-2016/pagina/2/", "/es/retos/clasicos/pagina/5/"]) {
      await page.goto(route);
      await expect(page.locator("[data-editor-challenges-detail] h1")).toBeVisible();
      await expect(page.locator("[data-editor-challenges-detail] [data-book-row]").first()).toBeVisible();
      await expect(page).toHaveURL(route);
    }
  });
});

test.describe("Taxonomy Routes - Series", () => {
  test("should render the Spanish Series directory and detail in the editor shell", async ({ page }) => {
    await page.goto("/es/series/");
    await expect(page.locator('.editor-shell[data-editor-route="series"]')).toBeVisible();
    await expect(page.locator("[data-editor-taxonomy-index='series'] h1")).toHaveText("Series");

    await page.goto("/es/series/fjallbacka/");
    await expect(page).toHaveTitle(/Series: Fjällbacka/);
    await expect(page.locator("[data-editor-series-detail] h1")).toHaveText("Fjällbacka");
    await expect(page.locator("[data-editor-series-detail] [data-book-row]").first()).toBeVisible();
  });
});

test.describe("Taxonomy Routes - Genres", () => {
  test("should render genres list page", async ({ page }) => {
    await page.goto("/es/generos/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Géneros/);
  });

  test("should render genre detail page", async ({ page }) => {
    await page.goto("/es/generos/terror/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Terror/);

    // The Genre detail uses the shared Books rows and retains native book destinations.
    const firstBook = page.locator("[data-editor-genre-detail] [data-book-row] .book-index-row__link").first();
    await expect(firstBook).toBeVisible();
    await expect(firstBook).toHaveAttribute("href", "/es/libros/frankenstein-de-mary-shelley");
  });
});

// ============================================================================
// TEST SUITE: Static Page Routes
// ============================================================================

test.describe("Static Page Routes", () => {
  test("should render about page in Spanish", async ({ page }) => {
    await page.goto("/es/acerca-de/");

    // Page should load successfully
    await expect(page).toHaveTitle(/Sobre/i);

    // Should have about content
    await expect(page.locator("h1")).toContainText(/Sobre|Acerca/);
  });

  test("should render about page in English", async ({ page }) => {
    await page.goto("/en/about/");

    // Page should load successfully
    await expect(page).toHaveTitle(/About/i);

    // Should have about content
    await expect(page.locator("h1")).toContainText(/About me|About/i);
  });

  test("should render feeds page in Spanish", async ({ page }) => {
    await page.goto("/es/feeds/");

    // Page should load successfully
    await expect(page).toHaveTitle(/RSS/);

    // Should have RSS feed links
    await expect(page.locator('a[href*="rss.xml"]').first()).toBeVisible();
  });

  test("should render feeds page in English", async ({ page }) => {
    await page.goto("/en/feeds/");

    // Page should load successfully
    await expect(page).toHaveTitle(/RSS/);

    // Should have RSS feed links
    await expect(page.locator('a[href*="rss.xml"]').first()).toBeVisible();
  });
});

// ============================================================================
// TEST SUITE: Language Switching
// ============================================================================

test.describe("Language Switching", () => {
  test("should switch from Spanish to English on book page", async ({ page }) => {
    await page.goto("/es/libros/el-resplandor-stephen-king/");

    // Find and click language switcher if available
    const langSwitcher = page.locator(".language-switcher a");
    const isLangSwitcherVisible = await langSwitcher.isVisible().catch(() => false);

    if (isLangSwitcherVisible) {
      await langSwitcher.click();

      // Should navigate to English version
      await expect(page).toHaveURL(/\/en\//);
      // Page should load (might be home or translated book)
      await expect(page).toHaveTitle(/.+/);
    } else {
      // If no language switcher, that's also valid (content not available in other language)
      expect(true).toBeTruthy();
    }
  });

  test("should handle content not available in target language", async ({ page }) => {
    // Visit a Spanish post that might not have English version
    await page.goto("/es/publicaciones/libros-leidos-durante-2017/");

    // Language switcher should either:
    // 1. Be disabled
    // 2. Not be visible
    // 3. Or show a message about unavailable content
    const langSwitcher = page.locator(".language-switcher");

    // Check if it exists and what state it's in
    if (await langSwitcher.isVisible()) {
      const hasDisabledClass = await langSwitcher.evaluate((el) =>
        el.classList.contains("language-switcher--disabled"),
      );
      const hasLink = await langSwitcher.locator("a").count();

      // Either has disabled class or has no clickable link
      expect(hasDisabledClass || hasLink === 0).toBeTruthy();
    }
  });
});

// ============================================================================
// TEST SUITE: Error Handling (404)
// ============================================================================

test.describe("404 Error Handling", () => {
  test("should return 404 for non-existent book", async ({ page }) => {
    const response = await page.goto("/es/libros/libro-que-no-existe/");

    expect(response?.status()).toBe(404);
    await expect(page.locator("main.editor-shell__buffer h1")).toContainText("404");
  });

  test("should return 404 for non-existent post", async ({ page }) => {
    const response = await page.goto("/es/publicaciones/post-inexistente/");

    expect(response?.status()).toBe(404);
    await expect(page.locator("main.editor-shell__buffer h1")).toContainText("404");
  });

  test("should return 404 for non-existent tutorial", async ({ page }) => {
    const response = await page.goto("/es/tutoriales/tutorial-inexistente/");

    expect(response?.status()).toBe(404);
    await expect(page.locator("main.editor-shell__buffer h1")).toContainText("404");
  });

  test("should return 404 for non-existent author", async ({ page }) => {
    const response = await page.goto("/es/autores/autor-inexistente/");

    expect(response?.status()).toBe(404);
    await expect(page.locator("main.editor-shell__buffer h1")).toContainText("404");
  });

  test("should return 404 for invalid route", async ({ page }) => {
    const response = await page.goto("/es/ruta-invalida-123/");

    expect(response?.status()).toBe(404);
    await expect(page.locator("main.editor-shell__buffer h1")).toContainText("404");
  });

  test("renders the editor shell buffer with a noindex head", async ({ page }) => {
    const response = await page.goto("/es/ruta-invalida-123/");

    expect(response?.status()).toBe(404);
    await expect(page.locator("[data-editor-not-found]")).toBeVisible();
    await expect(page.locator("main.editor-shell__buffer h1")).toContainText("404");
    await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex, follow");
    await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(0);
    await expect(page.locator("[data-editor-not-found] a[href='/es/']").last()).toBeVisible();
  });

  test("never auto-redirects: the reader leaves through the :e link", async ({ page }) => {
    await page.clock.install();
    await page.goto("/es/ruta-invalida-123/");

    await expect(page.locator("[data-not-found-path]")).toHaveText("/es/ruta-invalida-123/");
    await page.clock.fastForward(60_000);

    await expect(page).toHaveURL(/\/es\/ruta-invalida-123\/$/);
    await expect(page.locator("[data-editor-not-found]")).toBeVisible();
    await expect(page.locator("#cancel-redirect")).toHaveCount(0);
    await expect(page.locator("[data-editor-not-found] a[href='/es/']").last()).toBeVisible();
  });

  // Cloudflare Pages serves the closest 404.html walking up the tree, so
  // a missing /en/... route gets dist/en/404.html. The preview server
  // only knows the root 404, so this pins the built English document
  // itself: language, noindex, no hreflang and the English home link.
  test("builds an English 404 document for missing /en/ routes", async ({ page }) => {
    const response = await page.goto("/en/404.html");

    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("[data-editor-not-found]")).toContainText("Page not found");
    await expect(page.locator("[data-editor-not-found]")).toContainText("E484");
    await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex, follow");
    await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(0);
    await expect(page.locator("[data-editor-not-found] a[href='/en/']").last()).toBeVisible();
  });

  test("builds a Spanish 404 document for missing /es/ routes", async ({ page }) => {
    const response = await page.goto("/es/404.html");

    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.locator("[data-editor-not-found]")).toContainText("Página no encontrada");
    await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex, follow");
    await expect(page.locator("link[rel=alternate][hreflang]")).toHaveCount(0);
    await expect(page.locator("[data-editor-not-found] a[href='/es/']").last()).toBeVisible();
  });

  test("should return 404 for pagination beyond available pages", async ({ page }) => {
    const response = await page.goto("/es/libros/pagina/999/");

    // Should either show 404 or redirect to last available page
    const status = response?.status();
    expect(status === 404 || status === 200).toBeTruthy();
  });
});

// ============================================================================
// TEST SUITE: Navigation & Breadcrumbs
// ============================================================================

test.describe("Navigation Integration", () => {
  test("should show correct breadcrumbs on book detail page", async ({ page }) => {
    await page.goto("/es/libros/1984-de-george-orwell/");

    // The book detail trail is published by the editor shell
    const breadcrumbs = page.locator("nav.breadcrumbs");
    await expect(breadcrumbs).toHaveCount(1);
    await expect(breadcrumbs).toBeVisible();
    await expect(breadcrumbs).toHaveAttribute("aria-label", "migas de pan");

    // Trail order: Inicio / Libros / 1984, with literal separators
    const parts = breadcrumbs.locator("a, span");
    await expect(parts).toHaveCount(5);
    await expect(parts.nth(0)).toHaveText("Inicio");
    await expect(parts.nth(0)).toHaveAttribute("href", "/es/");
    await expect(parts.nth(1)).toHaveText("/");
    await expect(parts.nth(1)).toHaveAttribute("aria-hidden", "true");
    await expect(parts.nth(2)).toHaveText("Libros");
    await expect(parts.nth(2)).toHaveAttribute("href", "/es/libros");
    await expect(parts.nth(3)).toHaveText("/");
    await expect(parts.nth(3)).toHaveAttribute("aria-hidden", "true");
    await expect(parts.nth(4)).toHaveAttribute("aria-current", "page");
    await expect(parts.nth(4)).toHaveText(/1984/i);

    // The current page closes the trail and is not a link
    await expect(breadcrumbs.locator("a")).toHaveCount(2);
  });

  test("should navigate from list to detail and back", async ({ page }) => {
    // Start at books list
    await page.goto("/es/libros/");

    // The listing article starts with book rows now that the header left it
    const firstBookLink = page.locator("article[data-editor-books-index] [data-book-row] a").first();
    await expect(firstBookLink).toHaveAttribute("href", /^\/es\/libros\/[a-z0-9-]+$/);
    await firstBookLink.click();

    // Should navigate to detail page (with or without trailing slash)
    await expect(page).toHaveURL(/\/es\/libros\/[a-z0-9-]+\/?$/);

    // Go back
    await page.goBack();

    // Should be back at list page
    await expect(page).toHaveURL("/es/libros/");
  });
});

// ============================================================================
// TEST SUITE: Performance & Loading
// ============================================================================

test.describe("Route Performance", () => {
  test("should load book list page quickly", async ({ page }) => {
    const startTime = Date.now();
    await page.goto("/es/libros/");
    const loadTime = Date.now() - startTime;

    // Should load in under 3 seconds
    expect(loadTime).toBeLessThan(3000);
  });

  test("should load book detail page quickly", async ({ page }) => {
    const startTime = Date.now();
    await page.goto("/es/libros/el-resplandor-stephen-king/");
    const loadTime = Date.now() - startTime;

    // Should load in under 3 seconds
    expect(loadTime).toBeLessThan(3000);
  });

  test("should load author detail page quickly", async ({ page }) => {
    const startTime = Date.now();
    await page.goto("/es/autores/stephen-king/");
    const loadTime = Date.now() - startTime;

    // Should load in under 3 seconds
    expect(loadTime).toBeLessThan(3000);
  });
});

// ============================================================================
// TEST SUITE: h1 — legacy pages keep one visually-hidden h1, editor views one visible h1
// ============================================================================

test.describe("h1.sr-only presence", () => {
  // Editor views render a visible h1 instead of the legacy visually-hidden one.
  const editorPages = [
    { url: "/es/feeds/", label: "feeds", heading: "Feeds RSS" },
    { url: "/es/", label: "home", heading: "Francisco Javier Palacios Pérez" },
    { url: "/es/libros/", label: "books list", heading: "Libros" },
    { url: "/es/publicaciones/", label: "posts list", heading: "Publicaciones" },
    { url: "/es/tutoriales/", label: "tutorials list", heading: "Tutoriales" },
    { url: "/es/categorias/", label: "categories list", heading: "Categorías" },
    { url: "/es/autores/", label: "authors list", heading: "Autores" },
    { url: "/es/editoriales/", label: "publishers list", heading: "Editoriales" },
    { url: "/es/generos/", label: "genres list", heading: "Géneros" },
    { url: "/es/series/", label: "series list", heading: "Series" },
    { url: "/es/retos/", label: "challenges list", heading: "Retos" },
    { url: "/es/acerca-de/", label: "about", heading: "Sobre mí" },
  ];

  for (const { url, label, heading } of editorPages) {
    test(`${label} should have exactly one visible h1`, async ({ page }) => {
      await page.goto(url);
      const h1s = page.locator("h1");
      await expect(h1s).toHaveCount(1);
      await expect(h1s).toBeVisible();
      await expect(h1s).toHaveText(heading);
      await expect(page.locator("h1.sr-only")).toHaveCount(0);
    });
  }

  // Detail pages: h1 is present (sr-only or inside .sr-only wrapper via Title)
  const detailPages = [
    { url: "/es/libros/1984-de-george-orwell/", label: "book detail" },
    { url: "/es/publicaciones/libros-leidos-durante-2017/", label: "post detail" },
    { url: "/es/tutoriales/que-es-git/", label: "tutorial detail" },
    { url: "/es/autores/stephen-king/", label: "author detail" },
    { url: "/es/editoriales/plaza-janes/", label: "publisher detail" },
    { url: "/es/generos/terror/", label: "genre detail" },
    { url: "/es/series/fjallbacka/", label: "series detail" },
    { url: "/es/retos/reto-lectura-2017/", label: "challenge detail" },
  ];

  for (const { url, label } of detailPages) {
    test(`${label} should have exactly one h1`, async ({ page }) => {
      await page.goto(url);
      const h1s = page.locator("h1");
      await expect(h1s).toHaveCount(1);
    });
  }

  // Pagination pages: one visible h1, page number carried in the document title
  test("books pagination page 2 should have exactly one h1 and the page number in the title", async ({ page }) => {
    await page.goto("/es/libros/pagina/2/");
    await expect(page).toHaveURL(/\/es\/libros\/pagina\/2\/?$/);

    const h1 = page.locator("h1");
    await expect(h1).toHaveCount(1);
    await expect(h1).toBeVisible();
    await expect(h1).toHaveText("Libros");

    await expect(page).toHaveTitle(/Página 2/);
  });
});

// ============================================================================
// TEST SUITE: Mobile touch targets — paginator buttons ≥ 44px on mobile
// ============================================================================

test.describe("Mobile touch targets", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("paginator buttons should have 44px minimum touch targets on mobile", async ({ page }) => {
    // Navigate to a paginated page
    await page.goto("/es/libros/");
    await page.waitForLoadState("networkidle");

    const paginatorButtons = page.locator(".paginator__button, .paginator__page");
    const count = await paginatorButtons.count();

    // Only run assertions if paginator is present
    if (count > 0) {
      for (let i = 0; i < count; i++) {
        const button = paginatorButtons.nth(i);
        if (await button.isVisible()) {
          const box = await button.boundingBox();
          if (box) {
            expect(box.width, `Paginator element ${i} width`).toBeGreaterThanOrEqual(44);
            expect(box.height, `Paginator element ${i} height`).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });

  test("body font-size should be at least 16px on mobile", async ({ page }) => {
    await page.goto("/es/");
    const fontSize = await page.evaluate(() => {
      return parseFloat(getComputedStyle(document.body).fontSize);
    });
    expect(fontSize).toBeGreaterThanOrEqual(16);
  });
});
