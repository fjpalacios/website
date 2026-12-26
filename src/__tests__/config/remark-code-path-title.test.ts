import { describe, expect, it } from "vitest";

import { remarkCodePathTitle } from "../../config/remark-code-path-title.mjs";

type CodeNode = {
  type: string;
  lang: string | null;
  meta: string | null;
  value: string;
  children?: CodeNode[];
};

function transform(lang: string | null, value: string, meta: string | null = null): CodeNode {
  const node: CodeNode = { type: "code", lang, meta, value };
  remarkCodePathTitle()({ type: "root", lang: null, meta: null, value: "", children: [node] });
  return node;
}

describe("remarkCodePathTitle", () => {
  it("promotes a first-line path comment to the fence title and strips the line", () => {
    const node = transform("js", "// src/lib/precio.mjs\nexport const IVA = 0.21;");
    expect(node.meta).toBe('title="src/lib/precio.mjs"');
    expect(node.value).toBe("export const IVA = 0.21;");
  });

  it.each([
    ["python", "# app.py\nprint(1)", "app.py"],
    ["yaml", "# docker-compose.yml\nservices: {}", "docker-compose.yml"],
    ["bash", "# .env\nAPI_PORT=3000", ".env"],
    ["dockerfile", "# Dockerfile\nFROM node:22", "Dockerfile"],
    ["ini", "# ~/.gitconfig\n[user]", "~/.gitconfig"],
    ["bash", "# .husky/pre-commit\n#!/bin/sh", ".husky/pre-commit"],
    ["html", "<!-- src/index.html -->\n<p>hola</p>", "src/index.html"],
    ["css", "/* src/styles/main.css */\nbody {}", "src/styles/main.css"],
    ["sql", "-- init-scripts/01-create-tables.sql\nCREATE TABLE t (id int);", "init-scripts/01-create-tables.sql"],
    ["ts", "// ../lib/tipos.ts\nexport type Id = string;", "../lib/tipos.ts"],
    ["js", "// cliente.test.js\ntest('x', () => {});", "cliente.test.js"],
  ])("accepts the comment syntax of %s", (lang, value, title) => {
    const node = transform(lang, value);
    expect(node.meta).toBe(`title="${title}"`);
    expect(node.value).not.toContain(title === ".env" ? "# .env" : title);
  });

  it("keeps other fence meta and shifts highlighted lines past the stripped comment", () => {
    const node = transform("js", "// src/a.js\nconst a = 1;\nconst b = 2;", "terminal {2,3} /const/");
    expect(node.meta).toBe('terminal {1,2} /const/ title="src/a.js"');
    const onlyComment = transform("js", "// src/a.js\nconst a = 1;", "{1}");
    expect(onlyComment.meta).toBe('title="src/a.js"');
    const withId = transform("js", "// src/a.js\nconst a = 1;", "{2}#marca showLineNumbers{7} /a/{2}");
    expect(withId.meta).toBe('{1}#marca showLineNumbers{7} /a/{2} title="src/a.js"');
  });

  it("lets an explicit title win and keeps the comment line", () => {
    const value = "// src/lib/precio.mjs\nexport const IVA = 0.21;";
    const node = transform("js", value, 'title="otro/nombre.js"');
    expect(node.meta).toBe('title="otro/nombre.js"');
    expect(node.value).toBe(value);
  });

  it.each([
    ["js", "// Esto calcula el precio\nconst a = 1;"],
    ["bash", "# Ubuntu/Debian\nsudo apt install git"],
    ["bash", "# Linux/macOS\nbrew install git"],
    ["js", "// src/lib/precio\nconst a = 1;"],
    ["js", "// src/lib/precio.xyz\nconst a = 1;"],
    ["js", "// src/lib/precio.mjs (versión nueva)\nconst a = 1;"],
    ["bash", "#!/bin/bash\necho hola"],
    ["dockerfile", "# syntax=docker/dockerfile:1\nFROM node:22"],
    ["js", "\n// src/lib/precio.mjs\nconst a = 1;"],
    ["js", "const a = 1;\n// src/lib/precio.mjs"],
    ["js", "// src/lib/precio.mjs"],
    [null, "# requirements.txt\nflask==3.0.3"],
    ["text", "# notas.txt\ntexto"],
    ["console", "# .env\n$ cat .env"],
    ["css", "// src/main.css\nbody {}"],
    ["python", "// app.py\nprint(1)"],
    ["js", "# src/a.js\nconst a = 1;"],
    ["sql", "# init.sql\nSELECT 1;"],
  ])("leaves non-path first lines alone (%s)", (lang, value) => {
    const node = transform(lang, value);
    expect(node.meta).toBeNull();
    expect(node.value).toBe(value);
  });

  it("reaches code nodes nested in other blocks", () => {
    const node: CodeNode = { type: "code", lang: "js", meta: null, value: "// src/a.js\nconst a = 1;" };
    remarkCodePathTitle()({
      type: "root",
      lang: null,
      meta: null,
      value: "",
      children: [{ type: "blockquote", lang: null, meta: null, value: "", children: [node] }],
    });
    expect(node.meta).toBe('title="src/a.js"');
  });
});
