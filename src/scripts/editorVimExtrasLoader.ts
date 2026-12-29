import { nextSearchMatch, suspendSearchHighlight } from "@scripts/editorSearch";
import { recordJumplistVisit, recordQuickfixResults, recordRegister } from "@scripts/editorSession";
import type { QuickfixItem } from "@scripts/editorSession";
import { showEditorMessage } from "@scripts/editorVim";
import { openChangesList, openCurrentDiff } from "@scripts/gitChanges";

/**
 * The gate in front of the Vim extras (folds, registers, marks,
 * macros, the panel and its terminal): most visits never press `:`
 * or `z`, so that chunk loads on the first gesture that needs it
 * instead of with the shell. What cannot wait for a gesture stays
 * on this side of the gate and is bound here: the session recorders
 * (a copy, a Telescope search and every navigation feed the
 * registers, the quickfix list and the jumplist whether or not the
 * extras ever load), the search walk with n/N, and the Vim panel's
 * close cross and Esc — the diff and the changes list open that
 * panel from plain controls, so its exits cannot wait either.
 * Three ex actions never cross the gate at all: :diff,
 * :nohlsearch and :GitStatus run on code that already rides
 * with the shell.
 */

type ExtrasModule = typeof import("@scripts/editorVimExtras");

let extrasModule: ExtrasModule | null = null;
let extrasPromise: Promise<ExtrasModule | null> | null = null;
let exRunner: ((command: string) => void) | null = null;
let importer: (() => Promise<ExtrasModule>) | null = null;

const lang = (): "es" | "en" => (document.documentElement.lang === "en" ? "en" : "es");

export function loadVimExtras(): Promise<ExtrasModule | null> {
  if (extrasModule) return Promise.resolve(extrasModule);
  extrasPromise ??= (importer ?? (() => import("@scripts/editorVimExtras")))()
    .then((module) => {
      extrasModule = module;
      module.bindEditorVimExtras();
      if (exRunner) module.registerExRunner(exRunner);
      return module;
    })
    .catch(() => {
      // A failed chunk is a network fact, not a state: dropping the
      // promise lets the next gesture try the load again.
      extrasPromise = null;
      showEditorMessage(
        lang() === "es"
          ? "No se han podido cargar los extras de Vim: inténtalo otra vez"
          : "The Vim extras could not be loaded: try the gesture again",
        "error",
      );
      return null;
    });
  return extrasPromise;
}

export function dispatchVimAction(action: string): void {
  if (action === "search-suspend") {
    suspendSearchHighlight();
    return;
  }
  if (action === "diff") {
    void openCurrentDiff();
    return;
  }
  if (action === "git-status") {
    void openChangesList();
    return;
  }
  void loadVimExtras().then((module) => module?.handleVimAction(action));
}

export function recordMacroStep(command: string): void {
  // Recording can only be on when a qa gesture already loaded the
  // extras, so an unloaded module has nothing to record.
  extrasModule?.recordMacroStep(command);
}

export function registerExtrasExRunner(runner: (command: string) => void): void {
  exRunner = runner;
  extrasModule?.registerExRunner(runner);
}

/* ------------------------------------------------------------------ */
/* The keyboard gate. Mirrors the extras' own gates (toggle on, not   */
/* typing, no dialog, the command line not being written) so a key   */
/* means the same before the load as after it.                        */
/* ------------------------------------------------------------------ */

const SEQUENCE_STARTERS = new Set(["z", "m", "'", "@", "q"]);
const MAX_QUEUED_KEYS = 4;
let queuedKeys: KeyboardEvent[] | null = null;

function gatesPass(event: KeyboardEvent): boolean {
  const target = event.target;
  const typing =
    target instanceof HTMLElement &&
    (target.isContentEditable || Boolean(target.closest("input, select, textarea, [role=dialog]")));
  if (typing) return false;
  if (document.querySelector("dialog[open]")) return false;
  const toggle = document.querySelector<HTMLButtonElement>(".editor-statusline__shortcuts");
  if (toggle?.getAttribute("aria-pressed") !== "true") return false;
  // While an ex or search line is being typed, its keys are text:
  // the "n" inside :nohlsearch is not a search jump, and a ":" line
  // never starts a fold sequence.
  const message = document.querySelector<HTMLElement>("[data-editor-message]");
  if (message?.dataset.kind === "command" && message.dataset.visible === "true") return false;
  return true;
}

function isExtrasTrigger(event: KeyboardEvent): boolean {
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    const key = event.key.toLowerCase();
    return key === "o" || key === "i";
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return SEQUENCE_STARTERS.has(event.key);
}

function hideVimPanel(): void {
  const panel = document.querySelector<HTMLElement>("[data-vim-panel]");
  if (panel) panel.dataset.visible = "false";
}

function onGateKeydown(event: KeyboardEvent): void {
  if (extrasModule) return;
  if (queuedKeys) {
    // The chunk is on its way: hold the rest of the sequence so it
    // replays whole instead of losing its second key to the wait.
    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.key.length === 1 &&
      queuedKeys.length < MAX_QUEUED_KEYS &&
      gatesPass(event)
    ) {
      event.preventDefault();
      queuedKeys.push(event);
    }
    return;
  }
  if (!gatesPass(event)) return;
  // Until the extras land, this gate owns the two keys whose code
  // already rides with the shell: n/N walk the search matches and
  // Esc closes the panel the diff may have opened. After the load
  // the extras' handler owns them, pending sequences included.
  if (!event.ctrlKey && !event.metaKey && !event.altKey && (event.key === "n" || event.key === "N")) {
    nextSearchMatch(event.key === "n" ? 1 : -1);
    event.preventDefault();
    return;
  }
  if (event.key === "Escape") {
    hideVimPanel();
    return;
  }
  if (!isExtrasTrigger(event)) return;
  event.preventDefault();
  queuedKeys = [event];
  void loadVimExtras().then((module) => {
    const keys = queuedKeys ?? [];
    queuedKeys = null;
    if (!module) return;
    for (const key of keys) module.handleVimExtrasKey(key);
  });
}

/* ------------------------------------------------------------------ */
/* Binding. The recorders and the gate bind once for the session;     */
/* the module state above, not the DOM, is what survives the          */
/* ClientRouter's swaps.                                              */
/* ------------------------------------------------------------------ */

let bound = false;

export function bindEditorVimExtrasLoader(): void {
  if (bound) return;
  bound = true;

  const recordFromCopy = (): void => {
    recordRegister(window.getSelection()?.toString() ?? "");
  };
  document.addEventListener("copy", recordFromCopy);
  document.addEventListener("cut", recordFromCopy);
  document.addEventListener("editor:yank", (event) => {
    recordRegister((event as CustomEvent<string>).detail ?? "");
  });

  document.addEventListener("editor:quickfix-results", (event) => {
    const detail = (event as CustomEvent<{ query: string; items: QuickfixItem[] }>).detail;
    if (!detail || !Array.isArray(detail.items)) return;
    recordQuickfixResults(detail.query, detail.items);
  });

  document.addEventListener("astro:page-load", () => {
    recordJumplistVisit(window.location.pathname);
  });

  document.addEventListener("click", (event) => {
    if ((event.target as Element | null)?.closest("[data-vim-panel-close]")) hideVimPanel();
  });

  // The foldcolumn signs are painted by the extras, and a sign
  // cannot be clicked into existence: a pointer down on the buffer's
  // own surface (text, headings) is the gesture that can precede
  // that click, so it loads the chunk the way a sequence key does.
  // Presses on interactive elements inside the buffer — the diff
  // button, a link — and presses anywhere else ask for nothing and
  // load nothing.
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (extrasModule) return;
      const target = event.target as Element | null;
      if (!target?.closest(".editor-shell__buffer")) return;
      if (target.closest("a, button, input, select, textarea, summary")) return;
      void loadVimExtras();
    },
    { capture: true },
  );

  document.addEventListener("keydown", onGateKeydown);
}

export function setExtrasImporterForTests(next: (() => Promise<ExtrasModule>) | null): void {
  importer = next;
}

export function resetExtrasLoaderForTests(): void {
  extrasModule = null;
  extrasPromise = null;
  exRunner = null;
  importer = null;
  queuedKeys = null;
  bound = false;
}
