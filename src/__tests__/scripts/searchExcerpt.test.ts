import { stripTitleFromExcerpt } from "@scripts/searchExcerpt";
import { describe, expect, it } from "vitest";

describe("stripTitleFromExcerpt", () => {
  it("drops breadcrumb and heading repetitions of the title", () => {
    expect(
      stripTitleFromExcerpt(
        "de George <mark>Orwell</mark>. 1984, de George <mark>Orwell</mark>. Reseña publicada el 1 de diciembre de 2016.",
        "1984, de George Orwell",
      ),
    ).toBe("Reseña publicada el 1 de diciembre de 2016.");
  });

  it("drops a prefixed meta title and the bare name after it", () => {
    expect(
      stripTitleFromExcerpt(
        "Autor: George <mark>Orwell</mark>. George <mark>Orwell</mark>. Biografía.",
        "Autor: George Orwell",
      ),
    ).toBe("Biografía.");
  });

  it("keeps an excerpt that merely mentions the title later", () => {
    expect(stripTitleFromExcerpt("Si has leído 1984 de George Orwell seguro que disfrutas.", "Fahrenheit 451")).toBe(
      "Si has leído 1984 de George Orwell seguro que disfrutas.",
    );
  });

  it("never empties the excerpt", () => {
    expect(stripTitleFromExcerpt("George Orwell.", "Autor: George Orwell")).toBe("George Orwell.");
  });
});
