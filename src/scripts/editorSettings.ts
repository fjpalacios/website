/**
 * The reader's own editor settings, the ones `:set` moves. Only four
 * options exist because only four change something real on this site:
 * the colorcolumn band on reading pages, the reading measure, the soft
 * wrap of code blocks and the search highlighting. Anything else —
 * `number` included — answers E518 instead of pretending.
 *
 * The values persist per reader and are applied by pointing the design
 * tokens at other tokens or measures: this module never writes a style
 * of its own, it only chooses which token wins.
 */

export interface EditorSettings {
  colorcolumn: number;
  textwidth: number;
  wrap: boolean;
  hlsearch: boolean;
}

export type SetOptionName = "colorcolumn" | "textwidth" | "wrap" | "hlsearch";

type BooleanOptionName = "wrap" | "hlsearch";

export const SETTINGS_STORAGE_KEY = "editor-settings";

/** The reading measures the token system defines; textwidth steps through them. */
export const TEXTWIDTH_MEASURES: readonly number[] = [62, 76, 84, 92];

const TEXTWIDTH_TOKENS: Readonly<Record<number, string>> = {
  62: "var(--measure-compact)",
  76: "var(--measure-narrow)",
  84: "var(--measure-reading)",
  92: "var(--measure-wide)",
};

const MAX_COLORCOLUMN = 999;

export const DEFAULT_SETTINGS: EditorSettings = {
  colorcolumn: 80,
  textwidth: 84,
  wrap: true,
  hlsearch: true,
};

export const SET_OPTION_NAMES: readonly SetOptionName[] = ["colorcolumn", "textwidth", "wrap", "hlsearch"];

const BOOLEAN_OPTION_NAMES: readonly BooleanOptionName[] = ["wrap", "hlsearch"];

const OPTION_ALIASES: Readonly<Record<string, SetOptionName>> = {
  colorcolumn: "colorcolumn",
  cc: "colorcolumn",
  textwidth: "textwidth",
  tw: "textwidth",
  wrap: "wrap",
  hlsearch: "hlsearch",
  hls: "hlsearch",
};

export function optionForName(raw: string): SetOptionName | null {
  return OPTION_ALIASES[raw] ?? null;
}

function isBooleanOption(name: SetOptionName): name is BooleanOptionName {
  return (BOOLEAN_OPTION_NAMES as readonly string[]).includes(name);
}

function withBoolean(settings: EditorSettings, name: BooleanOptionName, value: boolean): EditorSettings {
  return name === "wrap" ? { ...settings, wrap: value } : { ...settings, hlsearch: value };
}

export function formatOption(settings: EditorSettings, name: SetOptionName): string {
  switch (name) {
    case "colorcolumn":
      return `colorcolumn=${settings.colorcolumn}`;
    case "textwidth":
      return `textwidth=${settings.textwidth}`;
    case "wrap":
      return settings.wrap ? "wrap" : "nowrap";
    case "hlsearch":
      return settings.hlsearch ? "hlsearch" : "nohlsearch";
  }
}

/** Bare `:set`, the way Vim prints it: values with =, booleans bare or no-prefixed. */
export function formatSettings(settings: EditorSettings): string {
  return SET_OPTION_NAMES.map((name) => formatOption(settings, name)).join("  ");
}

export interface SetOutcome {
  settings: EditorSettings;
  changed: boolean;
  queries: string[];
  error: string | null;
}

/**
 * Applies `:set` arguments in order, the way Vim does: each valid
 * argument lands, the first invalid one stops the line with its error
 * and keeps whatever already applied.
 */
export function applySetArguments(args: readonly string[], current: EditorSettings): SetOutcome {
  let settings: EditorSettings = { ...current };
  let changed = false;
  const queries: string[] = [];
  const fail = (error: string): SetOutcome => ({ settings, changed, queries, error });

  for (const arg of args) {
    const equals = arg.indexOf("=");
    if (equals > 0) {
      const name = optionForName(arg.slice(0, equals));
      if (!name) return fail(`E518: Unknown option: ${arg}`);
      if (isBooleanOption(name)) return fail(`E474: Invalid argument: ${arg}`);
      const rawValue = arg.slice(equals + 1);
      if (!/^-?\d+$/.test(rawValue)) return fail(`E521: Number required after =: ${arg}`);
      const value = Number.parseInt(rawValue, 10);
      if (name === "colorcolumn") {
        if (value < 0 || value > MAX_COLORCOLUMN) return fail(`E474: Invalid argument: ${arg}`);
        if (settings.colorcolumn !== value) {
          settings = { ...settings, colorcolumn: value };
          changed = true;
        }
      } else {
        if (!TEXTWIDTH_MEASURES.includes(value)) return fail(`E474: Invalid argument: ${arg}`);
        if (settings.textwidth !== value) {
          settings = { ...settings, textwidth: value };
          changed = true;
        }
      }
      continue;
    }

    if (arg.length > 1 && arg.endsWith("?")) {
      const name = optionForName(arg.slice(0, -1));
      if (!name) return fail(`E518: Unknown option: ${arg}`);
      queries.push(formatOption(settings, name));
      continue;
    }

    if (arg.length > 1 && arg.endsWith("!")) {
      const name = optionForName(arg.slice(0, -1));
      if (!name) return fail(`E518: Unknown option: ${arg}`);
      if (!isBooleanOption(name)) return fail(`E474: Invalid argument: ${arg}`);
      settings = withBoolean(settings, name, !settings[name]);
      changed = true;
      continue;
    }

    const direct = optionForName(arg);
    if (direct) {
      if (isBooleanOption(direct)) {
        if (!settings[direct]) {
          settings = withBoolean(settings, direct, true);
          changed = true;
        }
      } else {
        queries.push(formatOption(settings, direct));
      }
      continue;
    }

    if (arg.startsWith("inv")) {
      const name = optionForName(arg.slice(3));
      if (name) {
        if (!isBooleanOption(name)) return fail(`E474: Invalid argument: ${arg}`);
        settings = withBoolean(settings, name, !settings[name]);
        changed = true;
        continue;
      }
    }

    if (arg.startsWith("no")) {
      const name = optionForName(arg.slice(2));
      if (name && isBooleanOption(name)) {
        if (settings[name]) {
          settings = withBoolean(settings, name, false);
          changed = true;
        }
        continue;
      }
      return fail(`E518: Unknown option: ${arg}`);
    }

    return fail(`E518: Unknown option: ${arg}`);
  }

  return { settings, changed, queries, error: null };
}

/** Tab completion for a `:set` line: option names, then values after =. */
export function setArgumentCompletions(command: string): string[] {
  const match = /^set\s+(.*)$/.exec(command);
  if (!match) return [];
  const tail = match[1];
  const lastSpace = tail.lastIndexOf(" ");
  const head = lastSpace === -1 ? "set " : `set ${tail.slice(0, lastSpace + 1)}`;
  const word = lastSpace === -1 ? tail : tail.slice(lastSpace + 1);

  const equals = word.indexOf("=");
  if (equals > 0) {
    const name = optionForName(word.slice(0, equals));
    if (!name || isBooleanOption(name)) return [];
    const typed = word.slice(equals + 1);
    const values = name === "textwidth" ? TEXTWIDTH_MEASURES.map(String) : ["0", "80"];
    const stem = `${head}${word.slice(0, equals + 1)}`;
    return values.filter((value) => value.startsWith(typed)).map((value) => `${stem}${value}`);
  }

  const names: string[] = [...SET_OPTION_NAMES, ...BOOLEAN_OPTION_NAMES.map((name) => `no${name}`)];
  return names.filter((name) => name.startsWith(word)).map((name) => `${head}${name}`);
}

function isValidColorcolumn(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_COLORCOLUMN;
}

/** Stored settings are untrusted input: every field is re-validated. */
export function parseStoredSettings(raw: unknown): EditorSettings {
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_SETTINGS };
  const stored = raw as Partial<Record<keyof EditorSettings, unknown>>;
  return {
    colorcolumn: isValidColorcolumn(stored.colorcolumn) ? stored.colorcolumn : DEFAULT_SETTINGS.colorcolumn,
    textwidth:
      typeof stored.textwidth === "number" && TEXTWIDTH_MEASURES.includes(stored.textwidth)
        ? stored.textwidth
        : DEFAULT_SETTINGS.textwidth,
    wrap: typeof stored.wrap === "boolean" ? stored.wrap : DEFAULT_SETTINGS.wrap,
    hlsearch: typeof stored.hlsearch === "boolean" ? stored.hlsearch : DEFAULT_SETTINGS.hlsearch,
  };
}

export function readSettings(): EditorSettings {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") return { ...DEFAULT_SETTINGS };
    throw error;
  }
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    return parseStoredSettings(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeSettings(settings: EditorSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    if (error instanceof DOMException && (error.name === "SecurityError" || error.name === "QuotaExceededError")) {
      return;
    }
    throw error;
  }
}

/**
 * Points the tokens at the reader's choices. Defaults remove the
 * overrides entirely, so an untouched site renders exactly as built.
 * A colorcolumn of 0 collapses the band to zero width: no band.
 */
export function applySettings(settings: EditorSettings): void {
  const root = document.documentElement;
  if (settings.colorcolumn === DEFAULT_SETTINGS.colorcolumn) {
    root.style.removeProperty("--measure-colorcolumn");
    root.style.removeProperty("--measure-colorcolumn-end");
  } else if (settings.colorcolumn === 0) {
    root.style.setProperty("--measure-colorcolumn", "0ch");
    root.style.setProperty("--measure-colorcolumn-end", "0ch");
  } else {
    root.style.setProperty("--measure-colorcolumn", `${settings.colorcolumn}ch`);
    root.style.setProperty("--measure-colorcolumn-end", `${settings.colorcolumn + 1}ch`);
  }

  if (settings.textwidth === DEFAULT_SETTINGS.textwidth) {
    root.style.removeProperty("--measure-reading");
  } else {
    root.style.setProperty("--measure-reading", TEXTWIDTH_TOKENS[settings.textwidth]);
  }

  if (settings.wrap) {
    delete root.dataset.editorWrap;
  } else {
    root.dataset.editorWrap = "off";
  }
}

let bound = false;

export function bindEditorSettings(): void {
  applySettings(readSettings());
  if (bound) return;
  bound = true;
  // The layout swaps the whole document on a client navigation, inline
  // properties included, so the reader's settings re-apply per page.
  document.addEventListener("astro:page-load", () => {
    applySettings(readSettings());
  });
}
