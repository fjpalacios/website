import { describe, expect, it } from "vitest";

import { getPublicationDateDisplay } from "@/utils/dateFormat";

describe("getPublicationDateDisplay", () => {
  const date = new Date("2024-01-01T00:30:00.000Z");

  it("returns localized Spanish display, ISO date, and accessible date in UTC", () => {
    expect(getPublicationDateDisplay(date, "es")).toEqual({
      visual: "1 ene 2024",
      datetime: "2024-01-01",
      aria: "1 de enero de 2024",
    });
  });

  it("returns localized English display, ISO date, and accessible date in UTC", () => {
    expect(getPublicationDateDisplay(date, "en")).toEqual({
      visual: "Jan 1, 2024",
      datetime: "2024-01-01",
      aria: "January 1, 2024",
    });
  });
});
