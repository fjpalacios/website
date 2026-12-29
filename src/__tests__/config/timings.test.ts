import { describe, it, expect } from "vitest";

import { TIMINGS } from "@/config/timings";

describe("TIMINGS", () => {
  it("pins the search focus, copy feedback and message delays the page scripts read", () => {
    // Search.astro serializes SEARCH_INPUT_FOCUS_MS and DocumentScripts.astro serializes
    // CODE_COPY_FEEDBACK_MS into inline scripts; no other test observes those values.
    expect(TIMINGS).toEqual({
      SEARCH_INPUT_FOCUS_MS: 300,
      CODE_COPY_FEEDBACK_MS: 2000,
      EDITOR_MESSAGE_MS: 2600,
    });
  });
});
