import { describe, expect, it } from "vitest";

import {
  chunkByPrefix,
  chunkClosure,
  evaluateBudgets,
  pageLoad,
  scriptReferences,
  staticChunkImports,
  type SizedChunk,
} from "@/utils/jsBudget";

function chunk(file: string, source: string, gzip = 100): SizedChunk {
  return { file, raw: source.length, gzip, source };
}

describe("staticChunkImports", () => {
  it("collects static imports and side-effect imports", () => {
    const source = `import { a } from "./alpha.js"; import "./beta.js"; export { b } from "./gamma.js";`;
    expect(staticChunkImports(source).sort()).toEqual(["alpha.js", "beta.js", "gamma.js"]);
  });

  it("ignores dynamic imports, which are lazy by definition", () => {
    const source = `import("./lazy.js"); import(\`./lazy2.js\`); import { a } from "./eager.js";`;
    expect(staticChunkImports(source)).toEqual(["eager.js"]);
  });

  it("deduplicates repeated specifiers", () => {
    const source = `import { a } from "./alpha.js"; import { b } from "./alpha.js";`;
    expect(staticChunkImports(source)).toEqual(["alpha.js"]);
  });
});

describe("scriptReferences", () => {
  it("splits external chunks, unaccounted scripts and inline bodies", () => {
    const html = [
      `<script type="module" src="/_astro/entry.abc.js"></script>`,
      `<script type="module">console.log("inline");</script>`,
      `<script type="application/ld+json">{"@type":"Thing"}</script>`,
      `<script src="https://example.com/tag.js"></script>`,
    ].join("\n");
    const refs = scriptReferences(html);
    expect(refs.external).toEqual(["entry.abc.js"]);
    expect(refs.unaccounted).toEqual(["https://example.com/tag.js"]);
    expect(refs.inline).toEqual([`console.log("inline");`]);
  });

  it("matches script tags and attributes regardless of case", () => {
    const refs = scriptReferences(
      '<SCRIPT SRC="/_astro/Editor.astro_123.js" TYPE="MODULE"></SCRIPT data-x="1"><SCRIPT TYPE="TEXT/JAVASCRIPT">boot()</SCRIPT>',
    );
    expect(refs.external).toEqual(["Editor.astro_123.js"]);
    expect(refs.unaccounted).toEqual([]);
    expect(refs.inline).toEqual(["boot()"]);
  });

  it("treats a type-less script as executable and an empty body as no script", () => {
    const refs = scriptReferences(`<script>var x = 1;</script><script type="module">  </script>`);
    expect(refs.inline).toEqual(["var x = 1;"]);
  });
});

describe("chunkClosure and pageLoad", () => {
  const chunks = new Map<string, SizedChunk>([
    ["entry.js", chunk("entry.js", `import { a } from "./mid.js";`, 10)],
    ["mid.js", chunk("mid.js", `import { b } from "./leaf.js"; import("./extras.js");`, 20)],
    ["leaf.js", chunk("leaf.js", `console.log("leaf");`, 30)],
    ["extras.js", chunk("extras.js", `console.log("extras");`, 40)],
  ]);

  it("walks the static closure transitively and leaves dynamic imports out", () => {
    expect(chunkClosure(["entry.js"], chunks).sort()).toEqual(["entry.js", "leaf.js", "mid.js"]);
  });

  it("sums the closure plus inline bodies for a page", () => {
    const html = `<script type="module" src="/_astro/entry.js"></script><script>ii</script>`;
    const load = pageLoad("es/index.html", html, chunks, (body) => ({ raw: body.length, gzip: 1 }));
    expect(load.chunks.sort()).toEqual(["entry.js", "leaf.js", "mid.js"]);
    expect(load.gzip).toBe(10 + 20 + 30 + 1);
    expect(load.raw).toBe(chunks.get("entry.js")!.raw + chunks.get("mid.js")!.raw + chunks.get("leaf.js")!.raw + 2);
  });
});

describe("chunkByPrefix", () => {
  it("finds a chunk by its entry-name prefix and misses cleanly", () => {
    const chunks = new Map<string, SizedChunk>([["editorShortcuts.abc.js", chunk("editorShortcuts.abc.js", "", 5)]]);
    expect(chunkByPrefix(chunks, "editorShortcuts.")?.file).toBe("editorShortcuts.abc.js");
    expect(chunkByPrefix(chunks, "editorVimExtras.")).toBeUndefined();
  });
});

describe("evaluateBudgets", () => {
  const budgets = { editorChunkGzip: 100, extrasChunkGzip: 50, initialPageGzip: 300 };

  it("passes when every measurement is within budget", () => {
    const lines = evaluateBudgets(
      {
        editor: chunk("editorShortcuts.x.js", "", 90),
        extras: chunk("editorVimExtras.x.js", "", 40),
        worstPage: { page: "es/index.html", chunks: [], raw: 0, gzip: 250 },
      },
      budgets,
    );
    expect(lines.every((line) => line.ok)).toBe(true);
  });

  it("flags the line that exceeds its budget with the actual number", () => {
    const lines = evaluateBudgets(
      {
        editor: chunk("editorShortcuts.x.js", "", 90),
        extras: chunk("editorVimExtras.x.js", "", 40),
        worstPage: { page: "es/index.html", chunks: [], raw: 0, gzip: 321 },
      },
      budgets,
    );
    const failing = lines.filter((line) => !line.ok);
    expect(failing).toHaveLength(1);
    expect(failing[0]).toMatchObject({ actual: 321, budget: 300 });
  });

  it("fails a line whose chunk is missing instead of passing silently", () => {
    const lines = evaluateBudgets({ worstPage: { page: "es/index.html", chunks: [], raw: 0, gzip: 10 } }, budgets);
    expect(lines.find((line) => line.label.includes("editor chunk"))?.ok).toBe(false);
    expect(lines.find((line) => line.label.includes("editor chunk"))?.actual).toBeNull();
  });
});
