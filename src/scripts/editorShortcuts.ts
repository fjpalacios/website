interface EditorShortcuts {
  sidebar: HTMLElement;
  buffer: HTMLElement;
  shortcuts: HTMLButtonElement;
  signal?: AbortSignal;
  helpButton?: HTMLButtonElement;
  helpDialog?: HTMLDialogElement;
}

const SCROLL_STEP = 64;
const SHORTCUT_PREFERENCE_KEY = "editor-shortcuts-enabled";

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
  const resetPending = (): void => {
    pendingG = null;
  };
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
      pendingG = null;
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
        !["h", "l", "H", "L", "j", "k", "g", "G", "t", "T", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].includes(
          key,
        ) ||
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

      if (key === "H" || key === "L") {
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
