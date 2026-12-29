import { describe, expect, it } from "vitest";

import { headersForPath, parseHeadersFile } from "@/utils/headersFile";

const SAMPLE = [
  "/*",
  "  X-Content-Type-Options: nosniff",
  "  Content-Security-Policy: default-src 'self'",
  "",
  "/_astro/*",
  "  Cache-Control: public, max-age=31536000, immutable",
  "",
  "/es/feeds",
  "  X-Robots-Tag: noindex",
].join("\n");

describe("parseHeadersFile", () => {
  it("parses path blocks with their indented headers", () => {
    const rules = parseHeadersFile(SAMPLE);
    expect(rules).toHaveLength(3);
    expect(rules[0]).toEqual({
      pattern: "/*",
      headers: {
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'self'",
      },
    });
    expect(rules[1]?.pattern).toBe("/_astro/*");
    expect(rules[2]?.pattern).toBe("/es/feeds");
  });

  it("ignores comments and blank lines", () => {
    const rules = parseHeadersFile("# a comment\n\n/*\n  # another\n  X-Test: yes\n");
    expect(rules).toEqual([{ pattern: "/*", headers: { "X-Test": "yes" } }]);
  });
});

describe("headersForPath", () => {
  const rules = parseHeadersFile(SAMPLE);

  it("applies the global block to every path", () => {
    expect(headersForPath(rules, "/en/libros/")).toMatchObject({ "X-Content-Type-Options": "nosniff" });
  });

  it("applies prefix blocks only under their prefix", () => {
    expect(headersForPath(rules, "/_astro/app.123.js")).toMatchObject({
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    expect(headersForPath(rules, "/es/")).not.toHaveProperty("Cache-Control");
  });

  it("applies exact blocks only to the exact path", () => {
    expect(headersForPath(rules, "/es/feeds")).toHaveProperty("X-Robots-Tag");
    expect(headersForPath(rules, "/es/feeds/extra")).not.toHaveProperty("X-Robots-Tag");
  });

  it("lets a later matching block override the same header", () => {
    const overridden = parseHeadersFile("/*\n  X-Test: first\n\n/es/*\n  X-Test: second\n");
    expect(headersForPath(overridden, "/es/")).toEqual({ "X-Test": "second" });
    expect(headersForPath(overridden, "/en/")).toEqual({ "X-Test": "first" });
  });
});
