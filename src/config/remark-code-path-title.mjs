/**
 * A first-line comment that is only a file path (`// src/lib/precio.mjs`)
 * names the file the block belongs in, so it becomes the fence title and
 * renders as the file tab an explicit `title="…"` would. The comment line
 * is stripped: the tab already carries the path, and copying the block
 * then yields the file content itself instead of a label about it. An
 * explicit title always wins and keeps the comment untouched.
 *
 * The rule is deliberately narrow so ordinary comments stay comments:
 * the path must be the whole first line, in the comment syntax of the
 * fence language, a single token, and either carry a known extension, be
 * a dotfile or well-known extensionless filename, or sit under a
 * dot-directory (`.husky/pre-commit`). Slash words without a dot
 * (`Ubuntu/Debian`) and extensionless paths never qualify; authors who
 * want those as tabs write `title="…"` explicitly. Fences without a
 * language, `text` and `console` are skipped because they render no tab
 * to move the path into, so stripping would only delete content.
 */

const SLASH_COMMENT_LANGS = new Set([
  "astro",
  "c",
  "cpp",
  "cs",
  "cts",
  "dart",
  "go",
  "groovy",
  "h",
  "hpp",
  "java",
  "js",
  "javascript",
  "jsonc",
  "jsx",
  "kt",
  "kotlin",
  "less",
  "mts",
  "mjs",
  "cjs",
  "php",
  "rs",
  "rust",
  "scala",
  "scss",
  "svelte",
  "swift",
  "ts",
  "tsx",
  "typescript",
  "vue",
]);

const HASH_COMMENT_LANGS = new Set([
  "bash",
  "cfg",
  "conf",
  "dockerfile",
  "elixir",
  "env",
  "ex",
  "fish",
  "gitignore",
  "hcl",
  "ini",
  "make",
  "makefile",
  "nginx",
  "perl",
  "pl",
  "powershell",
  "properties",
  "ps1",
  "py",
  "python",
  "r",
  "rb",
  "ruby",
  "sh",
  "shell",
  "terraform",
  "tf",
  "toml",
  "yaml",
  "yml",
  "zsh",
]);

const HTML_COMMENT_LANGS = new Set(["astro", "html", "md", "markdown", "mdx", "svg", "svelte", "vue", "xml"]);

const BLOCK_COMMENT_LANGS = new Set([
  "c",
  "cpp",
  "cs",
  "css",
  "dart",
  "go",
  "java",
  "js",
  "javascript",
  "kt",
  "kotlin",
  "less",
  "php",
  "rs",
  "rust",
  "scala",
  "scss",
  "swift",
  "ts",
  "tsx",
  "typescript",
]);

const DASH_COMMENT_LANGS = new Set(["elm", "haskell", "hs", "lua", "sql"]);

const KNOWN_EXTENSIONS = new Set([
  "astro",
  "bash",
  "c",
  "cfg",
  "conf",
  "cpp",
  "cs",
  "css",
  "csv",
  "cts",
  "dart",
  "dockerignore",
  "env",
  "ex",
  "fish",
  "gitignore",
  "go",
  "h",
  "hpp",
  "hs",
  "htm",
  "html",
  "ini",
  "java",
  "js",
  "json",
  "jsonc",
  "jsx",
  "kt",
  "less",
  "lock",
  "lua",
  "md",
  "mdx",
  "mjs",
  "cjs",
  "mts",
  "php",
  "pl",
  "properties",
  "ps1",
  "py",
  "r",
  "rb",
  "rs",
  "sass",
  "scala",
  "scss",
  "sh",
  "sql",
  "svelte",
  "svg",
  "swift",
  "toml",
  "ts",
  "tsx",
  "txt",
  "vue",
  "xml",
  "yaml",
  "yml",
  "zsh",
]);

const KNOWN_FILENAMES = new Set([
  "Brewfile",
  "Dockerfile",
  "Earthfile",
  "Gemfile",
  "Jenkinsfile",
  "Justfile",
  "Makefile",
  "Procfile",
  "Rakefile",
  "Vagrantfile",
]);

const MAX_PATH_LENGTH = 120;

function isPathTitle(token) {
  if (!token || token.length > MAX_PATH_LENGTH) return false;
  if (!/^[A-Za-z0-9._~@/-]+$/.test(token)) return false;
  if (token.startsWith("-") || token.endsWith("/") || token.includes("//")) return false;
  const segments = token.split("/");
  if (segments.some((segment) => segment === "")) return false;
  const basename = segments[segments.length - 1];
  if (KNOWN_FILENAMES.has(basename)) return true;
  if (/^\.[A-Za-z][\w-]*$/.test(basename)) return true;
  const dot = basename.lastIndexOf(".");
  if (dot > 0 && KNOWN_EXTENSIONS.has(basename.slice(dot + 1).toLowerCase())) return true;
  // A dot-directory (`.husky/pre-commit`) only occurs in real paths,
  // unlike capitalised slash words such as `Ubuntu/Debian`.
  return segments.length > 1 && segments.slice(0, -1).some((segment) => /^\.[A-Za-z][\w-]*$/.test(segment));
}

function commentBody(lang, line) {
  const text = line.trim();
  if (SLASH_COMMENT_LANGS.has(lang) && text.startsWith("//") && !text.startsWith("///")) {
    return text.slice(2).trim();
  }
  if (HASH_COMMENT_LANGS.has(lang) && text.startsWith("#")) {
    return text.slice(1).trim();
  }
  if (HTML_COMMENT_LANGS.has(lang) && text.startsWith("<!--") && text.endsWith("-->")) {
    return text.slice(4, -3).trim();
  }
  if (BLOCK_COMMENT_LANGS.has(lang) && text.startsWith("/*") && !text.startsWith("/**") && text.endsWith("*/")) {
    return text.slice(2, -2).trim();
  }
  if (DASH_COMMENT_LANGS.has(lang) && text.startsWith("--") && !text.startsWith("---")) {
    return text.slice(2).trim();
  }
  return null;
}

// Highlight ranges in the meta count source lines, comment included, so
// they move up one when the comment line leaves the block.
function shiftHighlightRanges(meta) {
  return meta.replace(/(^|\s)\{([\d,\-\s]+)\}(#[A-Za-z0-9]+)?/g, (match, prefix, ranges, id) => {
    const shifted = ranges
      .split(",")
      .map((range) => range.trim())
      .filter(Boolean)
      .map((range) => {
        const [start, end] = range.split("-").map(Number);
        const last = (end ?? start) - 1;
        if (last < 1) return null;
        const first = Math.max(start - 1, 1);
        return first === last ? `${first}` : `${first}-${last}`;
      })
      .filter(Boolean);
    return shifted.length > 0 ? `${prefix}{${shifted.join(",")}}${id ?? ""}` : "";
  });
}

function visit(node) {
  if (!node || typeof node !== "object") return;
  if (node.type === "code" && node.lang && typeof node.value === "string") {
    const meta = node.meta ?? "";
    const [firstLine, ...rest] = node.value.split("\n");
    const body = rest.join("\n");
    if (!/(^|\s)title="/.test(meta) && body.trim() !== "") {
      const candidate = commentBody(node.lang.toLowerCase(), firstLine);
      if (candidate !== null && isPathTitle(candidate)) {
        const keptMeta = shiftHighlightRanges(meta).trim();
        node.meta = `${keptMeta ? `${keptMeta} ` : ""}title="${candidate}"`;
        node.value = body;
      }
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) visit(child);
  }
}

export function remarkCodePathTitle() {
  return (tree) => visit(tree);
}
