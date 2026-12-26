// One scroll-restore for every pane that keeps its position in
// history.state: save before unload / before a view-transition swap,
// restore only for the same pathname and the same mounted marker, so a
// back navigation lands where the reader left and a fresh visit does
// not inherit a stranger's offset. A swap resets the pane before
// pagehide fires, so saving then would record the reset, not the
// reader's offset: once a swap starts, only the next page-load or
// pageshow re-arms saving. The flag is module-level because a swap
// re-executes the binding script: a fresh closure would start
// un-swapped and record the reset on pagehide.

interface ScrollState {
  pathname: string;
  top: number;
}

export interface ScrollRestoreOptions {
  /** history.state key, unique per pane. */
  key: string;
  /** Marker element that must be mounted for this pane to own the scroll. */
  markerSelector: string;
  /** Dataset property on the marker holding the pathname it was rendered for. */
  pathnameDataset: string;
  /** Also save before view-transition preparation and restore on page-load. */
  viewTransitions?: boolean;
}

function historyState(): Record<string, unknown> {
  const state: unknown = history.state;
  return state && typeof state === "object" ? (state as Record<string, unknown>) : {};
}

function scrollTarget(): HTMLElement | null {
  const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
  const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace");
  if (buffer && workspace && getComputedStyle(buffer).overflowY === "auto") return buffer;
  return workspace;
}

let swapped = false;

export function bindScrollRestore(options: ScrollRestoreOptions): void {
  const mounted = (): HTMLElement | null => {
    const marker = document.querySelector<HTMLElement>(options.markerSelector);
    return marker?.dataset[options.pathnameDataset] === location.pathname ? marker : null;
  };

  const save = (event?: Event): void => {
    if (swapped) return;
    if (event?.type === "astro:before-preparation") {
      const navigationType = (event as Event & { navigationType?: string }).navigationType;
      if (navigationType === "traverse") return;
    }
    if (!mounted()) return;
    const target = scrollTarget();
    if (!target) return;
    history.replaceState(
      { ...historyState(), [options.key]: { pathname: location.pathname, top: target.scrollTop } },
      "",
    );
  };

  const restore = (): void => {
    swapped = false;
    const marker = mounted();
    const saved = historyState()[options.key] as ScrollState | undefined;
    const target = scrollTarget();
    if (!marker || !target || saved?.pathname !== location.pathname || typeof saved.top !== "number") return;
    requestAnimationFrame(() => {
      if (mounted() === marker) target.scrollTop = saved.top;
    });
  };

  document.addEventListener("astro:before-swap", () => {
    swapped = true;
  });
  window.addEventListener("beforeunload", save);
  window.addEventListener("pagehide", save);
  if (options.viewTransitions) {
    document.addEventListener("astro:before-preparation", save);
  }
  document.addEventListener("astro:page-load", () => {
    swapped = false;
    if (options.viewTransitions) restore();
  });
  window.addEventListener("pageshow", (event) => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!event.persisted && navigation?.type !== "back_forward") return;
    restore();
  });
}
