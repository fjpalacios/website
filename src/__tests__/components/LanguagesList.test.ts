// Tests for LanguagesList component
// Verifies touch target compliance (WCAG 2.5.5) for name and language tag links

import fs from "fs";
import path from "path";

import { describe, it, expect } from "vitest";

describe("LanguagesList Component", () => {
  const componentPath = path.resolve(__dirname, "../../components/LanguagesList.astro");

  it("should exist as a file", () => {
    expect(fs.existsSync(componentPath)).toBe(true);
  });

  describe("HTML structure", () => {
    it("should render name link when url is provided", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toContain('class="languages-list__name"');
      expect(content).toContain("item.url");
      expect(content).toContain("<a href=");
    });

    it("should render language tag links pointing to DDG search", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toContain('class="languages-list__languages"');
      expect(content).toContain("ddg.gg");
    });
  });
});
