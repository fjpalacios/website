import { beforeEach, describe, expect, it, vi } from "vitest";

import { bindScrollRestore } from "@/scripts/scrollRestore";

describe("bindScrollRestore", () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div class="editor-shell__workspace"></div><section data-marker data-pathname="/"></section>';
    history.replaceState({}, "");
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => cb(0));
  });

  it("saves the pane offset on pagehide and restores it for the same pathname", () => {
    const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace") as HTMLElement;
    Object.defineProperty(workspace, "scrollTop", { value: 420, writable: true });
    bindScrollRestore({ key: "k", markerSelector: "[data-marker]", pathnameDataset: "pathname" });
    window.dispatchEvent(new Event("pagehide"));
    expect(history.state.k).toEqual({ pathname: location.pathname, top: 420 });

    workspace.scrollTop = 0;
    history.replaceState({ k: { pathname: location.pathname, top: 420 } }, "");
    const pageshow = new Event("pageshow") as PageTransitionEvent;
    Object.defineProperty(pageshow, "persisted", { value: true });
    window.dispatchEvent(pageshow);
    expect(workspace.scrollTop).toBe(420);
  });

  it("keeps the beforeunload offset when a swap resets the pane before pagehide", () => {
    const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace") as HTMLElement;
    Object.defineProperty(workspace, "scrollTop", { value: 420, writable: true });
    bindScrollRestore({ key: "k3", markerSelector: "[data-marker]", pathnameDataset: "pathname" });
    window.dispatchEvent(new Event("beforeunload"));
    document.dispatchEvent(new Event("astro:before-swap"));
    workspace.scrollTop = 0;
    window.dispatchEvent(new Event("pagehide"));
    expect(history.state.k3).toEqual({ pathname: location.pathname, top: 420 });
  });

  it("re-arms saving on page-load after arriving through a swap", () => {
    const workspace = document.querySelector<HTMLElement>(".editor-shell__workspace") as HTMLElement;
    Object.defineProperty(workspace, "scrollTop", { value: 420, writable: true });
    bindScrollRestore({ key: "k4", markerSelector: "[data-marker]", pathnameDataset: "pathname" });
    document.dispatchEvent(new Event("astro:before-swap"));
    document.dispatchEvent(new Event("astro:page-load"));
    window.dispatchEvent(new Event("pagehide"));
    expect(history.state.k4).toEqual({ pathname: location.pathname, top: 420 });
  });

  it("does not save when the marker belongs to another pathname", () => {
    document.querySelector<HTMLElement>("[data-marker]")?.setAttribute("data-pathname", "/other/");
    bindScrollRestore({ key: "k2", markerSelector: "[data-marker]", pathnameDataset: "pathname" });
    window.dispatchEvent(new Event("pagehide"));
    expect(history.state.k2).toBeUndefined();
  });
});
