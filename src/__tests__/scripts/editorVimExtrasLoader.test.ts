import { beforeEach, describe, expect, it, vi } from "vitest";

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

import { suspendSearchHighlight } from "@scripts/editorSearch";
import { showEditorMessage } from "@scripts/editorVim";
import * as extras from "@scripts/editorVimExtras";
import {
  dispatchVimAction,
  loadVimExtras,
  recordMacroStep,
  registerExtrasExRunner,
  resetExtrasLoaderForTests,
  setExtrasImporterForTests,
} from "@scripts/editorVimExtrasLoader";
import { openChangesList, openCurrentDiff } from "@scripts/gitChanges";

const flush = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

// Awaiting the load itself is the only deterministic flush: the
// dynamic import resolves on its own schedule, not on microtasks.
const flushLoad = async (): Promise<void> => {
  await loadVimExtras();
  await Promise.resolve();
};

beforeEach(() => {
  vi.clearAllMocks();
  resetExtrasLoaderForTests();
  window.sessionStorage.clear();
  document.body.innerHTML = "";
});

describe("dispatchVimAction", () => {
  it("routes :nohlsearch to the search module without loading the extras", async () => {
    dispatchVimAction("search-suspend");
    await flush();
    expect(suspendSearchHighlight).toHaveBeenCalledTimes(1);
    expect(extras.handleVimAction).not.toHaveBeenCalled();
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();
  });

  it("routes :diff to gitChanges, whose code already rides with the shell", async () => {
    dispatchVimAction("diff");
    await flush();
    expect(openCurrentDiff).toHaveBeenCalledTimes(1);
    expect(extras.handleVimAction).not.toHaveBeenCalled();
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();
  });

  it("routes :GitStatus to gitChanges, whose code already rides with the shell", async () => {
    dispatchVimAction("git-status");
    await flush();
    expect(openChangesList).toHaveBeenCalledTimes(1);
    expect(extras.handleVimAction).not.toHaveBeenCalled();
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();
  });

  it("loads the extras for a panel action and binds them only once", async () => {
    dispatchVimAction("registers");
    await flushLoad();
    expect(extras.bindEditorVimExtras).toHaveBeenCalledTimes(1);
    expect(extras.handleVimAction).toHaveBeenCalledWith("registers");

    dispatchVimAction("marks");
    await flushLoad();
    expect(extras.bindEditorVimExtras).toHaveBeenCalledTimes(1);
    expect(extras.handleVimAction).toHaveBeenCalledWith("marks");
  });
});

describe("loadVimExtras failure", () => {
  it("reports the failure on the message line and lets the next gesture retry", async () => {
    setExtrasImporterForTests(() => Promise.reject(new Error("chunk failed")));
    await loadVimExtras();
    expect(showEditorMessage).toHaveBeenCalledWith(expect.stringContaining("extras de Vim"), "error");
    expect(extras.bindEditorVimExtras).not.toHaveBeenCalled();

    setExtrasImporterForTests(null);
    dispatchVimAction("terminal");
    await flushLoad();
    expect(extras.handleVimAction).toHaveBeenCalledWith("terminal");
  });
});

describe("macro bridge", () => {
  it("records nothing before the extras load and forwards every command after", async () => {
    recordMacroStep("terminal");
    expect(extras.recordMacroStep).not.toHaveBeenCalled();

    dispatchVimAction("registers");
    await flushLoad();
    recordMacroStep("terminal");
    expect(extras.recordMacroStep).toHaveBeenCalledWith("terminal");
  });

  it("hands the ex runner registered before the load to the extras once they arrive", async () => {
    const runner = vi.fn();
    registerExtrasExRunner(runner);
    dispatchVimAction("registers");
    await flushLoad();
    expect(extras.registerExRunner).toHaveBeenCalledWith(runner);
  });
});
