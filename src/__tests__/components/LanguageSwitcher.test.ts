// Tests for LanguageSwitcher component
// Verifies WCAG 2.5.3 compliance (aria-label must contain visible text)
// and correct accessible name structure

import fs from "fs";
import path from "path";

import { describe, it, expect } from "vitest";

describe("LanguageSwitcher Component", () => {
  const componentPath = path.resolve(__dirname, "../../components/organisms/language-switcher/LanguageSwitcher.astro");
  const cssPath = path.resolve(__dirname, "../../components/organisms/language-switcher/language-switcher.css");

  it("should exist as a file", () => {
    expect(fs.existsSync(componentPath)).toBe(true);
  });

  describe("WCAG 2.5.3 - Label in Name", () => {
    it("should include visible langCode in aria-label to satisfy WCAG 2.5.3", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      // The accessible name includes the visible code and its localized description.
      expect(content).toContain("const accessibleLabel = `${langCode} \\u2014 ${flagLabel}`;");
      expect(content).toContain("aria-label={accessibleLabel}");
    });

    it("should render visible text via language-switcher__text span", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toContain('class="language-switcher__text"');
      expect(content).toContain("{langCode}");
    });

    it("should keep aria-label descriptive beyond just the code", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toContain("const accessibleLabel = `${langCode} \\u2014 ${flagLabel}`;");
      expect(content).toContain("aria-label={accessibleLabel}");
    });
  });

  describe("Props interface", () => {
    it("should have correct Props interface", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toContain("interface Props");
      expect(content).toContain("lang: LanguageKey");
      expect(content).toContain("translationSlug?:");
      expect(content).toContain("disabled?:");
    });
  });

  describe("hreflang", () => {
    it("should declare the destination language on the real link, and only there", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toMatch(/<a[\s\S]*?hreflang=\{targetLang\}[\s\S]*?>/);
      expect(content.match(/hreflang/g)).toHaveLength(1);
    });
  });

  describe("Disabled state", () => {
    it("should render the disabled editor switcher as the native button without a destination", () => {
      const content = fs.readFileSync(componentPath, "utf-8");

      expect(content).toMatch(/editorShell\s*&&\s*!disabled\s*\?/);
      expect(content).toMatch(/<button[\s\S]*?disabled=\{disabled\}[\s\S]*?<\/button>/);
      expect(content).toContain(
        "if (!switcher || (switcher instanceof HTMLButtonElement && switcher.disabled)) return;",
      );
    });

    it("should give disabled controls the not-allowed cursor", () => {
      const css = fs.readFileSync(cssPath, "utf-8");

      expect(css).toMatch(/\.language-switcher:disabled\s*\{[^}]*cursor:\s*not-allowed/s);
    });
  });

  describe("CSS touch targets", () => {
    it("should define minimum touch targets from the shared token", () => {
      const css = fs.readFileSync(cssPath, "utf-8");

      expect(css).toContain("min-inline-size: var(--target-min)");
      expect(css).toContain("min-block-size: var(--target-min)");
      expect(css).toContain("@layer organisms {");
    });
  });
});
