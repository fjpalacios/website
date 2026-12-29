/**
 * Build-time annotations the prose organism skins: diff lines get a
 * wash class, and terminal fences opt out of line numbers. Terminal
 * is opt-in (`console` language or `terminal` in the fence meta)
 * because most shell blocks mix commands with their output, where a
 * prompt on every line would lie.
 */
export const editorCodeTransformer = {
  name: "editor-code",
  pre(node) {
    const lang = this.options.lang;
    const meta = this.options.meta?.__raw ?? "";
    if (lang === "console" || /(^|\s)terminal(\s|$)/.test(meta)) {
      node.properties["data-terminal"] = "";
    }
    // ASCII tables and aligned text break under soft wrap.
    if (lang === "text") node.properties["data-nowrap"] = "";
  },
  line(node, line) {
    const text = this.source.split("\n")[line - 1] ?? "";
    const indent = text.match(/^ */)[0].length;
    if (indent > 0) node.properties.style = `--line-indent: ${indent}`;
    if (this.options.lang !== "diff") return;
    const kind =
      text.startsWith("+") && !text.startsWith("+++")
        ? "added"
        : text.startsWith("-") && !text.startsWith("---")
          ? "removed"
          : null;
    if (!kind) return;
    node.properties["data-diff"] = kind;
  },
};
