import { getFooterItems } from "@config/navigation";
import { buildLocalizedPath } from "@utils/routes";

import type { LanguageKey } from "@/config/languages";

const CONTENT_TAB_ORDER = ["posts", "tutorials", "books"] as const;

const FILE_NAMES: Record<(typeof CONTENT_TAB_ORDER)[number], Record<LanguageKey, string>> = {
  posts: { es: "publicaciones.md", en: "posts.md" },
  tutorials: { es: "tutoriales.md", en: "tutorials.md" },
  books: { es: "libros.md", en: "books.md" },
};

export async function getEditorContentTabs(lang: LanguageKey) {
  const availableRoutes = new Set((await getFooterItems(lang)).map((item) => item.id));

  return CONTENT_TAB_ORDER.flatMap((routeKey) =>
    availableRoutes.has(routeKey)
      ? [{ href: buildLocalizedPath(lang, routeKey), file: FILE_NAMES[routeKey][lang], routeKey }]
      : [],
  );
}
