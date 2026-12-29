/**
 * The session state the Vim furniture shares, kept in sessionStorage
 * so whoever needs it reads the same record: registers fill from
 * real yanks, the quickfix list is the last real search and the
 * jumplist is the session's own trail. All three fill without a Vim
 * gesture — a copy, a Telescope search, a plain navigation — so
 * they live here, in a module the shell always loads, and not in
 * the extras that only a gesture brings in (see
 * editorVimExtrasLoader).
 */

export function readSessionJson<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (error) {
    // Blocked storage and a value some older visit left unreadable both
    // mean "no state"; anything else is a bug worth surfacing.
    if (error instanceof SyntaxError) return null;
    if (error instanceof DOMException && error.name === "SecurityError") return null;
    throw error;
  }
}

export function writeSessionJson(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    if (error instanceof DOMException && (error.name === "SecurityError" || error.name === "QuotaExceededError"))
      return;
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Registers: Vim's numbered registers over the session's real yanks.  */
/* ------------------------------------------------------------------ */

const MAX_REGISTERS = 10;
const REGISTERS_KEY = "editor-registers";

/** Newest yank first: register 0 is the latest, 1 the one before. */
export function pushRegister(registers: readonly string[], text: string): string[] {
  if (!text) return [...registers];
  return [text, ...registers.filter((entry) => entry !== text)].slice(0, MAX_REGISTERS);
}

export function readRegisters(): string[] {
  const stored = readSessionJson<unknown>(REGISTERS_KEY);
  return Array.isArray(stored) ? stored.filter((entry): entry is string => typeof entry === "string") : [];
}

export function recordRegister(text: string): void {
  if (!text.trim()) return;
  writeSessionJson(REGISTERS_KEY, pushRegister(readRegisters(), text));
}

/* ------------------------------------------------------------------ */
/* Quickfix: the last Pagefind search, walked with :cnext/:cprev.     */
/* ------------------------------------------------------------------ */

export interface QuickfixItem {
  title: string;
  href: string;
}

export interface QuickfixList {
  query: string;
  items: QuickfixItem[];
  index: number;
}

const QUICKFIX_KEY = "editor-quickfix";
const MAX_QUICKFIX_ITEMS = 50;

export function readQuickfix(): QuickfixList | null {
  const stored = readSessionJson<Partial<QuickfixList>>(QUICKFIX_KEY);
  if (!stored || typeof stored.query !== "string" || !Array.isArray(stored.items)) return null;
  const items = stored.items.filter(
    (item): item is QuickfixItem =>
      typeof item === "object" && item !== null && typeof item.title === "string" && typeof item.href === "string",
  );
  if (items.length === 0) return null;
  const index = typeof stored.index === "number" ? Math.min(items.length - 1, Math.max(-1, stored.index)) : -1;
  return { query: stored.query, items, index };
}

export function writeQuickfix(list: QuickfixList): void {
  writeSessionJson(QUICKFIX_KEY, list);
}

/** An empty result set never erases the last real search. */
export function recordQuickfixResults(query: string, items: readonly QuickfixItem[]): void {
  if (items.length === 0) return;
  writeQuickfix({ query, items: items.slice(0, MAX_QUICKFIX_ITEMS), index: -1 });
}

/* ------------------------------------------------------------------ */
/* Jumplist: this session's own trail, because the browser history    */
/* keys are not the page's to promise.                                */
/* ------------------------------------------------------------------ */

export interface JumplistState {
  entries: string[];
  index: number;
}

const MAX_JUMPLIST = 50;
const JUMPLIST_KEY = "editor-jumplist";

export function pushJumplist(state: JumplistState, path: string): JumplistState {
  if (state.entries[state.index] === path) return state;
  const entries = [...state.entries.slice(0, state.index + 1), path].slice(-MAX_JUMPLIST);
  return { entries, index: entries.length - 1 };
}

export function jumpBack(state: JumplistState): JumplistState {
  return { ...state, index: Math.max(0, state.index - 1) };
}

export function jumpForward(state: JumplistState): JumplistState {
  return { ...state, index: Math.min(state.entries.length - 1, state.index + 1) };
}

export function readJumplist(): JumplistState {
  const stored = readSessionJson<Partial<JumplistState>>(JUMPLIST_KEY);
  if (!stored || !Array.isArray(stored.entries)) return { entries: [], index: -1 };
  const entries = stored.entries.filter((entry): entry is string => typeof entry === "string").slice(-MAX_JUMPLIST);
  const index =
    typeof stored.index === "number" ? Math.min(entries.length - 1, Math.max(-1, stored.index)) : entries.length - 1;
  return { entries, index };
}

export function writeJumplist(state: JumplistState): void {
  writeSessionJson(JUMPLIST_KEY, state);
}

export function recordJumplistVisit(path: string): void {
  writeJumplist(pushJumplist(readJumplist(), path));
}
