import { describe, it, expect } from "vitest";

import { PAGINATION_CONFIG, validatePaginationSize } from "@/config/pagination";

describe("Pagination config", () => {
  it("paginates each content type at the size its page generators use", () => {
    // Read by utils/{books,posts,tutorials}Pages.ts, utils/taxonomyPages.ts and
    // config/unified-routing.ts. The UI block is asserted through the page ranges in
    // utils/blog/pagination.ts and the rendered Paginator integration suite.
    expect({
      books: PAGINATION_CONFIG.books,
      tutorials: PAGINATION_CONFIG.tutorials,
      posts: PAGINATION_CONFIG.posts,
      taxonomy: PAGINATION_CONFIG.taxonomy,
    }).toEqual({ books: 12, tutorials: 12, posts: 12, taxonomy: 10 });
  });

  describe("validatePaginationSize", () => {
    it("accepts sizes inside 1-50 and rejects sizes outside it", () => {
      expect(validatePaginationSize(1)).toBe(true);
      expect(validatePaginationSize(50)).toBe(true);
      expect(validatePaginationSize(0)).toBe(false);
      expect(validatePaginationSize(51)).toBe(false);
      expect(validatePaginationSize(-100)).toBe(false);
      expect(validatePaginationSize(1000)).toBe(false);
    });

    it("compares fractional sizes against the same bounds", () => {
      expect(validatePaginationSize(12.5)).toBe(true);
      expect(validatePaginationSize(0.5)).toBe(false);
      expect(validatePaginationSize(50.5)).toBe(false);
    });
  });
});
