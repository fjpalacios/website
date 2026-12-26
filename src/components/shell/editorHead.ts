/**
 * Head payload shared by every page rendered through `EditorLayout.astro`
 * .
 *
 * One document owner means one description of the head: `/cv` and the site
 * shell describe their page with this shape, so both publish the same title,
 * canonical, hreflang, Open Graph, Twitter and JSON-LD fields. The builders
 * below return exactly what those pages rendered before the migration.
 */
import { getAlternateLang, getUrlSegment, type LanguageKey } from "@/config/languages";
import { t } from "@/locales";
import { getCanonicalSegment, getLocalizedRoute } from "@/utils/routes";

export interface EditorAlternate {
  hreflang: string;
  href: string;
}

export interface EditorHead {
  title: string;
  description: string;
  canonical: string;
  /** When set, published as `<meta name="robots">`. */
  robots?: string;
  alternates: EditorAlternate[];
  /** `og:type`; `og:url`, `og:title` and `og:description` derive from the fields above. */
  type?: string;
  /** Absolute URL of the social preview image. */
  image?: string;
  /** Structured data, either as an object or as already-serialized JSON. */
  jsonLd?: Record<string, unknown> | string;
  /** Pagination relations for prev/next link tags. */
  prev?: string;
  next?: string;
}

const socialImage = (siteUrl: string): string => `${siteUrl}/images/defaults/post-default.jpg`;

/**
 * Alternates of a reading page: the self reference is always published, and the
 * counterpart only when a translation exists, so an entry without one never
 * advertises a URL that would 404.
 */
export function buildArticleAlternates(
  lang: LanguageKey,
  canonical: string,
  alternateHref?: string,
): EditorAlternate[] {
  const alternates: EditorAlternate[] = [{ hreflang: lang, href: canonical }];
  if (alternateHref) alternates.push({ hreflang: getAlternateLang(lang), href: alternateHref });
  return alternates;
}

export function buildPostsIndexHead(
  lang: LanguageKey,
  pathname: string,
  title: string,
  description: string,
  currentPage: number,
  totalPages: number,
  hasTargetContent: boolean,
): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const canonical = `${siteUrl}${pathname}`;
  const basePath = `/${lang}/${getLocalizedRoute("posts", lang)}`;
  const alternateLang = getAlternateLang(lang);
  const pathParts = pathname.split("/").filter(Boolean);
  const canonicalSegment = getCanonicalSegment(pathParts[1] ?? "", lang);
  const alternatePath =
    hasTargetContent === false && pathParts.length >= 3
      ? undefined
      : canonicalSegment
        ? `/${alternateLang}/${getLocalizedRoute(canonicalSegment, alternateLang)}${
            pathParts.length > 2 ? `/${pathParts.slice(2).join("/")}` : "/"
          }`
        : undefined;
  const pageSegment = getUrlSegment(lang, "page");

  return {
    title,
    description,
    canonical,
    robots: currentPage > 5 ? "noindex, follow" : undefined,
    alternates: alternatePath
      ? [
          { hreflang: lang, href: canonical },
          { hreflang: alternateLang, href: `${siteUrl}${alternatePath}` },
        ]
      : [],
    image: socialImage(siteUrl),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
      inLanguage: lang,
    },
    prev:
      currentPage > 1
        ? `${siteUrl}${currentPage === 2 ? `${basePath}/` : `${basePath}/${pageSegment}/${currentPage - 1}/`}`
        : undefined,
    next: currentPage < totalPages ? `${siteUrl}${basePath}/${pageSegment}/${currentPage + 1}/` : undefined,
  };
}

export function buildPostsArticleHead(
  lang: LanguageKey,
  pathname: string,
  title: string,
  description: string,
  image: string,
  translationSlug?: string,
): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const canonical = `${siteUrl}${pathname}`;
  const alternateLang = getAlternateLang(lang);
  const segments = pathname.split("/").filter(Boolean);
  const canonicalSegment = getCanonicalSegment(segments[1] ?? "", lang);
  const targetRoute = canonicalSegment ? getLocalizedRoute(canonicalSegment, alternateLang) : segments[1];

  return {
    title: `${title} - ${t(lang, "title")}`,
    description,
    canonical,
    alternates: buildArticleAlternates(
      lang,
      canonical,
      translationSlug ? `${siteUrl}/${alternateLang}/${targetRoute}/${translationSlug}/` : undefined,
    ),
    type: "article",
    image: image.startsWith("http") ? image : `${siteUrl}${image}`,
  };
}

export function buildTutorialArticleHead(
  lang: LanguageKey,
  pathname: string,
  title: string,
  description: string,
  image: string,
  translationSlug: string | undefined,
  hasTargetContent: boolean,
  jsonLd: Record<string, unknown>,
): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const canonical = `${siteUrl}${pathname}`;
  const alternateLang = getAlternateLang(lang);
  const imageUrl = image.startsWith("http") ? image : `${siteUrl}${image}`;

  return {
    title: `${title} - ${t(lang, "title")}`,
    description,
    canonical,
    alternates: buildArticleAlternates(
      lang,
      canonical,
      hasTargetContent && translationSlug
        ? `${siteUrl}/${alternateLang}/${getLocalizedRoute("tutorials", alternateLang)}/${translationSlug}/`
        : undefined,
    ),
    type: "article",
    image: imageUrl,
    jsonLd,
  };
}

export function buildTutorialsIndexHead(
  lang: LanguageKey,
  pathname: string,
  title: string,
  description: string,
  currentPage: number,
  totalPages: number,
  hasTargetContent: boolean,
): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const canonical = `${siteUrl}${pathname}`;
  const basePath = `/${lang}/${getLocalizedRoute("tutorials", lang)}`;
  const pageSegment = getUrlSegment(lang, "page");
  const alternate = getAlternateLang(lang);

  return {
    title,
    description,
    canonical,
    robots: currentPage > 5 ? "noindex, follow" : undefined,
    alternates: hasTargetContent
      ? [
          { hreflang: lang, href: canonical },
          {
            hreflang: alternate,
            href: `${siteUrl}/${alternate}/${getLocalizedRoute("tutorials", alternate)}${currentPage > 1 ? `/${pageSegment}/${currentPage}` : "/"}`,
          },
        ]
      : [],
    image: socialImage(siteUrl),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
      inLanguage: lang,
    },
    prev:
      currentPage > 1
        ? `${siteUrl}${currentPage === 2 ? `${basePath}/` : `${basePath}/${pageSegment}/${currentPage - 1}/`}`
        : undefined,
    next: currentPage < totalPages ? `${siteUrl}${basePath}/${pageSegment}/${currentPage + 1}/` : undefined,
  };
}

export function buildBooksIndexHead(
  lang: LanguageKey,
  pathname: string,
  title: string,
  description: string,
  currentPage: number,
  totalPages: number,
): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const canonical = `${siteUrl}${pathname}`;
  const pageSegment = getLocalizedRoute("page", lang);
  const basePath = `/${lang}/${getLocalizedRoute("books", lang)}`;
  const alternate = getAlternateLang(lang);

  return {
    title,
    description,
    canonical,
    robots: currentPage > 5 ? "noindex, follow" : undefined,
    alternates:
      currentPage === 1
        ? [
            { hreflang: lang, href: canonical },
            { hreflang: alternate, href: `${siteUrl}/${alternate}/${getLocalizedRoute("books", alternate)}/` },
          ]
        : [],
    image: socialImage(siteUrl),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
      inLanguage: lang,
    },
    prev:
      currentPage > 1
        ? `${siteUrl}${currentPage === 2 ? `${basePath}/` : `${basePath}/${pageSegment}/${currentPage - 1}/`}`
        : undefined,
    next: currentPage < totalPages ? `${siteUrl}${basePath}/${pageSegment}/${currentPage + 1}/` : undefined,
  };
}

/**
 * The CV is the print-first, `noindex` document of the shell: same layout,
 * different buffer. Its head values are the ones `CvLayout` published.
 */
export function buildCvHead(lang: LanguageKey): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const alternate = getAlternateLang(lang);
  const canonical = `${siteUrl}/${lang}/cv/`;

  return {
    title: `${t(lang, "cv.title")} \u2014 ${t(lang, "title")}`,
    description: t(lang, "cv.description"),
    canonical,
    robots: "noindex, follow",
    alternates: [
      { hreflang: lang, href: canonical },
      { hreflang: alternate, href: `${siteUrl}/${alternate}/cv/` },
    ],
    image: socialImage(siteUrl),
  };
}

/**
 * The readable, indexable page of the shell. It keeps the metadata `/` had
 * under `Layout.astro` plus `SEO.astro`.
 */
export function buildSiteHead(lang: LanguageKey): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const alternate = getAlternateLang(lang);
  const canonical = `${siteUrl}/${lang}/`;
  const title = t(lang, "title");
  const description = t(lang, "metaData.description");

  return {
    title,
    description,
    canonical,
    alternates: [
      { hreflang: lang, href: canonical },
      { hreflang: alternate, href: `${siteUrl}/${alternate}/` },
    ],
    image: socialImage(siteUrl),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
      inLanguage: lang,
    },
  };
}

/**
 * Taxonomy detail head (genre, publisher, series, challenge): same
 * title/canonical/alternate shape for every kind, with the WebPage
 * JSON-LD the templates publish in their schema graph.
 */
export function buildTaxonomyHead(
  lang: LanguageKey,
  options: {
    pageTitle: string;
    description: string;
    pathname: string;
    alternateUrl: string;
    hasTargetContent: boolean;
  },
): EditorHead {
  const siteUrl = t(lang, "metaData.url");
  const title = `${options.pageTitle} - ${t(lang, "title")}`;
  const canonical = `${siteUrl}${options.pathname.replace(/\/+$/, "")}/`;
  return {
    title,
    description: options.description,
    canonical,
    alternates: options.hasTargetContent ? buildArticleAlternates(lang, canonical, options.alternateUrl) : [],
    image: socialImage(siteUrl),
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description: options.description,
      url: canonical,
      inLanguage: lang,
    },
  };
}
