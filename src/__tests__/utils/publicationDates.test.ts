import { describe, expect, it } from "vitest";

import { formatPublicationDate } from "@/utils/publicationDates";

describe("formatPublicationDate", () => {
  const date = new Date("2017-10-31T12:00:00.000Z");

  it("formats Spanish publication dates using the Spanish locale", () => {
    expect(formatPublicationDate(date, "es")).toBe("31 oct 2017");
  });

  it("formats English publication dates using the English locale", () => {
    expect(formatPublicationDate(date, "en")).toBe("Oct 31, 2017");
  });
});
