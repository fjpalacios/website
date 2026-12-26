import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// The detail template owns the headings above the MDX body: the h1 title
// for posts and tutorials, and the h2 section headings (synopsis, review)
// for books. Body headings therefore start one level below that parent
// and may never skip a level, or a screen reader outline jumps straight
// from the title into a subsection that has no section.
const COLLECTIONS = [
  { name: "posts", dir: join(process.cwd(), "src/content/posts"), parentLevel: 1 },
  { name: "tutorials", dir: join(process.cwd(), "src/content/tutorials"), parentLevel: 1 },
  { name: "books", dir: join(process.cwd(), "src/content/books"), parentLevel: 2 },
] as const;

interface Heading {
  level: number;
  text: string;
  line: number;
}

/**
 * ATX headings in an MDX body. Fenced code and comments are skipped:
 * a shell comment or a commented-out section is not a heading, and
 * counting it would both hide real skips and invent false ones.
 */
function extractHeadings(body: string): Heading[] {
  const headings: Heading[] = [];
  let fence: { marker: string; length: number } | null = null;
  let inHtmlComment = false;
  let inJsxComment = false;

  body.split("\n").forEach((rawLine, index) => {
    const fenceMatch = rawLine.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      const closes =
        fenceMatch !== null &&
        fenceMatch[1][0] === fence.marker &&
        fenceMatch[1].length >= fence.length &&
        fenceMatch[2].trim() === "";
      if (closes) fence = null;
      return;
    }
    if (fenceMatch && !(fenceMatch[1][0] === "`" && fenceMatch[2].includes("`"))) {
      fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length };
      return;
    }

    let line = rawLine;
    if (inHtmlComment) {
      if (!line.includes("-->")) return;
      line = line.slice(line.indexOf("-->") + 3);
      inHtmlComment = false;
    }
    if (inJsxComment) {
      if (!line.includes("*/}")) return;
      line = line.slice(line.indexOf("*/}") + 3);
      inJsxComment = false;
    }
    // Removing one comment can splice the halves of another opener
    // together (<!-<!-- -->-), so repeat until the line stops changing.
    let beforeStripping: string;
    do {
      beforeStripping = line;
      line = line.replace(/<!--[\s\S]*?-->/g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    } while (line !== beforeStripping);
    if (line.includes("<!--")) {
      line = line.slice(0, line.indexOf("<!--"));
      inHtmlComment = true;
    }
    if (line.includes("{/*")) {
      line = line.slice(0, line.indexOf("{/*"));
      inJsxComment = true;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(\S.*)$/);
    if (headingMatch) {
      headings.push({ level: headingMatch[1].length, text: headingMatch[2].trim(), line: index + 1 });
    }
  });

  return headings;
}

function findViolations(body: string, parentLevel: number): string[] {
  const violations: string[] = [];
  let previousLevel = parentLevel;
  for (const heading of extractHeadings(body)) {
    if (heading.level <= parentLevel) {
      violations.push(
        `line ${heading.line}: h${heading.level} "${heading.text}" repeats the template's own heading level`,
      );
    } else if (heading.level > previousLevel + 1) {
      violations.push(`line ${heading.line}: h${previousLevel} -> h${heading.level} "${heading.text}" skips a level`);
    }
    previousLevel = heading.level;
  }
  return violations;
}

function stripFrontmatter(content: string): string {
  return content.replace(/^---[\s\S]*?---\n/, "");
}

describe("MDX heading hierarchy", () => {
  it("ignores heading-shaped lines inside fences and comments", () => {
    const body = [
      "## Section",
      "",
      "```bash",
      "### a shell comment, not a heading",
      "```",
      "",
      "<!--",
      "#### commented out",
      "-->",
      "",
      "{/*",
      "#### also commented out",
      "*/}",
      "",
      "<!-<!-- -->-",
      "#### spliced comment opener",
      "-->",
      "",
      "### Subsection",
    ].join("\n");
    expect(findViolations(body, 1)).toEqual([]);
  });

  it("flags a first heading that skips the section level", () => {
    expect(findViolations("### Too deep\n\n#### Deeper still", 1)).toHaveLength(1);
    expect(findViolations("## Section\n\n#### Skipped subsection", 1)).toHaveLength(1);
    expect(findViolations("# Second title", 1)).toHaveLength(1);
    expect(findViolations("### Review subsection", 2)).toEqual([]);
  });

  for (const collection of COLLECTIONS) {
    it(`${collection.name} body headings never skip a level below the template heading`, () => {
      const files = readdirSync(collection.dir).filter((file) => file.endsWith(".mdx"));
      // An empty listing would pass vacuously and prove nothing.
      expect(files.length).toBeGreaterThan(0);

      const violations = files.flatMap((file) => {
        const body = stripFrontmatter(readFileSync(join(collection.dir, file), "utf-8"));
        return findViolations(body, collection.parentLevel).map((violation) => `${file}: ${violation}`);
      });

      expect(violations).toEqual([]);
    });
  }
});
