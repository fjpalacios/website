import { hideEditorMessage, showEditorMessage } from "@scripts/editorVim";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("editor message", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML =
      '<div class="editor-message" data-editor-message data-kind="info" data-visible="false" role="status"></div>';
  });

  afterEach(() => {
    hideEditorMessage();
    vi.useRealTimers();
  });

  it("shows a message without moving focus and hides it after the timing", () => {
    document.body.insertAdjacentHTML("beforeend", '<button id="keep">keep</button>');
    document.getElementById("keep")?.focus();
    showEditorMessage("2 lines yanked");
    const message = document.querySelector<HTMLElement>("[data-editor-message]");
    expect(message?.textContent).toBe("2 lines yanked");
    expect(message?.dataset.visible).toBe("true");
    expect(document.activeElement?.id).toBe("keep");
    vi.advanceTimersByTime(2600);
    expect(message?.dataset.visible).toBe("false");
    expect(message?.textContent).toBe("");
  });

  it("keeps a sticky command echo until it is replaced or hidden", () => {
    showEditorMessage(":wq", "command", { sticky: true });
    vi.advanceTimersByTime(10000);
    const message = document.querySelector<HTMLElement>("[data-editor-message]");
    expect(message?.textContent).toBe(":wq");
    expect(message?.dataset.kind).toBe("command");
    hideEditorMessage();
    expect(message?.dataset.visible).toBe("false");
  });

  it("marks errors so the stylesheet can rail them differently", () => {
    showEditorMessage("E37: No write since last change", "error");
    expect(document.querySelector<HTMLElement>("[data-editor-message]")?.dataset.kind).toBe("error");
  });
});
