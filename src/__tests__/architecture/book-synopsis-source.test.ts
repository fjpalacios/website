import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(join(process.cwd(), path), "utf8");

describe("Kallocaína synopsis source", () => {
  it("keeps the synopsis in a compiled MDX export with the book-link components", () => {
    const content = read("src/content/books/kallocaina-de-karin-boye.mdx");

    expect(content).not.toMatch(/^synopsis:/m);
    expect(content).toMatch(
      /export const Synopsis = \(\) => \([\s\S]*?<BookLink title="1984, de George Orwell" full=\{true\} \/>[\s\S]*?<AuthorLink name="George Orwell" \/>[\s\S]*?\);/,
    );
    expect(content).toContain("Con la serie de novelas antiutópicas");
    expect(content).toContain("_Kallocaína_");
  });
});
