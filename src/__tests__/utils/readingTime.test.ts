import { describe, expect, it } from "vitest";

import { estimateReadingTime } from "@/utils/readingTime";

describe("estimateReadingTime", () => {
  it("estimates localized authored Markdown prose and rounds up at minute boundaries", () => {
    expect(estimateReadingTime("Hola mundo. " + "palabra ".repeat(218))).toBe(1);
    expect(estimateReadingTime("Hola mundo. " + "palabra ".repeat(219))).toBe(2);
    expect(estimateReadingTime("Hello world. " + "word ".repeat(438))).toBe(2);
  });

  it("returns undefined for missing, empty, whitespace, and code-only input", () => {
    expect(estimateReadingTime(undefined)).toBeUndefined();
    expect(estimateReadingTime("")).toBeUndefined();
    expect(estimateReadingTime(" \n ")).toBeUndefined();
    expect(estimateReadingTime("```js\nconst hidden = true;\n```\n`inline code`")).toBeUndefined();
  });

  it("counts visible link text but not Markdown targets, markup, or fenced code", () => {
    expect(
      estimateReadingTime(
        "[visible words](https://example.com/hidden-url) **bold text**\n\n```js\nhidden code words\n```",
      ),
    ).toBe(1);
  });

  it("excludes MDX imports and separately exported Synopsis components", () => {
    const body = [
      'import { AuthorLink } from "@components/blog";',
      "export const Synopsis = () => (",
      "  <p>Separate synopsis words do not count.</p>",
      ");",
      "Authored review prose remains counted.",
    ].join("\n");

    expect(estimateReadingTime(body)).toBe(1);
  });
});
