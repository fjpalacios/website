import {
  assignSearchRegister,
  findSearchRanges,
  foldSearchText,
  nextSearchMatch,
  splitSearchTerms,
  termRangesInText,
} from "@scripts/editorSearch";
import { describe, expect, it } from "vitest";

describe("foldSearchText", () => {
  it("lowercases and strips accents, keeping an offset back to every source character", () => {
    const { folded, offsets } = foldSearchText("Informática");
    expect(folded).toBe("informatica");
    expect(offsets).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("maps a character that folds to nothing back to itself without breaking the map", () => {
    // A bare combining acute folds away; the offsets still line up.
    const { folded, offsets } = foldSearchText("áb");
    expect(folded).toBe("ab");
    expect(offsets).toEqual([0, 2]);
  });
});

describe("termRangesInText", () => {
  it("finds literal matches regardless of case and accents, in source offsets", () => {
    const text = "La Informática moderna y la informatica clasica";
    expect(termRangesInText(text, ["informatica"])).toEqual([
      { start: 3, end: 14 },
      { start: 28, end: 39 },
    ]);
    expect(termRangesInText("INFORMÁTICA", ["informatica"])).toEqual([{ start: 0, end: 11 }]);
  });

  it("returns several terms in document order and drops overlaps", () => {
    const text = "git y github y git";
    expect(termRangesInText(text, ["github", "git"])).toEqual([
      { start: 0, end: 3 },
      { start: 6, end: 12 },
      { start: 15, end: 18 },
    ]);
  });

  it("treats the pattern as literal text, never as a regular expression", () => {
    expect(termRangesInText("a.b y axb", ["a.b"])).toEqual([{ start: 0, end: 3 }]);
    expect(termRangesInText("nada por aqui", ["zzz"])).toEqual([]);
    expect(termRangesInText("algo", [])).toEqual([]);
  });
});

describe("splitSearchTerms", () => {
  it("splits a Telescope query into unique terms", () => {
    expect(splitSearchTerms("  george   orwell 1984 ")).toEqual(["george", "orwell", "1984"]);
    expect(splitSearchTerms("git git")).toEqual(["git"]);
    expect(splitSearchTerms("   ")).toEqual([]);
  });
});

describe("findSearchRanges", () => {
  it("walks the reading body, skips ignored regions and includes folded content", () => {
    document.body.innerHTML = `
      <main data-pagefind-body>
        <p>Primera mención a Orwell.</p>
        <div data-pagefind-ignore><p>Orwell en el rail, fuera.</p></div>
        <h2>Sección</h2>
        <p hidden>Orwell dentro de un pliegue cerrado.</p>
        <script>var orwell = 1;</script>
      </main>`;
    const main = document.querySelector("main");
    if (!main) throw new Error("fixture missing");
    const ranges = findSearchRanges([main], ["orwell"]);
    expect(ranges.map((range) => range.toString())).toEqual(["Orwell", "Orwell"]);
  });
});

describe("assignSearchRegister", () => {
  it("makes the assigned text the pattern n walks, and the empty string erases it for good", () => {
    document.body.innerHTML = "";
    const message = document.createElement("div");
    message.setAttribute("data-editor-message", "");
    document.body.appendChild(message);
    try {
      assignSearchRegister("orwell");
      nextSearchMatch(1);
      // The pattern exists, so n reports a failed hunt on a page with
      // no reading body — never a missing pattern.
      expect(message.textContent).toBe("E486: Pattern not found: orwell");
      assignSearchRegister("");
      nextSearchMatch(1);
      expect(message.textContent).toBe("E35: No previous regular expression");
    } finally {
      message.remove();
    }
  });

  it("walks the matches of an assigned pattern even where the paint falls back to marks", () => {
    // happy-dom has no CSS Highlight API, so this exercises the
    // <mark> fallback: assigning paints once, and n paints again —
    // the walk must still find its matches after the second paint.
    document.body.innerHTML = `
      <main data-pagefind-body>
        <p>Primera mención a Orwell.</p>
        <p>Segunda mención a Orwell.</p>
      </main>`;
    const message = document.createElement("div");
    message.setAttribute("data-editor-message", "");
    document.body.appendChild(message);
    try {
      assignSearchRegister("orwell");
      nextSearchMatch(1);
      expect(message.textContent).toBe("/orwell [1 de 2]");
    } finally {
      message.remove();
    }
  });
});
