import { describe, expect, it } from "vitest";

import { editorCodeTheme } from "../../config/editor-code-theme.mjs";

/**
 * The code theme is the bridge between the highlighter and the token
 * layer: every colour it emits must be a token reference, so dark,
 * light and print switch in CSS alone and no hex can drift from
 * tokens.css.
 */
describe("editor code theme", () => {
  it("paints every scope from editor tokens, never literal colours", () => {
    const foregrounds = [
      ...Object.values(editorCodeTheme.colors),
      ...editorCodeTheme.tokenColors.map((rule: { settings: { foreground: string } }) => rule.settings.foreground),
    ];
    expect(foregrounds.length).toBeGreaterThan(0);
    for (const foreground of foregrounds) {
      expect(foreground).toMatch(/^var\(--editor-[a-z-]+\)$/);
    }
  });

  it("covers the syntax roles the prose palette defines", () => {
    const byScope = new Map<string, string>();
    for (const rule of editorCodeTheme.tokenColors) {
      for (const scope of rule.scope) byScope.set(scope, rule.settings.foreground);
    }
    expect(byScope.get("comment")).toBe("var(--editor-syntax-comment)");
    expect(byScope.get("keyword")).toBe("var(--editor-syntax-keyword)");
    expect(byScope.get("string.quoted")).toBe("var(--editor-syntax-string)");
    expect(byScope.get("entity.name.function")).toBe("var(--editor-syntax-function)");
    expect(byScope.get("constant.numeric")).toBe("var(--editor-syntax-number)");
    expect(byScope.get("markup.inserted")).toBe("var(--editor-syntax-string)");
    expect(byScope.get("markup.deleted")).toBe("var(--editor-favorite)");
  });
});
