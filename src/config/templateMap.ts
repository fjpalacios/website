/**
 * Template Mapping Configuration
 *
 * Maps content types and page types to their corresponding Astro components.
 * This eliminates the need for 47+ conditional statements in the router.
 *
 * Benefits:
 * - Single source of truth for template selection
 * - Type-safe template mapping
 * - Easy to add new content types
 * - Reduces router file size by ~50 lines
 *
 * @module config/templateMap
 */

import type { AstroComponentFactory } from "astro/runtime/server/index.js";

// Page templates - Content Types

// Page templates - Static
import AboutPage from "@/templates/about-page/AboutPage.astro";
// Page templates - Taxonomies
import AuthorsDetailPage from "@/templates/authors-detail-page/AuthorsDetailPage.astro";
import AuthorsListPage from "@/templates/authors-list-page/AuthorsListPage.astro";
import BooksDetailPage from "@/templates/books-detail-page/BooksDetailPage.astro";
import BooksListPage from "@/templates/books-list-page/BooksListPage.astro";
import BooksPaginationPage from "@/templates/books-pagination-page/BooksPaginationPage.astro";
import CategoriesDetailPage from "@/templates/categories-detail-page/CategoriesDetailPage.astro";
import CategoriesListPage from "@/templates/categories-list-page/CategoriesListPage.astro";
import ChallengesDetailPage from "@/templates/challenges-detail-page/ChallengesDetailPage.astro";
import ChallengesListPage from "@/templates/challenges-list-page/ChallengesListPage.astro";
import CoursesDetailPage from "@/templates/courses-detail-page/CoursesDetailPage.astro";
import CoursesListPage from "@/templates/courses-list-page/CoursesListPage.astro";
import FeedsPage from "@/templates/feeds-page/FeedsPage.astro";
import GenresDetailPage from "@/templates/genres-detail-page/GenresDetailPage.astro";
import GenresListPage from "@/templates/genres-list-page/GenresListPage.astro";
import PostsDetailPage from "@/templates/posts-detail-page/PostsDetailPage.astro";
import PostsListPage from "@/templates/posts-list-page/PostsListPage.astro";
import PostsPaginationPage from "@/templates/posts-pagination-page/PostsPaginationPage.astro";
import PublishersDetailPage from "@/templates/publishers-detail-page/PublishersDetailPage.astro";
import PublishersListPage from "@/templates/publishers-list-page/PublishersListPage.astro";
import SeriesDetailPage from "@/templates/series-detail-page/SeriesDetailPage.astro";
import SeriesListPage from "@/templates/series-list-page/SeriesListPage.astro";
import TutorialsDetailPage from "@/templates/tutorials-detail-page/TutorialsDetailPage.astro";
import TutorialsListPage from "@/templates/tutorials-list-page/TutorialsListPage.astro";
import TutorialsPaginationPage from "@/templates/tutorials-pagination-page/TutorialsPaginationPage.astro";
import { TemplateNotFoundError } from "@/utils/errors";

/**
 * Page type discriminator
 * Used to identify which template to render
 */
export type PageType = "list" | "pagination" | "detail" | "static";

/**
 * Content type discriminator
 * Matches contentType prop passed to templates
 */
export type ContentType =
  | "books"
  | "tutorials"
  | "posts"
  | "authors"
  | "publishers"
  | "genres"
  | "categories"
  | "series"
  | "challenges"
  | "courses"
  | "about"
  | "feeds";

/**
 * TemplateNotFoundError moved to @/utils/errors for centralization
 * Re-exported here for backward compatibility
 */
export { TemplateNotFoundError } from "@/utils/errors";

/**
 * Template map structure
 * Maps content type + page type to Astro component
 */
type TemplateMap = {
  [K in ContentType]: {
    [P in PageType]?: AstroComponentFactory;
  };
};

/**
 * Template mapping configuration
 *
 * Structure: templateMap[contentType][pageType] = Component
 *
 * Example:
 * - templateMap.books.list = BooksListPage
 * - templateMap.books.pagination = BooksPaginationPage
 * - templateMap.books.detail = BooksDetailPage
 *
 * Note: Not all content types have all page types
 * - Static pages only have "static" type
 * - Taxonomies don't have pagination
 */
const templateMap: TemplateMap = {
  // Content Types - Books
  books: {
    list: BooksListPage,
    pagination: BooksPaginationPage,
    detail: BooksDetailPage,
  },

  // Content Types - Tutorials
  tutorials: {
    list: TutorialsListPage,
    pagination: TutorialsPaginationPage,
    detail: TutorialsDetailPage,
  },

  // Content Types - Posts
  posts: {
    list: PostsListPage,
    pagination: PostsPaginationPage,
    detail: PostsDetailPage,
  },

  // Taxonomies - Authors
  authors: {
    list: AuthorsListPage,
    detail: AuthorsDetailPage,
  },

  // Taxonomies - Publishers
  publishers: {
    list: PublishersListPage,
    detail: PublishersDetailPage,
  },

  // Taxonomies - Genres
  genres: {
    list: GenresListPage,
    detail: GenresDetailPage,
  },

  // Taxonomies - Categories
  categories: {
    list: CategoriesListPage,
    detail: CategoriesDetailPage,
  },

  // Taxonomies - Series
  series: {
    list: SeriesListPage,
    detail: SeriesDetailPage,
  },

  // Taxonomies - Challenges
  challenges: {
    list: ChallengesListPage,
    detail: ChallengesDetailPage,
  },

  // Taxonomies - Courses
  courses: {
    list: CoursesListPage,
    detail: CoursesDetailPage,
  },

  // Static Pages
  about: {
    static: AboutPage,
  },

  feeds: {
    static: FeedsPage,
  },
};

/**
 * Get template component for a given content type and page type
 *
 * @param contentType - The content type (e.g., "books", "authors")
 * @param pageType - The page type (e.g., "list", "detail")
 * @returns Astro component
 * @throws {TemplateNotFoundError} If template is not found
 *
 * @example
 * ```typescript
 * const Component = getTemplate("books", "list");
 * // Returns: BooksListPage
 *
 * getTemplate("books", "static"); // Throws TemplateNotFoundError
 * ```
 */
export function getTemplate(contentType: ContentType, pageType: PageType): AstroComponentFactory {
  const template = templateMap[contentType]?.[pageType];

  if (!template) {
    throw new TemplateNotFoundError(contentType, pageType);
  }

  return template;
}

/**
 * Safely get template component without throwing errors
 *
 * @param contentType - The content type (e.g., "books", "authors")
 * @param pageType - The page type (e.g., "list", "detail")
 * @returns Astro component or null if not found
 *
 * @example
 * ```typescript
 * const Component = safeGetTemplate("books", "list");
 * if (Component) {
 *   // Use component
 * }
 * ```
 */
export function safeGetTemplate(contentType: ContentType, pageType: PageType): AstroComponentFactory | null {
  return templateMap[contentType]?.[pageType] ?? null;
}

/**
 * Check if a template exists for the given content type and page type
 *
 * @param contentType - The content type to check
 * @param pageType - The page type to check
 * @returns true if template exists, false otherwise
 *
 * @example
 * ```typescript
 * if (hasTemplate("books", "list")) {
 *   // Safe to use getTemplate
 * }
 * ```
 */
export function hasTemplate(contentType: ContentType, pageType: PageType): boolean {
  return templateMap[contentType]?.[pageType] !== undefined;
}

/**
 * Get all available page types for a content type
 *
 * @param contentType - The content type
 * @returns Array of available page types
 *
 * @example
 * ```typescript
 * getAvailablePageTypes("books"); // ["list", "pagination", "detail"]
 * getAvailablePageTypes("authors"); // ["list", "detail"]
 * ```
 */
export function getAvailablePageTypes(contentType: ContentType): PageType[] {
  const templates = templateMap[contentType];
  if (!templates) return [];

  return Object.keys(templates) as PageType[];
}

/**
 * Validate that a template exists and throw descriptive error if not
 *
 * @param contentType - The content type
 * @param pageType - The page type
 * @throws {TemplateNotFoundError} If template doesn't exist
 *
 * @example
 * ```typescript
 * validateTemplate("books", "list"); // No error
 * validateTemplate("books", "static"); // Throws with helpful message
 * ```
 */
export function validateTemplate(contentType: ContentType, pageType: PageType): void {
  if (!hasTemplate(contentType, pageType)) {
    throw new TemplateNotFoundError(contentType, pageType);
  }
}
