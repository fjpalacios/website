import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@scripts/editorVimExtras", () => ({
  bindEditorVimExtras: vi.fn(),
  handleVimAction: vi.fn(),
  handleVimExtrasKey: vi.fn(),
  recordMacroStep: vi.fn(),
  registerExRunner: vi.fn(),
}));
vi.mock("@scripts/gitChanges", () => ({ openChangesList: vi.fn(), openCurrentDiff: vi.fn() }));
vi.mock("@scripts/editorSearch", () => ({ nextSearchMatch: vi.fn(), suspendSearchHighlight: vi.fn() }));
vi.mock("@scripts/editorVim", () => ({ hideEditorMessage: vi.fn(), showEditorMessage: vi.fn() }));

import { nextSearchMatch } from "@scripts/editorSearch";
import * as extras from "@scripts/editorVimExtras";
import {
  bindEditorVimExtrasLoader,
  loadVimExtras,
  resetExtrasLoaderForTests,
  setExtrasImporterForTests,
} from "@scripts/editorVimExtrasLoader";

const flush = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

let resolveImport: ((module: typeof extras) => void) | null = null;

beforeAll(() => {
  document.body.innerHTML = `
    <button class="editor-statusline__shortcuts" aria-pressed="true"><span>[ ON ]</span></button>
    <main class="editor-shell__buffer"></main>
    <div data-vim-panel data-visible="true"><button data-vim-panel-close type="button">×</button></div>`;
  resetExtrasLoaderForTests();
  setExtrasImporterForTests(
    () =>
      new Promise<typeof extras>((resolve) => {
        resolveImport = resolve;
      }),
  );
  bindEditorVimExtrasLoader();
});

describe("passive session recorders (no Vim gesture yet)", () => {
  it("records yanks from the yank event into the session registers", () => {
    document.dispatchEvent(new CustomEvent("editor:yank", { detail: "copied words" }));
    const stored = JSON.parse(window.sessionStorage.getItem("editor-registers") ?? "[]") as string[];
    expect(stored[0]).toBe("copied words");
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();
  });

  it("records the Telescope results as the quickfix list", () => {
    document.dispatchEvent(
      new CustomEvent("editor:quickfix-results", {
        detail: { query: "orwell", items: [{ title: "1984", href: "/es/libros/1984/" }] },
      }),
    );
    const stored = JSON.parse(window.sessionStorage.getItem("editor-quickfix") ?? "null") as { query: string } | null;
    expect(stored?.query).toBe("orwell");
  });

  it("adds the current path to the jumplist on page load", () => {
    document.dispatchEvent(new Event("astro:page-load"));
    const stored = JSON.parse(window.sessionStorage.getItem("editor-jumplist") ?? "null") as {
      entries: string[];
    } | null;
    expect(stored?.entries).toContain(window.location.pathname);
  });

  it("closes the Vim panel from its cross: the diff opens it without the extras", () => {
    const panel = document.querySelector<HTMLElement>("[data-vim-panel]");
    document.querySelector<HTMLButtonElement>("[data-vim-panel-close]")?.click();
    expect(panel?.dataset.visible).toBe("false");
    panel?.setAttribute("data-visible", "true");
  });

  it("walks search matches with n while the extras are still unloaded", () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "n", bubbles: true }));
    expect(nextSearchMatch).toHaveBeenCalledWith(1);
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();
  });
});

describe("first-gesture gate", () => {
  it("does not load for a key press while the shortcuts toggle is off", async () => {
    const toggle = document.querySelector<HTMLButtonElement>(".editor-statusline__shortcuts");
    toggle?.setAttribute("aria-pressed", "false");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true }));
    await flush();
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();
    toggle?.setAttribute("aria-pressed", "true");
  });

  it("loads on the first z and replays the whole sequence typed during the wait", async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "M", bubbles: true }));
    expect(extras.handleVimExtrasKey).not.toHaveBeenCalled();

    resolveImport?.(extras);
    await flush();
    await loadVimExtras();
    expect(extras.bindEditorVimExtras).toHaveBeenCalledTimes(1);
    const keys = vi.mocked(extras.handleVimExtrasKey).mock.calls.map((call) => call[0].key);
    expect(keys).toEqual(["z", "M"]);
  });

  it("leaves the keyboard to the extras once they are loaded", async () => {
    vi.mocked(extras.handleVimExtrasKey).mockClear();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true }));
    await flush();
    expect(extras.handleVimExtrasKey).not.toHaveBeenCalled();
  });
});
