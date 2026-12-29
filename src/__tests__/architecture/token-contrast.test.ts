import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { customPropertyValues } from "./checks";

// Token pairs that carry text must clear WCAG AAA (7:1) in every theme
// block (dark, print, light, in declaration order); control borders and
// the focus ring are non-text and must clear 3:1 (WCAG 1.4.11).
const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");
const values = customPropertyValues(css);

function rgb(value: string): [number, number, number] {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as [number, number, number];
  const pct = value.match(/^rgb\(([\d.]+)%,\s*([\d.]+)%,\s*([\d.]+)%\)$/);
  if (pct) return pct.slice(1).map((n) => (parseFloat(n) / 100) * 255) as [number, number, number];
  throw new Error(`contrast test cannot parse colour ${value}; use hex or rgb% in tokens`);
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(rgb(a)), luminance(rgb(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const THEMES = ["dark", "print", "light"] as const;
const TEXT_TOKENS = [
  "--editor-foreground",
  "--editor-chrome-foreground",
  "--editor-muted",
  "--editor-accent",
  "--editor-syntax-comment",
  "--editor-syntax-keyword",
  "--editor-syntax-function",
  "--editor-syntax-string",
  "--editor-syntax-number",
];

describe("token contrast", () => {
  it.each(THEMES.map((theme, index) => [theme, index] as const))(
    "%s text tokens clear AAA on page and surface",
    (_theme, index) => {
      for (const token of TEXT_TOKENS) {
        const value = values.get(token)?.[index] ?? values.get(token)?.[0];
        expect(value, token).toBeDefined();
        for (const background of ["--editor-page", "--editor-surface"]) {
          const bg = values.get(background)?.[index];
          expect(bg, background).toBeDefined();
          // Chrome foreground sits on the surface, body text on the page;
          // both pairings occur, so both must clear the line.
          expect(contrast(value as string, bg as string), `${token} on ${background}`).toBeGreaterThanOrEqual(7);
        }
      }
    },
  );

  it.each(THEMES.map((theme, index) => [theme, index] as const))(
    "%s control borders clear 3:1 on page and surface",
    (_theme, index) => {
      const rule = values.get("--editor-rule")?.[index] as string;
      for (const background of ["--editor-page", "--editor-surface"]) {
        expect(contrast(rule, values.get(background)?.[index] as string)).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it.each(THEMES.map((theme, index) => [theme, index] as const))(
    "%s mode colours clear AAA against their contrast token",
    (_theme, index) => {
      const contrastToken = values.get("--editor-mode-contrast")?.[index] as string;
      for (const token of ["--editor-mode-normal", "--editor-mode-insert", "--editor-mode-visual"]) {
        const value = values.get(token)?.[index] as string;
        expect(value, token).toBeDefined();
        expect(contrast(value, contrastToken), `${token} on --editor-mode-contrast`).toBeGreaterThanOrEqual(7);
      }
    },
  );

  it("keeps the minimum target at 44px", () => {
    expect(values.get("--target-min")).toEqual(["44px"]);
  });
});
