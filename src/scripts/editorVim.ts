import { TIMINGS } from "@config/timings";

/**
 * The Vim jokes and the message line they speak through: yank
 * counts, the colorscheme name and ex-command answers share one
 * wording and one polite live region, so announcements never stack
 * up from competing regions and focus never moves to read them.
 */
import type { LanguageKey } from "@/config/languages";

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
  const sorted = rects
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .sort((a, b) => a.region - b.region || a.top - b.top);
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
}

const E37 = "E37: No write since last change";

/**
 * The names Tab may complete on the ex command line, and the scheme
 * names it may complete after colorscheme/colo. Quit/write aliases
 * (quit, write) still answer when typed in full; completion only
 * offers the short names a Vim hand reaches for first.
 */
const EX_COMMAND_NAMES = ["colorscheme", "colo", "q", "q!", "w", "wq", "x"];
const EX_SCHEME_NAMES = ["fjp-dark", "fjp-light"];

/** Every full command line the typed prefix could still become. */
export function exCommandCompletions(command: string): string[] {
  const argument = /^(colorscheme|colo)\s+(\S*)$/.exec(command);
  if (argument) {
    return EX_SCHEME_NAMES.filter((scheme) => scheme.startsWith(argument[2])).map(
      (scheme) => `${argument[1]} ${scheme}`,
    );
  }
  if (/\s/.test(command)) return [];
  return EX_COMMAND_NAMES.filter((name) => name.startsWith(command));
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

export function exCommandResult(
  command: string,
  lang: LanguageKey,
  currentTheme: "dark" | "light" = "dark",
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
  if (trimmed === "q" || trimmed === "quit") {
    return { message: `${E37} (add ! to override)`, kind: "error" };
  }
  if (trimmed === "q!" || trimmed === "quit!") {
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
