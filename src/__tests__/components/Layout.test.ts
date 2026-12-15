// Tests for Layout component
// Verifies performance hints, resource hints, and critical third-party preconnects

import fs from "fs";
import path from "path";

import { describe, expect, it } from "vitest";

const LAYOUT_PATH = path.resolve(__dirname, "../../layouts/Layout.astro");

describe("Layout component", () => {
  let content: string;

  it("should exist", () => {
    expect(fs.existsSync(LAYOUT_PATH)).toBe(true);
    content = fs.readFileSync(LAYOUT_PATH, "utf-8");
  });

  describe("Analytics resource hints", () => {
    it("should not publish unconditional provider connection hints", () => {
      content = fs.readFileSync(LAYOUT_PATH, "utf-8");
      const editorHead = fs.readFileSync(
        path.resolve(__dirname, "../../components/shell/SiteHeadExtras.astro"),
        "utf-8",
      );
      const analyticsHints =
        /<link\s+rel="(?:preconnect|dns-prefetch)"\s+href="https:\/\/(?:cloud\.umami\.is|cloudflareinsights\.com)"/;

      expect(content).not.toMatch(analyticsHints);
      expect(editorHead).not.toMatch(analyticsHints);
    });

    it("should not publish an unconditional Umami script", () => {
      content = fs.readFileSync(LAYOUT_PATH, "utf-8");

      expect(content).not.toMatch(/<script[^>]+src="https:\/\/cloud\.umami\.is\/script\.js"/);
    });
  });

  describe("Performance hints — preload", () => {
    it("should conditionally preload cover images for detail pages", () => {
      content = fs.readFileSync(LAYOUT_PATH, "utf-8");

      expect(content).toMatch(/preloadImage\s*&&.*rel="preload".*as="image"/s);
    });
  });
});
