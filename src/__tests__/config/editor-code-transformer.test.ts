import { describe, expect, it } from "vitest";

import { editorCodeTransformer } from "../../config/editor-code-transformer.mjs";

type Node = { properties: Record<string, unknown> };

function ctx(lang: string, source = "", meta = "") {
  return { options: { lang, meta: { __raw: meta } }, source };
}

describe("editorCodeTransformer", () => {
  it("marks terminal fences by language or meta, not plain bash", () => {
    const consoleNode: Node = { properties: {} };
    editorCodeTransformer.pre.call(ctx("console"), consoleNode);
    expect(consoleNode.properties["data-terminal"]).toBe("");

    const metaNode: Node = { properties: {} };
    editorCodeTransformer.pre.call(ctx("bash", "", "terminal"), metaNode);
    expect(metaNode.properties["data-terminal"]).toBe("");

    const bashNode: Node = { properties: {} };
    editorCodeTransformer.pre.call(ctx("bash"), bashNode);
    expect(bashNode.properties["data-terminal"]).toBeUndefined();
  });

  it("annotates line indent for breakindent and exempts text fences", () => {
    const node: Node = { properties: {} };
    editorCodeTransformer.line.call(ctx("ts", "    const x = 1;"), node, 1);
    expect(node.properties.style).toBe("--line-indent: 4");
    const textNode: Node = { properties: {} };
    editorCodeTransformer.pre.call(ctx("text"), textNode);
    expect(textNode.properties["data-nowrap"]).toBe("");
  });

  it("classes added and removed diff lines, skipping file headers", () => {
    const source = "--- a/x\n+++ b/x\n-old\n+new\n context";
    const classes = [1, 2, 3, 4, 5].map((line) => {
      const node: Node = { properties: {} };
      editorCodeTransformer.line.call(ctx("diff", source), node, line);
      return node.properties["data-diff"];
    });
    expect(classes).toEqual([undefined, undefined, "removed", "added", undefined]);
  });
});
