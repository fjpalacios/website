/**
 * hlsearch for a site that is read, not edited. A search — arriving
 * from the Telescope results or typed after `/` — leaves its matches
 * painted on the reading body, and n/N walk them the way Vim walks
 * them: with a count, wrap notices and honest errors.
 *
 * The paint prefers the CSS Custom Highlight API, which styles
 * ranges without touching the DOM: Pagefind's index, the fold state
 * and scroll restoration all keep working because nothing moved.
 * Where the API is missing, matches are wrapped in <mark> elements
 * that unwrap cleanly. The pattern matches the way Pagefind itself
 * matches — case and accents folded — because a highlight that
 * cannot find "informatica" in "Informática" would be lying about
 * the search that brought the reader here.
 */
import { readSettings } from "@scripts/editorSettings";
import { showEditorMessage } from "@scripts/editorVim";

const PATTERN_KEY = "editor-search-pattern";
const JUMP_KEY = "editor-search-jump";
const HIGHLIGHT_NAME = "fjp-search";
const CURRENT_HIGHLIGHT_NAME = "fjp-search-current";
const MAX_FALLBACK_MARKS = 1000;
const EXCLUDED_SELECTOR = "[data-pagefind-ignore], [aria-hidden='true'], script, style, noscript, template";

interface StoredPattern {
  pattern: string;
  terms: string[];
}

interface FoldedText {
  folded: string;
  /** offsets[i] is the source index the i-th folded character came from. */
  offsets: number[];
}

/**
 * Folds case and accents the way Pagefind does, remembering where
 * every folded character came from so a match in the folded string
 * maps back to exact source offsets.
 */
export function foldSearchText(text: string): FoldedText {
  let folded = "";
  const offsets: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const foldedChar = text[index]
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    for (let k = 0; k < foldedChar.length; k += 1) offsets.push(index);
    folded += foldedChar;
  }
  return { folded, offsets };
}

/** Literal ranges of every term in one text, in document order, overlaps dropped. */
export function termRangesInText(text: string, terms: readonly string[]): { start: number; end: number }[] {
  const foldedTerms = terms.map((term) => foldSearchText(term).folded).filter((term) => term.length > 0);
  if (foldedTerms.length === 0) return [];
  const { folded, offsets } = foldSearchText(text);
  const found: { start: number; end: number }[] = [];
  for (const term of foldedTerms) {
    let from = 0;
    for (;;) {
      const hit = folded.indexOf(term, from);
      if (hit === -1) break;
      found.push({ start: offsets[hit], end: offsets[hit + term.length - 1] + 1 });
      from = hit + 1;
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: { start: number; end: number }[] = [];
  let lastEnd = -1;
  for (const range of found) {
    if (range.start >= lastEnd) {
      merged.push(range);
      lastEnd = range.end;
    }
  }
  return merged;
}

/** A Telescope query paints every word it carried, once each. */
export function splitSearchTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .split(/\s+/)
        .map((term) => term.trim())
        .filter(Boolean),
    ),
  ];
}

/**
 * Every match range under the given roots. Folded (hidden) content is
 * included on purpose: a match inside a closed fold still counts, and
 * jumping to it asks the folds to open.
 */
export function findSearchRanges(roots: readonly Element[], terms: readonly string[]): Range[] {
  const ranges: Range[] = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node: Node): number {
        const text = node as Text;
        const parent = text.parentElement;
        if (!parent || parent.closest(EXCLUDED_SELECTOR)) return NodeFilter.FILTER_REJECT;
        return text.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    let current = walker.nextNode();
    while (current) {
      const text = current as Text;
      for (const { start, end } of termRangesInText(text.data, terms)) {
        const range = document.createRange();
        range.setStart(text, start);
        range.setEnd(text, end);
        ranges.push(range);
      }
      current = walker.nextNode();
    }
  }
  return ranges;
}

function highlightApiAvailable(): boolean {
  return typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight === "function";
}

/** The reading body of the shell; on the CV, its own buffer is the body. */
function searchScope(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>("[data-pagefind-body]") ?? document.querySelector<HTMLElement>(".cv__buffer")
  );
}

function pageLanguage(): "es" | "en" {
  return document.documentElement.lang?.startsWith("en") ? "en" : "es";
}

let storedPattern: StoredPattern | null | undefined;
let suspended = false;
let ranges: Range[] = [];
let marks: HTMLElement[] = [];
let currentIndex = -1;
let painted = false;
let paintedWithFallback = false;

function ensurePattern(): StoredPattern | null {
  if (storedPattern !== undefined) return storedPattern;
  storedPattern = null;
  try {
    const raw = window.sessionStorage.getItem(PATTERN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPattern>;
      if (typeof parsed.pattern === "string" && Array.isArray(parsed.terms)) {
        storedPattern = {
          pattern: parsed.pattern,
          terms: parsed.terms.filter((term): term is string => typeof term === "string"),
        };
      }
    }
  } catch {
    storedPattern = null;
  }
  return storedPattern;
}

function setPattern(pattern: string, terms: string[]): void {
  storedPattern = { pattern, terms };
  try {
    window.sessionStorage.setItem(PATTERN_KEY, JSON.stringify(storedPattern));
  } catch {
    // A blocked store keeps the pattern for this page only.
  }
}

function unpaint(): void {
  if (!painted) return;
  if (highlightApiAvailable() && !paintedWithFallback) {
    CSS.highlights.delete(HIGHLIGHT_NAME);
    CSS.highlights.delete(CURRENT_HIGHLIGHT_NAME);
  }
  for (const mark of marks) {
    const parent = mark.parentNode;
    if (!parent) continue;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  }
  marks = [];
  painted = false;
  // Unwrapping moved the text nodes the ranges pointed into, so a
  // fallback paint leaves no ranges behind: they are recomputed.
  if (paintedWithFallback) ranges = [];
  paintedWithFallback = false;
}

function paint(): void {
  unpaint();
  const pattern = ensurePattern();
  if (!pattern || suspended || !readSettings().hlsearch || ranges.length === 0) return;
  if (highlightApiAvailable()) {
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
    painted = true;
    paintedWithFallback = false;
  } else {
    for (const range of ranges) {
      if (marks.length >= MAX_FALLBACK_MARKS) break;
      const mark = document.createElement("mark");
      mark.className = "editor-search-mark";
      try {
        range.surroundContents(mark);
        marks.push(mark);
      } catch {
        // A range crossing an element boundary stays unpainted.
      }
    }
    painted = marks.length > 0;
    paintedWithFallback = painted;
  }
  paintCurrent();
}

function paintCurrent(): void {
  if (!painted) return;
  if (highlightApiAvailable() && !paintedWithFallback) {
    const current = currentIndex >= 0 ? ranges[currentIndex] : undefined;
    if (current) CSS.highlights.set(CURRENT_HIGHLIGHT_NAME, new Highlight(current));
    else CSS.highlights.delete(CURRENT_HIGHLIGHT_NAME);
  } else {
    marks.forEach((mark, index) => {
      mark.classList.toggle("editor-search-mark--current", index === currentIndex);
    });
  }
}

function computeMatches(): void {
  unpaint();
  currentIndex = -1;
  const pattern = ensurePattern();
  const scope = searchScope();
  ranges = pattern && scope ? findSearchRanges([scope], pattern.terms) : [];
}

/** Recomputes and repaints for the current page: page loads and :set changes land here. */
export function refreshSearchHighlights(): void {
  computeMatches();
  paint();
}

/** :nohlsearch — the paint goes away, the pattern stays for n. */
export function suspendSearchHighlight(): void {
  suspended = true;
  unpaint();
}

/**
 * :let @/ = "…" — the register itself changes hands. A text becomes
 * the pattern where it stands (painted if hlsearch allows, unjumped,
 * the way Vim leaves it), and "" erases the pattern from the session
 * for good: the paint goes, a reload paints nothing, and n answers
 * E35 — the erasure :nohlsearch deliberately is not.
 */
export function assignSearchRegister(value: string): void {
  if (value === "") {
    storedPattern = null;
    try {
      window.sessionStorage.removeItem(PATTERN_KEY);
    } catch {
      // A blocked store cannot resurrect what memory already dropped.
    }
    suspended = false;
    ranges = [];
    currentIndex = -1;
    unpaint();
    return;
  }
  suspended = false;
  setPattern(value, [value]);
  computeMatches();
  paint();
}

function indexAtOrAfterReadingLine(): number {
  const scope = searchScope();
  if (!scope || ranges.length === 0) return -1;
  const box = scope.getBoundingClientRect();
  for (let index = 0; index < ranges.length; index += 1) {
    const rect = (marks[index] ?? ranges[index]).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (rect.bottom > box.top + 1) return index;
  }
  return 0;
}

function revealMatch(index: number): void {
  const range = ranges[index];
  if (!range) return;
  const scope = searchScope();
  if (!scope) return;
  let rect = (marks[index] ?? range).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    // No rects means a closed fold owns the match; the folds module
    // opens it, then the range measures for real.
    const host = range.startContainer.parentElement;
    if (host) document.dispatchEvent(new CustomEvent<Element>("editor:reveal-fold", { detail: host }));
    rect = (marks[index] ?? range).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
  }
  const box = scope.getBoundingClientRect();
  scope.scrollTop += rect.top - box.top - scope.clientHeight / 3;
}

function setCurrent(index: number, scroll: boolean): void {
  currentIndex = index;
  paintCurrent();
  if (scroll) revealMatch(index);
}

function announceCount(wrapNote: string | null): void {
  const pattern = ensurePattern();
  if (!pattern || ranges.length === 0 || currentIndex < 0) return;
  const counted =
    pageLanguage() === "es" ? `[${currentIndex + 1} de ${ranges.length}]` : `[${currentIndex + 1} of ${ranges.length}]`;
  showEditorMessage(wrapNote ? `${wrapNote} ${counted}` : `/${pattern.pattern} ${counted}`);
}

/** `/pattern` fixed with Enter: highlight, jump to the first match ahead, count it. */
export function executeSearch(rawPattern: string): void {
  const patternText = rawPattern.trim();
  if (patternText) {
    setPattern(patternText, [patternText]);
  } else if (!ensurePattern()) {
    showEditorMessage("E35: No previous regular expression", "error");
    return;
  }
  suspended = false;
  computeMatches();
  paint();
  const pattern = ensurePattern();
  if (ranges.length === 0 || !pattern) {
    showEditorMessage(`E486: Pattern not found: ${pattern?.pattern ?? patternText}`, "error");
    return;
  }
  setCurrent(Math.max(indexAtOrAfterReadingLine(), 0), true);
  announceCount(null);
}

/** n and N: the next match, wrapping with Vim's own notices. */
export function nextSearchMatch(delta: 1 | -1): void {
  const pattern = ensurePattern();
  if (!pattern) {
    showEditorMessage("E35: No previous regular expression", "error");
    return;
  }
  suspended = false;
  if (ranges.length === 0) computeMatches();
  if (ranges.length === 0) {
    showEditorMessage(`E486: Pattern not found: ${pattern.pattern}`, "error");
    return;
  }
  paint();
  // A fallback paint unwraps its own marks and drops the ranges
  // they pointed into, so a walk that paints twice (page load, then
  // n) would find nothing left to walk; recompute and repaint.
  if (ranges.length === 0) {
    computeMatches();
    paint();
  }
  let next = currentIndex + delta;
  let wrapNote: string | null = null;
  if (next >= ranges.length) {
    next = 0;
    wrapNote = "search hit BOTTOM, continuing at TOP";
  } else if (next < 0) {
    next = ranges.length - 1;
    wrapNote = "search hit TOP, continuing at BOTTOM";
  }
  setCurrent(next, true);
  announceCount(wrapNote);
}

let bound = false;

export function bindEditorSearch(): void {
  if (bound) return;
  bound = true;

  // A click on a Telescope result is what "arriving from a search"
  // means: capture it before the modal closes, while its input still
  // holds the query. The modal's Enter path clicks the same link, so
  // mouse and keyboard arrive through this one hook.
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element | null;
      const link = target?.closest?.(".pagefind-ui__result-link");
      if (!link) return;
      const input = document.querySelector<HTMLInputElement>("#searchModal .pagefind-ui__search-input");
      const query = input?.value.trim() ?? "";
      if (!query) return;
      setPattern(query, splitSearchTerms(query));
      suspended = false;
      try {
        window.sessionStorage.setItem(JUMP_KEY, "1");
      } catch {
        // The arrival jump is a nicety; the paint still happens.
      }
    },
    { capture: true },
  );

  document.addEventListener("astro:page-load", () => {
    let jump = false;
    try {
      jump = window.sessionStorage.getItem(JUMP_KEY) === "1";
      if (jump) window.sessionStorage.removeItem(JUMP_KEY);
    } catch {
      jump = false;
    }
    computeMatches();
    paint();
    if (jump && ranges.length > 0) {
      setCurrent(Math.max(indexAtOrAfterReadingLine(), 0), true);
      announceCount(null);
    }
  });
}
