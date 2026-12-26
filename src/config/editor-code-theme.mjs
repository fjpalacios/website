/**
 * Syntax theme for MDX code blocks.
 *
 * Every colour is a reference to an editor token, never a literal:
 * the highlighter bakes `color: var(--editor-syntax-*)` into each
 * token span at build time, and the token layer in
 * `src/styles/tokens.css` decides what that means in dark, light and
 * print. One theme therefore serves every colour scheme, and the
 * palette cannot drift from the rest of the editor chrome.
 *
 * Roles mirror the prose palette: keyword, function, string, comment
 * and number, with everything else on the editor foreground. Shell
 * arguments stay foreground instead of taking the string colour,
 * because unquoted words are the bulk of the tutorial corpus.
 */
const foreground = "var(--editor-foreground)";
const keyword = "var(--editor-syntax-keyword)";
const functionRole = "var(--editor-syntax-function)";
const string = "var(--editor-syntax-string)";
const number = "var(--editor-syntax-number)";

export const editorCodeTheme = {
  name: "editor",
  type: "dark",
  colors: {
    "editor.background": "var(--editor-surface)",
    "editor.foreground": foreground,
  },
  tokenColors: [
    {
      scope: ["comment", "punctuation.definition.comment"],
      settings: { foreground: "var(--editor-syntax-comment)", fontStyle: "italic" },
    },
    {
      scope: [
        "keyword",
        "storage",
        "keyword.control",
        "keyword.operator.logical",
        "keyword.operator.new",
        "keyword.operator.expression",
        "variable.language",
        "meta.preprocessor",
      ],
      settings: { foreground: keyword },
    },
    {
      scope: ["string.quoted", "string.template", "string.regexp", "markup.inline.raw"],
      settings: { foreground: string },
    },
    { scope: ["string.unquoted"], settings: { foreground } },
    {
      scope: ["entity.name.function", "support.function", "variable.function", "meta.function-call.generic"],
      settings: { foreground: functionRole },
    },
    {
      scope: ["constant.numeric", "constant.language", "support.constant", "constant.character.escape"],
      settings: { foreground: number },
    },
    {
      scope: [
        "entity.name.type",
        "entity.name.class",
        "entity.name.tag",
        "entity.name.section",
        "support.type",
        "support.class",
        "support.type.property-name",
        "variable.other.property",
        "entity.other.attribute-name",
      ],
      settings: { foreground: functionRole },
    },
    { scope: ["markup.inserted"], settings: { foreground: string } },
    { scope: ["markup.deleted"], settings: { foreground: "var(--editor-favorite)" } },
    { scope: ["markup.heading"], settings: { foreground: keyword, fontStyle: "bold" } },
    { scope: ["markup.bold"], settings: { foreground, fontStyle: "bold" } },
    { scope: ["markup.italic"], settings: { foreground, fontStyle: "italic" } },
  ],
};
