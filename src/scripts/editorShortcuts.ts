import { activeBufferFile, closeActiveBuffer, navigateToBuffer } from "@scripts/bufferline";
import { assignSearchRegister, executeSearch, refreshSearchHighlights } from "@scripts/editorSearch";
import { applySettings, readSettings, writeSettings } from "@scripts/editorSettings";
import {
  commonPrefix,
  exCommandCompletions,
  exCommandResult,
  hideEditorMessage,
  showEditorMessage,
} from "@scripts/editorVim";
import { dispatchVimAction, recordMacroStep, registerExtrasExRunner } from "@scripts/editorVimExtrasLoader";
import { getTheme, setTheme } from "@scripts/theme";

interface EditorShortcuts {
  sidebar: HTMLElement;
  buffer: HTMLElement;
  shortcuts: HTMLButtonElement;
  signal?: AbortSignal;
  helpButton?: HTMLButtonElement;
  helpDialog?: HTMLDialogElement;
}

const SCROLL_STEP = 64;

/** Ctrl-d and Ctrl-u move half a window, as in Vim: half the pane height. */
export function halfScrollAmount(clientHeight: number): number {
  return Math.max(1, Math.floor(clientHeight / 2));
}

/** gf resolves a whole .md file name to the href of the buffer it names. */
export function resolveGfFile(text: string, files: readonly { file: string; href: string }[]): string | null {
  const name = text.trim();
  if (!/^\S+\.md$/.test(name)) return null;
  return files.find((entry) => entry.file === name)?.href ?? null;
}
const MAX_EX_COMMAND_LENGTH = 96;
const SHORTCUT_PREFERENCE_KEY = "editor-shortcuts-enabled";
const MAX_EX_HISTORY = 50;

// Executed ex commands for the session. Module state, not the
// binding's, so recall survives view transitions between buffers;
// nothing is stored, so a reload starts with an empty history.
const exHistory: string[] = [];

/**
 * The history's rules as pure functions, so the recall the command
 * line performs can be property-tested without a DOM: a recorded
 * command is trimmed, blanks and consecutive repeats never land,
 * and the list keeps only the newest MAX_EX_HISTORY entries.
 */
export function nextExHistory(entries: readonly string[], command: string): string[] {
  const trimmed = command.trim();
  if (!trimmed || entries[entries.length - 1] === trimmed) return [...entries];
  const next = [...entries, trimmed];
  return next.length > MAX_EX_HISTORY ? next.slice(next.length - MAX_EX_HISTORY) : next;
}

function recordExHistory(command: string): void {
  const next = nextExHistory(exHistory, command);
  exHistory.splice(0, exHistory.length, ...next);
}

/**
 * Recall in flight, as a value: the entries matching the draft the
 * reader had typed when recall started, and where recall sits in
 * them (index matches.length means back at the draft). Stepping
 * clamps at both ends, the way Vim's command line does.
 */
export interface ExHistoryRecall {
  matches: string[];
  index: number;
  draft: string;
}

export function beginExHistoryRecall(entries: readonly string[], draft: string): ExHistoryRecall {
  const matches = entries.filter((entry) => entry.startsWith(draft));
  return { matches, index: matches.length, draft };
}

export function stepExHistoryRecall(recall: ExHistoryRecall, delta: 1 | -1): ExHistoryRecall {
  return { ...recall, index: Math.min(recall.matches.length, Math.max(0, recall.index + delta)) };
}

export function exHistoryRecallLine(recall: ExHistoryRecall): string {
  return recall.matches[recall.index] ?? recall.draft;
}

function readShortcutPreference(): boolean | null {
  try {
    const value = window.localStorage.getItem(SHORTCUT_PREFERENCE_KEY);
    return value === "true" ? true : value === "false" ? false : null;
  } catch (error) {
    if (error instanceof DOMException && (error.name === "SecurityError" || error.name === "QuotaExceededError"))
      return null;
    throw error;
  }
}

function writeShortcutPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(SHORTCUT_PREFERENCE_KEY, String(enabled));
  } catch (error) {
    if (error instanceof DOMException && (error.name === "SecurityError" || error.name === "QuotaExceededError"))
      return;
    throw error;
  }
}

function setShortcutState(button: HTMLButtonElement, enabled: boolean): void {
  button.setAttribute("aria-pressed", String(enabled));
  const state = button.querySelector<HTMLElement>("[id^='shortcut-state-']");
  if (!state) throw new Error("Shortcut toggle is missing its visible state label");
  state.textContent = enabled ? "[ ON ]" : "[ OFF ]";
}

export function bindEditorShortcuts({
  sidebar,
  buffer,
  shortcuts,
  signal,
  helpButton,
  helpDialog,
}: EditorShortcuts): () => void {
  let pendingG: HTMLElement | null = null;
  // The ex command line being typed after ":", and a first Z waiting
  // for its pair. Both live and die with the other pending keys.
  let pendingCommand: string | null = null;
  let pendingZ = false;
  // The `/` search line being typed; it shares the message line with
  // the ex command line but none of its history or completion.
  let pendingSearch: string | null = null;
  // History recall in flight: the entries matching the draft the
  // reader had typed when ArrowUp started, and where recall sits in
  // them (matches.length means back at the draft). Editing the line
  // ends recall, the way it ends a completion cycle.
  let historyRecall: ExHistoryRecall | null = null;
  // Tab cycle in flight: index -1 sits on the shared prefix the
  // first Tab landed on, before any candidate is chosen.
  let completion: { candidates: string[]; index: number; applied: string } | null = null;
  const resetPending = (): void => {
    pendingG = null;
    pendingZ = false;
    historyRecall = null;
    completion = null;
    if (pendingCommand !== null || pendingSearch !== null) {
      pendingCommand = null;
      pendingSearch = null;
      hideEditorMessage();
    }
  };
  const showCommand = (): void => {
    showEditorMessage(`:${pendingCommand ?? ""}`, "command", { sticky: true });
  };
  const showSearch = (): void => {
    showEditorMessage(`/${pendingSearch ?? ""}`, "command", { sticky: true });
  };
  const editCommand = (next: string): void => {
    pendingCommand = next;
    historyRecall = null;
    completion = null;
    showCommand();
  };
  const recallHistory = (delta: 1 | -1): void => {
    if (pendingCommand === null) return;
    completion = null;
    if (historyRecall === null) {
      if (delta === 1) return;
      // Like Vim, recall only offers entries beginning with what is
      // already typed; an empty line matches the whole history.
      historyRecall = beginExHistoryRecall(exHistory, pendingCommand);
    }
    historyRecall = stepExHistoryRecall(historyRecall, delta);
    pendingCommand = exHistoryRecallLine(historyRecall);
    showCommand();
  };
  const completeCommand = (direction: 1 | -1): void => {
    if (pendingCommand === null) return;
    historyRecall = null;
    if (completion && pendingCommand === completion.applied && completion.candidates.length > 1) {
      const { candidates } = completion;
      completion.index =
        completion.index === -1
          ? direction === 1
            ? 0
            : candidates.length - 1
          : (completion.index + direction + candidates.length) % candidates.length;
      pendingCommand = candidates[completion.index];
      completion.applied = pendingCommand;
      showCommand();
      return;
    }
    const candidates = exCommandCompletions(pendingCommand, document.documentElement.lang === "en" ? "en" : "es");
    if (candidates.length === 0) {
      completion = null;
      return;
    }
    if (candidates.length === 1) {
      editCommand(candidates[0]);
      return;
    }
    const shared = commonPrefix(candidates);
    if (shared.length > pendingCommand.length) {
      pendingCommand = shared;
      completion = { candidates, index: -1, applied: shared };
    } else {
      // The typed text already is the shared prefix (q, w, colo,
      // colorscheme fjp-): step straight to a different candidate
      // instead of a Tab that visibly does nothing, then cycle.
      const ordered = direction === 1 ? candidates : [...candidates].reverse();
      const next = ordered.find((candidate) => candidate !== pendingCommand) ?? candidates[0];
      pendingCommand = next;
      completion = { candidates, index: candidates.indexOf(next), applied: next };
    }
    showCommand();
  };
  const runExCommand = (command: string): void => {
    recordMacroStep(command);
    const lang = document.documentElement.lang === "en" ? "en" : "es";
    const result = exCommandResult(command, lang, getTheme(), activeBufferFile(), readSettings());
    if (result?.vimAction) {
      hideEditorMessage();
      dispatchVimAction(result.vimAction);
      return;
    }
    // :set persists and applies here, where the reader's store and
    // the document both live; the search paint follows hlsearch.
    if (result?.settings) {
      writeSettings(result.settings);
      applySettings(result.settings);
      refreshSearchHighlights();
      if (result.message) showEditorMessage(result.message, result.kind);
      else hideEditorMessage();
      return;
    }
    // :let @/ rewrites the search register where it lives; Vim
    // answers nothing, so the line just closes.
    if (result?.searchRegister !== undefined) {
      assignSearchRegister(result.searchRegister);
      hideEditorMessage();
      return;
    }
    // setTheme announces the scheme it applied, so the command
    // result only speaks when it changed nothing.
    if (result?.theme) setTheme(result.theme);
    else if (result?.closeBuffer) closeActiveBuffer(result.message || null);
    else if (result?.navigate) {
      showEditorMessage(result.message, result.kind);
      navigateToBuffer(result.navigate);
    } else if (result) showEditorMessage(result.message, result.kind);
    else hideEditorMessage();
  };
  /**
   * gf, the way Vim means it: the file under the cursor. Here the
   * cursor is where the reader is working — a focused link in the
   * explorer or the buffer, the link the selection sits in, or a
   * whole .md name selected as text. The plain click on those same
   * links already navigated; the gesture is what is new.
   */
  const runGf = (): void => {
    const active = document.activeElement;
    if (
      active instanceof HTMLAnchorElement &&
      active.getAttribute("href") &&
      (sidebar.contains(active) || buffer.contains(active))
    ) {
      navigateToBuffer(active.getAttribute("href") as string);
      return;
    }
    const selection = window.getSelection();
    const node = selection?.anchorNode ?? null;
    const element = node instanceof Element ? node : (node?.parentElement ?? null);
    const anchor = element?.closest<HTMLAnchorElement>("a[href]");
    if (anchor && buffer.contains(anchor)) {
      navigateToBuffer(anchor.getAttribute("href") as string);
      return;
    }
    const files = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-visual-filename]"))
      .map((link) => ({ file: link.dataset.visualFilename ?? "", href: link.getAttribute("href") ?? "" }))
      .filter((entry) => entry.file && entry.href);
    const text = selection?.toString() ?? "";
    const href = resolveGfFile(text, files);
    if (href) {
      navigateToBuffer(href);
      return;
    }
    showEditorMessage(
      text.trim() ? `E447: Can't find file ${text.trim()} in path` : "E446: No file name under cursor",
      "error",
    );
  };
  registerExtrasExRunner(runExCommand);
  signal?.addEventListener("abort", resetPending, { once: true });
  window.addEventListener("popstate", resetPending, { signal });
  window.addEventListener("hashchange", resetPending, { signal });
  document.addEventListener("click", resetPending, { capture: true, signal });

  const storedPreference = readShortcutPreference();
  const initialEnabled = storedPreference ?? shortcuts.getAttribute("aria-pressed") === "true";
  setShortcutState(shortcuts, initialEnabled);
  shortcuts.addEventListener(
    "click",
    () => {
      resetPending();
      const enabled = shortcuts.getAttribute("aria-pressed") !== "true";
      setShortcutState(shortcuts, enabled);
      writeShortcutPreference(enabled);
    },
    { signal },
  );
  shortcuts.disabled = false;

  let lastPane: HTMLElement = buffer;
  const openHelp = (fromButton: boolean): void => {
    if (!helpButton || !helpDialog || helpDialog.open) return;
    const active = document.activeElement;
    const returnTarget = fromButton
      ? helpButton
      : active instanceof HTMLElement &&
          (active === sidebar || sidebar.contains(active) || active === buffer || buffer.contains(active))
        ? active
        : lastPane;
    returnTarget.focus({ preventScroll: true });
    helpDialog.showModal();
  };

  document.addEventListener(
    "focusin",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target === sidebar || sidebar.contains(target))) lastPane = sidebar;
      else if (target instanceof HTMLElement && (target === buffer || buffer.contains(target))) lastPane = buffer;
    },
    { signal },
  );
  if (helpButton && helpDialog) {
    helpButton.disabled = false;
    helpButton.addEventListener("click", () => openHelp(true), { signal });
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (
        helpDialog?.open ||
        document.querySelector("dialog[open]") ||
        Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).some(
          (dialog) => dialog.getClientRects().length > 0,
        )
      ) {
        resetPending();
        return;
      }
      const target = event.target;
      const shortcutsEnabled = shortcuts.getAttribute("aria-pressed") === "true";
      const typingTarget =
        !(target instanceof HTMLElement) ||
        target.isContentEditable ||
        Boolean(target.closest("input, select, textarea, [role=dialog]"));
      if (pendingCommand !== null) {
        if (event.altKey || event.ctrlKey || event.metaKey || typingTarget) {
          resetPending();
          return;
        }
        event.preventDefault();
        if (event.key === "Escape") {
          resetPending();
        } else if (event.key === "Enter") {
          const command = pendingCommand;
          pendingCommand = null;
          historyRecall = null;
          completion = null;
          recordExHistory(command);
          runExCommand(command);
        } else if (event.key === "ArrowUp") {
          recallHistory(-1);
        } else if (event.key === "ArrowDown") {
          recallHistory(1);
        } else if (event.key === "Tab") {
          completeCommand(event.shiftKey ? -1 : 1);
        } else if (event.key === "Backspace") {
          if (pendingCommand === "") resetPending();
          else editCommand(pendingCommand.slice(0, -1));
        } else if (event.key.length === 1 && pendingCommand.length < MAX_EX_COMMAND_LENGTH) {
          editCommand(pendingCommand + event.key);
        }
        return;
      }
      if (pendingSearch !== null) {
        if (event.altKey || event.ctrlKey || event.metaKey || typingTarget) {
          resetPending();
          return;
        }
        event.preventDefault();
        if (event.key === "Escape") {
          resetPending();
        } else if (event.key === "Enter") {
          const search = pendingSearch;
          pendingSearch = null;
          executeSearch(search);
        } else if (event.key === "Backspace") {
          if (pendingSearch === "") resetPending();
          else {
            pendingSearch = pendingSearch.slice(0, -1);
            showSearch();
          }
        } else if (event.key.length === 1 && pendingSearch.length < MAX_EX_COMMAND_LENGTH) {
          pendingSearch += event.key;
          showSearch();
        }
        return;
      }
      if (
        shortcutsEnabled &&
        !typingTarget &&
        event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        (event.key === "d" || event.key === "u") &&
        (target === document.body || target === buffer || (target instanceof HTMLElement && buffer.contains(target))) &&
        getComputedStyle(buffer).overflowY === "auto"
      ) {
        // Ctrl-d is the browser's bookmark key everywhere else; only
        // the reading pane of the shell, with the shortcuts on,
        // claims it, and only to scroll half a window like Vim.
        event.preventDefault();
        buffer.scrollTop += (event.key === "d" ? 1 : -1) * halfScrollAmount(buffer.clientHeight);
        return;
      }
      if (
        shortcutsEnabled &&
        !typingTarget &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === ":" || event.key === "Z" || event.key === "/")
      ) {
        event.preventDefault();
        pendingG = null;
        if (event.key === ":") {
          pendingZ = false;
          pendingCommand = "";
          historyRecall = null;
          completion = null;
          showEditorMessage(":", "command", { sticky: true });
        } else if (event.key === "/") {
          pendingZ = false;
          pendingSearch = "";
          showSearch();
        } else if (pendingZ) {
          pendingZ = false;
          runExCommand("ZZ");
        } else {
          pendingZ = true;
        }
        return;
      }
      if (event.key !== "Shift") pendingZ = false;
      if (
        event.key === "?" &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        shortcuts.getAttribute("aria-pressed") === "true" &&
        getComputedStyle(buffer).overflowY === "auto" &&
        target instanceof HTMLElement &&
        !target.isContentEditable &&
        !target.closest("input, select, textarea, [role=dialog]")
      ) {
        event.preventDefault();
        openHelp(false);
        return;
      }
      if (event.key === "Shift") return;
      let key = event.key.toLowerCase();
      if (event.key === "G") key = "G";
      else if (event.shiftKey && (key === "h" || key === "l")) key = key.toUpperCase();
      else if (event.shiftKey && key === "t") key = "T";
      if (key.toLowerCase() === "g" && event.repeat) {
        resetPending();
        return;
      }
      const leadingG = pendingG;
      pendingG = null;

      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.shiftKey && key !== "G" && key !== "T" && key !== "H" && key !== "L") ||
        ((key === "H" || key === "L") && !event.shiftKey)
      )
        return;
      if (
        ![
          "h",
          "l",
          "H",
          "L",
          "j",
          "k",
          "g",
          "G",
          "t",
          "T",
          "f",
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
        ].includes(key) ||
        shortcuts.getAttribute("aria-pressed") !== "true"
      )
        return;
      const isHistoryShortcut = key === "H" || key === "L";
      if (isHistoryShortcut && event.repeat) return;
      const isTabSequence =
        (key === "g" && !leadingG) || (Boolean(leadingG) && (key === "t" || key === "T" || /^[0-9]$/.test(key)));
      if (getComputedStyle(buffer).overflowY !== "auto" && !isTabSequence && !isHistoryShortcut) return;

      if (
        !(target instanceof HTMLElement) ||
        target.isContentEditable ||
        target.closest("input, select, textarea, form, [role=dialog]")
      )
        return;

      if ((key === "t" || key === "T" || /^[0-9]$/.test(key)) && !leadingG) return;
      if (key === "f" && !leadingG) return;

      if (key === "f" && leadingG) {
        runGf();
      } else if (key === "H" || key === "L") {
        if (key === "H") window.history.back();
        else window.history.forward();
      } else if ((key === "t" || key === "T" || /^[0-9]$/.test(key)) && leadingG) {
        const tabs = Array.from(document.querySelectorAll<HTMLAnchorElement>(".editor-toolbar__tabs a[href]")).filter(
          (tab) => {
            if (tab.tabIndex < 0 || tab.getClientRects().length === 0) return false;
            for (let ancestor: HTMLElement | null = tab; ancestor; ancestor = ancestor.parentElement) {
              if (ancestor.inert || ancestor.getAttribute("aria-hidden") === "true") return false;
            }
            return getComputedStyle(tab).visibility !== "hidden";
          },
        );
        const hashTab = window.location.hash
          ? tabs.findIndex((tab) => new URL(tab.href, window.location.href).hash === window.location.hash)
          : -1;
        const pathname = `${window.location.pathname.replace(/\/$/, "")}/`;
        const routeTab = tabs.findIndex((tab) => {
          const url = new URL(tab.href, window.location.href);
          return !url.hash && `${url.pathname.replace(/\/$/, "")}/` === pathname;
        });
        const current = tabs.findIndex(
          (tab) => tab.getAttribute("aria-current") === "page" || tab.getAttribute("aria-current") === "location",
        );
        const activeIndex = hashTab >= 0 ? hashTab : routeTab >= 0 ? routeTab : current;
        if (tabs.length > 0) {
          const index = /^[0-9]$/.test(key)
            ? Number(key) - 1
            : activeIndex < 0
              ? key === "t"
                ? 0
                : tabs.length - 1
              : (activeIndex + (key === "t" ? 1 : -1) + tabs.length) % tabs.length;
          if (index >= 0 && index < tabs.length && index !== activeIndex) tabs[index].click();
        }
      } else if (key === "h" || key === "l") {
        (key === "h" ? sidebar : buffer).focus({ preventScroll: true });
      } else {
        const pane =
          target === document.body
            ? buffer
            : (target.closest<HTMLElement>("[data-editor-pane]") ??
              (target.closest(".editor-toolbar__tabs") && key === "g" ? buffer : null));
        if (!pane) {
          if (key === "g") pendingG = target;
          return;
        }
        if (target === document.body) pane.focus({ preventScroll: true });

        if (key === "g") {
          if (leadingG === pane) pane.scrollTop = 0;
          else pendingG = pane;
        } else if (key === "G") {
          pane.scrollTop = pane.scrollHeight;
        } else if (pane === sidebar) {
          const explorer = sidebar.querySelector<HTMLElement>("[data-editor-explorer]");
          const links = explorer
            ? Array.from(explorer.querySelectorAll<HTMLAnchorElement>("a[href]")).filter((link) => {
                if (link.tabIndex < 0 || link.getClientRects().length === 0) return false;
                for (let ancestor: HTMLElement | null = link; ancestor; ancestor = ancestor.parentElement) {
                  if (ancestor.inert || ancestor.getAttribute("aria-hidden") === "true") return false;
                }
                return getComputedStyle(link).visibility !== "hidden";
              })
            : [];
          if (links.length > 0) {
            const focused = target.closest<HTMLAnchorElement>("a[href]");
            const current = focused ? links.indexOf(focused) : -1;
            const next = current < 0 ? (key === "j" ? 0 : links.length - 1) : current + (key === "j" ? 1 : -1);
            if (
              key === "j" &&
              current === links.length - 1 &&
              sidebar.hasAttribute("data-editor-scroll-explorer-boundary")
            ) {
              pane.scrollTop += SCROLL_STEP;
            } else {
              links[Math.max(0, Math.min(links.length - 1, next))].focus();
            }
          } else {
            pane.scrollTop += key === "j" ? SCROLL_STEP : -SCROLL_STEP;
          }
        } else {
          pane.scrollTop += key === "j" ? SCROLL_STEP : -SCROLL_STEP;
        }
      }
      event.preventDefault();
    },
    { signal },
  );

  return resetPending;
}
