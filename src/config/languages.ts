/**
 * Language registry and the single route-segment table.
 *
 * Every localized URL segment lives in ROUTE_SEGMENTS, keyed by route
 * key, so the router, the templates, the locales and the tests cannot
 * drift into separate translations of the same segment.
 */

export interface LanguageConfig {
  /** ISO 639-1 language code (2 letters) */
  code: string;
  /** Human-readable language name (native) */
  label: string;
  /** Whether this is the default/fallback language */
  isDefault: boolean;
}

const LANGUAGE_CONFIG = {
  es: { code: "es", label: "Español", isDefault: true },
  en: { code: "en", label: "English", isDefault: false },
} as const satisfies Record<string, LanguageConfig>;

export type LanguageKey = keyof typeof LANGUAGE_CONFIG;

/** Localized URL segment for every route key, in every language. */
export const ROUTE_SEGMENTS = {
  books: { es: "libros", en: "books" },
  tutorials: { es: "tutoriales", en: "tutorials" },
  posts: { es: "publicaciones", en: "posts" },
  authors: { es: "autores", en: "authors" },
  author: { es: "autor", en: "author" },
  publishers: { es: "editoriales", en: "publishers" },
  genres: { es: "generos", en: "genres" },
  categories: { es: "categorias", en: "categories" },
  series: { es: "series", en: "series" },
  challenges: { es: "retos", en: "challenges" },
  courses: { es: "cursos", en: "courses" },
  about: { es: "acerca-de", en: "about" },
  contact: { es: "contacto", en: "contact" },
  feeds: { es: "feeds", en: "feeds" },
  shelf: { es: "estanteria", en: "shelf" },
  stats: { es: "estadisticas", en: "stats" },
  score: { es: "score", en: "score" },
  privacy: { es: "privacidad", en: "privacy" },
  page: { es: "pagina", en: "page" },
} as const satisfies Record<string, Record<LanguageKey, string>>;

export type RouteKey = keyof typeof ROUTE_SEGMENTS;

export function getLanguageCodes(): LanguageKey[] {
  return Object.keys(LANGUAGE_CONFIG) as LanguageKey[];
}

export function getLanguageConfig(lang: LanguageKey): LanguageConfig {
  const config = LANGUAGE_CONFIG[lang];
  if (!config) {
    throw new Error(`Language "${lang}" not found. Available: ${getLanguageCodes().join(", ")}`);
  }
  return config;
}

export function getDefaultLanguage(): LanguageConfig {
  const defaultLang = Object.values(LANGUAGE_CONFIG).find((config) => config.isDefault);
  if (!defaultLang) {
    throw new Error("No default language configured. Set isDefault=true for one language.");
  }
  return defaultLang;
}

export function getDefaultLanguageCode(): LanguageKey {
  return getDefaultLanguage().code as LanguageKey;
}

export function isValidLanguage(lang: string): lang is LanguageKey {
  return lang in LANGUAGE_CONFIG;
}

export function getAllLanguages(): LanguageConfig[] {
  return Object.values(LANGUAGE_CONFIG);
}

/** Localized segment for a route key; unknown keys are a build error. */
export function getRouteSegment(key: string, lang: LanguageKey): string {
  const segment = (ROUTE_SEGMENTS as Record<string, Record<string, string>>)[key]?.[lang];
  if (!segment) {
    throw new Error(
      `Route segment not found for key "${key}" and language "${lang}". ` +
        `Available keys: ${Object.keys(ROUTE_SEGMENTS).join(", ")}`,
    );
  }
  return segment;
}

export function getRouteSegments(keys: string[], lang: LanguageKey): Record<string, string> {
  return keys.reduce(
    (acc, key) => {
      acc[key] = getRouteSegment(key, lang);
      return acc;
    },
    {} as Record<string, string>,
  );
}

export function getUrlSegment(lang: LanguageKey, segmentKey: RouteKey): string {
  return getRouteSegment(segmentKey, lang);
}

export function getAlternateLang(lang: LanguageKey): LanguageKey {
  const alternate = getLanguageCodes().find((code) => code !== lang);
  return alternate ?? lang;
}

/** Full locale code for date formatting (BCP 47 format) */
export function getLocaleCode(lang: LanguageKey): string {
  const localeMap: Record<LanguageKey, string> = {
    es: "es-ES",
    en: "en-US",
  };
  return localeMap[lang] ?? "en-US";
}

/** Open Graph locale format (underscore instead of hyphen) */
export function getOGLocale(lang: LanguageKey): string {
  return getLocaleCode(lang).replace("-", "_");
}

export { LANGUAGE_CONFIG };
