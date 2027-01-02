import { TIMINGS } from "@config/timings";
import {
  applySetArguments,
  DEFAULT_SETTINGS,
  formatSettings,
  setArgumentCompletions,
  type EditorSettings,
} from "@scripts/editorSettings";

/**
 * The Vim jokes and the message line they speak through: yank
 * counts, the colorscheme name and ex-command answers share one
 * wording and one polite live region, so announcements never stack
 * up from competing regions and focus never moves to read them.
 */
import { ROUTE_SEGMENTS, type LanguageKey } from "@/config/languages";

export function countYankedLines(text: string): number {
  if (!text) return 0;
  // A trailing newline terminates the last line; it does not open one.
  return text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n").length;
}

function formatYankMessage(lines: number): string | null {
  if (lines === 0) return null;
  return lines === 1 ? "1 line yanked" : `${lines} lines yanked`;
}

/** Clipboard writes carry source text, so their lines are its lines. */
export function yankMessage(text: string): string | null {
  return formatYankMessage(countYankedLines(text));
}

/** One rendered fragment of a selection, in viewport coordinates. */
export interface VisualLineRect {
  top: number;
  height: number;
  width: number;
  /** Landmark region the fragment sits in; rows never merge across regions. */
  region: number;
}

/**
 * Inline fragments of one row overlap most of the smaller fragment,
 * while tight heading rows overlap only a sliver, so half of the
 * smaller height separates the two.
 */
const SAME_LINE_OVERLAP = 0.5;

/**
 * Counts the rendered rows a selection covers. Copied text cannot
 * say this: a paragraph that wraps to three rows copies as one line
 * and the blank line between paragraphs copies as another, so three
 * paragraphs read as five lines while eight rows are on screen.
 * Fragments sharing a row merge however far apart they sit, which
 * keeps a flex row one line; fragments in different landmark
 * regions never merge, which keeps the explorer and the buffer
 * from collapsing into each other when both are selected.
 */
export function countVisualLines(rects: readonly VisualLineRect[]): number {
  // The sort is a total order — tallest, then widest first among
  // fragments sharing a top — so the count cannot depend on the
  // order the fragments arrived in.
  const sorted = rects
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .sort((a, b) => a.region - b.region || a.top - b.top || b.height - a.height || b.width - a.width);
  let lines = 0;
  let region = -1;
  let rowTop = 0;
  let rowBottom = 0;
  for (const rect of sorted) {
    const overlap = Math.min(rect.top + rect.height, rowBottom) - Math.max(rect.top, rowTop);
    const sameRow = rect.region === region && overlap >= SAME_LINE_OVERLAP * Math.min(rect.height, rowBottom - rowTop);
    if (sameRow) {
      rowTop = Math.min(rowTop, rect.top);
      rowBottom = Math.max(rowBottom, rect.top + rect.height);
    } else {
      lines += 1;
      region = rect.region;
      rowTop = rect.top;
      rowBottom = rect.top + rect.height;
    }
  }
  return lines;
}

/**
 * A selection yanks the rows it covers on screen. `visualLines` is
 * null when the selection cannot be measured, as inside a field,
 * and the copied text lines answer instead; a measured zero with
 * real text means the fragments were unavailable, so the text
 * answers there too, while blank space alone stays silent.
 */
export function yankMessageForSelection(text: string, visualLines: number | null): string | null {
  if (!text) return null;
  if (visualLines !== null && visualLines > 0) return formatYankMessage(visualLines);
  if (visualLines === 0 && !text.trim()) return null;
  return yankMessage(text);
}

export function colorschemeMessage(theme: "dark" | "light"): string {
  return `:colorscheme fjp-${theme}`;
}

export interface ExCommandResult {
  message: string;
  kind: "error" | "info";
  /** Set when the command asks for a theme; the caller applies it. */
  theme?: "dark" | "light";
  /** Set when the command opens a buffer; the caller navigates. */
  navigate?: string;
  /** Set when the command closes the current buffer; the caller closes it. */
  closeBuffer?: boolean;
  /** Set when the command names a batch-three action; the extras module carries it out. */
  vimAction?: string;
  /** Set when :set changed a value; the caller persists and applies it. */
  settings?: EditorSettings;
  /** Set when :let @/ assigns the search register; "" clears it. The caller applies it. */
  searchRegister?: string;
}

/** The tags :help can open; a tag outside this list answers E149. */
export const HELP_TAGS = [
  "fjp.es",
  "buffers",
  "ex",
  "folds",
  "quickfix",
  "registers",
  "marks",
  "macros",
  "terminal",
  "search",
  "diff",
  "gitstatus",
] as const;

const E37 = "E37: No write since last change";

/**
 * The names Tab may complete on the ex command line, and the scheme
 * names it may complete after colorscheme/colo. Quit/write aliases
 * (quit, write) still answer when typed in full; completion only
 * offers the short names a Vim hand reaches for first.
 */
const EX_COMMAND_NAMES = [
  "colorscheme",
  "colo",
  "e",
  "edit",
  "q",
  "q!",
  "w",
  "wq",
  "x",
  "cnext",
  "cprev",
  "copen",
  "diff",
  "GitStatus",
  "ls",
  "buffers",
  "registers",
  "reg",
  "marks",
  "jumps",
  "terminal",
  "term",
  "help",
  "set",
  "let",
  "nohlsearch",
  "noh",
];
const EX_SCHEME_NAMES = ["fjp-dark", "fjp-light"];

/**
 * The buffers an ex command can open, by the name each language
 * gives the section. Both languages answer on either site, the way
 * the filenames agree per language everywhere else; the href always
 * stays in the language being read.
 */
interface ExSection {
  names: Record<LanguageKey, string>;
  aliases?: string[];
  href: (lang: LanguageKey) => string;
}

const sectionHref = (key: keyof typeof ROUTE_SEGMENTS) => (lang: LanguageKey) =>
  `/${lang}/${ROUTE_SEGMENTS[key][lang]}`;

const EX_SECTIONS: ExSection[] = [
  { names: { es: "inicio", en: "home" }, href: (lang) => `/${lang}/` },
  {
    names: { es: "experiencia", en: "experience" },
    href: (lang) => `/${lang}/#home-experience-buffer`,
  },
  { names: { es: "sobre-mi", en: "about" }, aliases: ["acerca-de"], href: sectionHref("about") },
  { names: { es: "publicaciones", en: "posts" }, href: sectionHref("posts") },
  { names: { es: "tutoriales", en: "tutorials" }, href: sectionHref("tutorials") },
  { names: { es: "libros", en: "books" }, href: sectionHref("books") },
  {
    names: { es: "estanteria", en: "shelf" },
    href: (lang) => `/${lang}/${ROUTE_SEGMENTS.books[lang]}/${ROUTE_SEGMENTS.shelf[lang]}`,
  },
  {
    names: { es: "estadisticas", en: "stats" },
    href: (lang) => `/${lang}/${ROUTE_SEGMENTS.books[lang]}/${ROUTE_SEGMENTS.stats[lang]}`,
  },
  { names: { es: "autores", en: "authors" }, href: sectionHref("authors") },
  { names: { es: "categorias", en: "categories" }, href: sectionHref("categories") },
  { names: { es: "generos", en: "genres" }, href: sectionHref("genres") },
  { names: { es: "editoriales", en: "publishers" }, href: sectionHref("publishers") },
  { names: { es: "series", en: "series" }, href: sectionHref("series") },
  { names: { es: "retos", en: "challenges" }, href: sectionHref("challenges") },
  { names: { es: "cursos", en: "courses" }, href: sectionHref("courses") },
  { names: { es: "feeds", en: "feeds" }, aliases: ["rss"], href: sectionHref("feeds") },
  { names: { es: "privacidad", en: "privacy" }, href: sectionHref("privacy") },
  { names: { es: "cv", en: "cv" }, href: (lang) => `/${lang}/cv/` },
];

/** Accents are decoration on a command line: :géneros opens generos. */
function normalizeExName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.md$/, "");
}

function exSectionFor(name: string): ExSection | undefined {
  const normalized = normalizeExName(name);
  return EX_SECTIONS.find(
    (section) =>
      normalizeExName(section.names.es) === normalized ||
      normalizeExName(section.names.en) === normalized ||
      section.aliases?.some((alias) => normalizeExName(alias) === normalized),
  );
}

function exSectionCommand(section: ExSection, lang: LanguageKey): ExCommandResult {
  return { message: `:e ${section.names[lang]}.md`, kind: "info", navigate: section.href(lang) };
}

/**
 * The value of a quoted string literal, or null when the text is not
 * exactly one. Double quotes unescape \" and \\; single quotes are
 * literal but for the doubled '' Vim uses as its own escape. The
 * search here is literal text, so every other backslash stays as
 * typed instead of growing an escape language nobody asked for.
 */
function parseLetStringLiteral(rhs: string): string | null {
  const quote = rhs[0];
  if (quote !== '"' && quote !== "'") return null;
  let value = "";
  let index = 1;
  while (index < rhs.length) {
    const char = rhs[index];
    if (quote === '"' && char === "\\" && (rhs[index + 1] === '"' || rhs[index + 1] === "\\")) {
      value += rhs[index + 1];
      index += 2;
      continue;
    }
    if (char === quote) {
      if (quote === "'" && rhs[index + 1] === "'") {
        value += "'";
        index += 2;
        continue;
      }
      // The closing quote must end the line: anything after it is an
      // expression, and expressions are out of scope by design.
      return rhs.slice(index + 1).trim() === "" ? value : null;
    }
    value += char;
    index += 1;
  }
  return null;
}

/**
 * :let knows exactly one variable here, the search register @/ —
 * the one Vim readers reach for to clear a search for good. A text
 * assigns it, "" erases it; every other target or expression is
 * refused in Vim's own voice, with no side effects. This is an
 * assignment, not an expression interpreter.
 */
function letCommandResult(trimmed: string): ExCommandResult {
  const rest = trimmed.slice("let".length).trim();
  const assignment = /^(@\/|@[A-Za-z0-9"]|[A-Za-z_][A-Za-z0-9_]*(?::[A-Za-z_][A-Za-z0-9_]*)?)\s*=\s*([\s\S]*)$/.exec(
    rest,
  );
  if (!assignment) return { message: `E15: Invalid expression: ${rest}`, kind: "error" };
  const [, target, rhsRaw] = assignment;
  if (target !== "@/") {
    if (target.startsWith("@")) {
      return { message: `E354: Invalid register name: '${target.slice(1)}'`, kind: "error" };
    }
    return { message: `E121: Undefined variable: ${target}`, kind: "error" };
  }
  const rhs = rhsRaw.trim();
  const literal = parseLetStringLiteral(rhs);
  if (literal !== null) return { message: "", kind: "info", searchRegister: literal };
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(rhs)) {
    return { message: `E121: Undefined variable: ${rhs}`, kind: "error" };
  }
  return { message: `E15: Invalid expression: ${rhs || rest}`, kind: "error" };
}

/** Every full command line the typed prefix could still become. */
export function exCommandCompletions(command: string, lang: LanguageKey = "es"): string[] {
  const scheme = /^(colorscheme|colo)\s+(\S*)$/.exec(command);
  if (scheme) {
    return EX_SCHEME_NAMES.filter((name) => name.startsWith(scheme[2])).map((name) => `${scheme[1]} ${name}`);
  }
  const help = /^help\s+(\S*)$/.exec(command);
  if (help) {
    return HELP_TAGS.filter((tag) => tag.startsWith(help[1])).map((tag) => `help ${tag}`);
  }
  const file = /^(e|edit)\s+(\S*)$/.exec(command);
  if (file) {
    return EX_SECTIONS.map((section) => `${section.names[lang]}.md`)
      .filter((name) => name.startsWith(file[2]))
      .map((name) => `${file[1]} ${name}`);
  }
  if (/^set\s/.test(command)) return setArgumentCompletions(command);
  const letTarget = /^let\s+(\S*)$/.exec(command);
  if (letTarget) return "@/".startsWith(letTarget[1]) ? ["let @/"] : [];
  if (/^let\s+@\/\s*=\s*$/.test(command)) return ['let @/ = ""'];
  if (/^let\s+@\/\s*=\s*""\s*$/.test(command)) return ['let @/ = ""'];
  if (/\s/.test(command)) return [];
  const names = [...EX_COMMAND_NAMES, ...EX_SECTIONS.map((section) => section.names[lang])];
  return [...new Set(names)].filter((name) => name.startsWith(command));
}

/** The longest prefix every candidate shares; Tab lands there first. */
export function commonPrefix(values: string[]): string {
  if (values.length === 0) return "";
  let prefix = values[0];
  for (const value of values.slice(1)) {
    while (!value.startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  return prefix;
}

/**
 * `currentBufferFile` names the closable buffer being read, or null
 * on a pinned one (home, experience) and anywhere without a
 * bufferline: :q only closes what the tab bar lets the reader close.
 */
export function exCommandResult(
  command: string,
  lang: LanguageKey,
  currentTheme: "dark" | "light" = "dark",
  currentBufferFile: string | null = null,
  settings: EditorSettings = DEFAULT_SETTINGS,
): ExCommandResult | null {
  const trimmed = command.trim();
  if (!trimmed) return null;
  const es = lang === "es";
  const [name, ...args] = trimmed.split(/\s+/);
  if (name === "colorscheme" || name === "colo") {
    if (args.length === 0) return { message: `fjp-${currentTheme}`, kind: "info" };
    const scheme = args.join(" ");
    if (scheme === "fjp-dark" || scheme === "fjp-light") {
      const theme = scheme === "fjp-light" ? "light" : "dark";
      return { message: colorschemeMessage(theme), kind: "info", theme };
    }
    return { message: `E185: Cannot find color scheme '${scheme}'`, kind: "error" };
  }
  if (name === "set") {
    if (args.length === 0) return { message: formatSettings(settings), kind: "info" };
    const outcome = applySetArguments(args, settings);
    if (outcome.error) {
      // Vim applies the arguments before the bad one and keeps them.
      return outcome.changed
        ? { message: outcome.error, kind: "error", settings: outcome.settings }
        : { message: outcome.error, kind: "error" };
    }
    if (!outcome.changed && outcome.queries.length === 0) return null;
    const result: ExCommandResult = { message: outcome.queries.join("  "), kind: "info" };
    if (outcome.changed) result.settings = outcome.settings;
    return result;
  }
  if (name === "let") return letCommandResult(trimmed);
  if (trimmed === "nohlsearch" || trimmed === "noh") {
    return { message: "", kind: "info", vimAction: "search-suspend" };
  }
  if (trimmed === "q" || trimmed === "quit") {
    if (currentBufferFile) return { message: "", kind: "info", closeBuffer: true };
    return { message: `${E37} (add ! to override)`, kind: "error" };
  }
  if (trimmed === "q!" || trimmed === "quit!") {
    if (currentBufferFile) return { message: `:bdelete ${currentBufferFile}`, kind: "info", closeBuffer: true };
    return {
      message: es ? `${E37} — ni con !, este búfer se queda` : `${E37} — not even with !, this buffer stays`,
      kind: "error",
    };
  }
  if (trimmed === "wq" || trimmed === "wq!" || trimmed === "x" || trimmed === "ZZ") {
    return {
      message: es
        ? `${E37} — y no hay dónde escribir: búfer de solo lectura`
        : `${E37} — and nowhere to write: read-only buffer`,
      kind: "error",
    };
  }
  if (trimmed === "w" || trimmed === "write") {
    return {
      message: es
        ? "E212: Can't open file for writing — búfer de solo lectura"
        : "E212: Can't open file for writing — read-only buffer",
      kind: "error",
    };
  }
  if (name === "e" || name === "edit") {
    if (args.length === 0) return { message: "E32: No file name", kind: "error" };
    const file = args.join(" ");
    // A site path opens as typed; anything else must name a buffer,
    // so the command line can never leave the site.
    if (/^\/(es|en)(\/[a-z0-9-]+)*\/?(#[a-z0-9-]+)?$/.test(file)) {
      return { message: `:e ${file}`, kind: "info", navigate: file };
    }
    const section = args.length === 1 ? exSectionFor(file) : undefined;
    if (section) return exSectionCommand(section, lang);
    return { message: `E484: Can't open file ${file}`, kind: "error" };
  }
  if (trimmed === "cnext") return { message: "", kind: "info", vimAction: "quickfix-next" };
  if (trimmed === "cprev") return { message: "", kind: "info", vimAction: "quickfix-prev" };
  if (trimmed === "copen") return { message: "", kind: "info", vimAction: "quickfix-open" };
  if (name === "registers" || name === "reg") {
    return { message: "", kind: "info", vimAction: args.length > 0 ? `registers:${args[0]}` : "registers" };
  }
  if (trimmed === "marks") return { message: "", kind: "info", vimAction: "marks" };
  if (trimmed === "jumps") return { message: "", kind: "info", vimAction: "jumps" };
  if (trimmed === "terminal" || trimmed === "term") return { message: "", kind: "info", vimAction: "terminal" };
  if (trimmed === "diff") return { message: "", kind: "info", vimAction: "diff" };
  if (trimmed === "GitStatus") return { message: "", kind: "info", vimAction: "git-status" };
  if (trimmed === "ls" || trimmed === "buffers") return { message: "", kind: "info", vimAction: "buffers" };
  if (name === "help") {
    const tag = args.join(" ") || "fjp.es";
    if ((HELP_TAGS as readonly string[]).includes(tag)) return { message: "", kind: "info", vimAction: `help:${tag}` };
    return { message: `E149: Sorry, no help for ${tag}`, kind: "error" };
  }
  const section = args.length === 0 ? exSectionFor(name) : undefined;
  if (section) return exSectionCommand(section, lang);
  return { message: `E492: Not an editor command: ${trimmed}`, kind: "error" };
}

export type EditorMessageKind = "info" | "error" | "command";

let hideTimer: ReturnType<typeof setTimeout> | undefined;

function messageElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-editor-message]");
}

export function hideEditorMessage(): void {
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = undefined;
  const element = messageElement();
  if (!element) return;
  element.dataset.visible = "false";
  element.textContent = "";
}

export function showEditorMessage(
  text: string,
  kind: EditorMessageKind = "info",
  options: { sticky?: boolean } = {},
): void {
  const element = messageElement();
  if (!element) return;
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = undefined;
  element.dataset.kind = kind;
  // Clearing first makes a repeated message announce again instead of
  // reading as the same live-region text the reader already heard.
  element.textContent = "";
  element.dataset.visible = "true";
  element.textContent = text;
  if (!options.sticky) {
    hideTimer = setTimeout(hideEditorMessage, TIMINGS.EDITOR_MESSAGE_MS);
  }
}

/** The selected text of a focused field, or null outside one. */
function fieldSelection(): string | null {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    const { selectionStart, selectionEnd, value } = active;
    if (selectionStart !== null && selectionEnd !== null && selectionEnd > selectionStart) {
      return value.slice(selectionStart, selectionEnd);
    }
  }
  return null;
}

function copiedText(): string {
  return fieldSelection() ?? window.getSelection()?.toString() ?? "";
}

const REGION_SELECTOR = "aside, main, header, footer, nav, dialog";

/**
 * Measures the rows the current selection covers, or null inside a
 * field, where the selection has no rendered fragments to measure.
 * The range's own rects include block boxes spanning whole
 * paragraphs, so the fragments come from each selected text node;
 * decorative text the copy leaves out (user-select: none) is left
 * out here too, so the count matches the text that was yanked.
 */
function selectionVisualLines(): number | null {
  if (fieldSelection() !== null) return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const rects: VisualLineRect[] = [];
  const regions = new Map<Element, number>();
  const selectable = new Map<Element, boolean>();
  const regionOf = (element: Element): number => {
    const landmark = element.closest(REGION_SELECTOR);
    if (!landmark) return 0;
    let region = regions.get(landmark);
    if (region === undefined) {
      region = regions.size + 1;
      regions.set(landmark, region);
    }
    return region;
  };
  const isSelectable = (element: Element): boolean => {
    let result = selectable.get(element);
    if (result === undefined) {
      result = getComputedStyle(element).userSelect !== "none";
      selectable.set(element, result);
    }
    return result;
  };
  for (let index = 0; index < selection.rangeCount; index += 1) {
    const range = selection.getRangeAt(index);
    const root = range.commonAncestorContainer;
    const textNodes: Text[] = [];
    if (root instanceof Text) {
      textNodes.push(root);
    } else {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node: Node): number =>
          range.intersectsNode(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
      });
      let node = walker.nextNode();
      while (node) {
        textNodes.push(node as Text);
        node = walker.nextNode();
      }
    }
    for (const textNode of textNodes) {
      const parent = textNode.parentElement;
      if (!parent || !isSelectable(parent)) continue;
      const start = textNode === range.startContainer ? range.startOffset : 0;
      const end = textNode === range.endContainer ? range.endOffset : textNode.length;
      if (end <= start) continue;
      const fragment = document.createRange();
      fragment.setStart(textNode, start);
      fragment.setEnd(textNode, end);
      const region = regionOf(parent);
      for (const rect of fragment.getClientRects()) {
        rects.push({ top: rect.top, height: rect.height, width: rect.width, region });
      }
    }
  }
  return countVisualLines(rects);
}

let yankBound = false;

/**
 * Reports every copy the way Vim reports a yank, without touching
 * the clipboard: a selection copied or cut anywhere on the page
 * (prose, a feed address, the search prompt) fires copy/cut here,
 * and clipboard-API writes report through editor:yank below.
 * Copying a link address from the browser menu fires neither, so
 * that one stays silent by the browser's design, not by omission.
 */
export function bindYankMessage(): void {
  if (yankBound) return;
  yankBound = true;
  const reportSelection = (): void => {
    const message = yankMessageForSelection(copiedText(), selectionVisualLines());
    if (message) showEditorMessage(message);
  };
  document.addEventListener("copy", reportSelection);
  document.addEventListener("cut", reportSelection);
  // The code-block script stays import-free so it can inline; it
  // reports its clipboard writes through this event instead.
  document.addEventListener("editor:yank", (event) => {
    reportYank((event as CustomEvent<string>).detail ?? "");
  });
}

/** Code blocks copy through the clipboard API, which fires no copy event. */
export function reportYank(text: string): void {
  const message = yankMessage(text);
  if (message) showEditorMessage(message);
}

export type EditorMode = "normal" | "insert" | "visual";

/**
 * The statusline mode follows what the reader is doing: typing in a
 * field is INSERT, a selection outside one is VISUAL, and selecting
 * inside the search prompt is still typing there.
 */
export function editorModeFor(state: { textFieldFocused: boolean; hasSelection: boolean }): EditorMode {
  if (state.textFieldFocused) return "insert";
  return state.hasSelection ? "visual" : "normal";
}

const TEXT_FIELD_SELECTOR =
  "textarea, [contenteditable='true'], input:not([type='checkbox']):not([type='radio']):not([type='button']):not([type='submit']):not([type='reset']):not([type='file']):not([type='range']):not([type='color'])";

let modeBound = false;

/**
 * Paints the mode segment from focus and selection. The label names
 * the mode in words, so the colour change is never the only signal,
 * and nothing is announced: mode flips are chrome, not news.
 */
export function bindEditorMode(): void {
  const update = (): void => {
    const active = document.activeElement;
    const selection = window.getSelection();
    const mode = editorModeFor({
      textFieldFocused: active instanceof HTMLElement && active.matches(TEXT_FIELD_SELECTOR),
      hasSelection: Boolean(selection && !selection.isCollapsed && selection.toString()),
    });
    for (const segment of document.querySelectorAll<HTMLElement>("[data-editor-mode]")) {
      segment.dataset.editorMode = mode;
      segment.textContent = mode.toUpperCase();
    }
  };
  update();
  if (modeBound) return;
  modeBound = true;
  document.addEventListener("focusin", update);
  document.addEventListener("focusout", () => requestAnimationFrame(update));
  document.addEventListener("selectionchange", update);
  document.addEventListener("astro:after-swap", update);
  document.addEventListener("astro:page-load", update);
}

/**
 * The ruler at the right edge of the statusline: how far the
 * reading buffer is scrolled, in the words Vim uses — Top when the
 * first line shows, Bot when the last one does, All when the whole
 * buffer fits, a percentage in between. Pure text from the three
 * measures of the pane, so it can be tested without a layout.
 */
export function rulerText(scrollTop: number, clientHeight: number, scrollHeight: number): string {
  if (scrollHeight <= clientHeight) return "All";
  if (scrollTop <= 0) return "Top";
  if (scrollTop + clientHeight >= scrollHeight - 1) return "Bot";
  const percent = Math.round((scrollTop / (scrollHeight - clientHeight)) * 100);
  return `${Math.min(99, Math.max(1, percent))}%`;
}

let rulerBound = false;

/**
 * Keeps the shell ruler honest as the buffer scrolls. The scroll
 * listener is captured at the document because the buffer is the
 * scroller and its scroll events do not bubble; the elements are
 * re-read on every update because client navigation swaps them.
 */
export function bindEditorRuler(): void {
  const update = (): void => {
    const ruler = document.querySelector<HTMLElement>("[data-editor-ruler]");
    const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
    if (!ruler || !buffer) return;
    ruler.textContent = rulerText(buffer.scrollTop, buffer.clientHeight, buffer.scrollHeight);
  };
  update();
  if (rulerBound) return;
  rulerBound = true;
  document.addEventListener("scroll", update, { capture: true, passive: true });
  document.addEventListener("astro:page-load", update);
  window.addEventListener("resize", update);
}
