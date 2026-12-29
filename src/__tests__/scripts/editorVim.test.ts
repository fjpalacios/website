import {
  colorschemeMessage,
  commonPrefix,
  countVisualLines,
  countYankedLines,
  editorModeFor,
  exCommandCompletions,
  exCommandResult,
  rulerText,
  yankMessage,
  yankMessageForSelection,
} from "@scripts/editorVim";
import { nextTelescopeIndex, telescopeCounter, telescopeKeyDelta } from "@scripts/telescope";
import { describe, expect, it } from "vitest";

describe("yankMessage", () => {
  it("counts source lines for clipboard writes, the way Vim reports a yank", () => {
    expect(countYankedLines("")).toBe(0);
    expect(countYankedLines("one")).toBe(1);
    expect(countYankedLines("one\n")).toBe(1);
    expect(countYankedLines("one\ntwo\n")).toBe(2);
    expect(countYankedLines("one\r\ntwo\r\nthree")).toBe(3);
    expect(countYankedLines("\n")).toBe(1);
  });

  it("uses the singular for one line and stays silent for an empty copy", () => {
    expect(yankMessage("")).toBeNull();
    expect(yankMessage("one")).toBe("1 line yanked");
    expect(yankMessage("one\ntwo")).toBe("2 lines yanked");
  });
});

describe("countVisualLines", () => {
  const rect = (top: number, height = 22, width = 300, region = 0) => ({ top, height, width, region });

  it("counts a partial line as one and ignores empty fragments", () => {
    expect(countVisualLines([])).toBe(0);
    expect(countVisualLines([rect(10, 22, 40)])).toBe(1);
    expect(countVisualLines([rect(10, 22, 0), rect(40, 0, 300)])).toBe(0);
  });

  it("counts the rendered rows of three paragraphs, not the blank lines between them", () => {
    // Three paragraphs wrapping to 3, 2 and 3 rows, separated by the
    // paragraph gap: the copied text holds 5 lines, the screen 8.
    const rows = [0, 26, 52, 94, 120, 162, 188, 214].map((top) => rect(top));
    expect(countVisualLines(rows)).toBe(8);
  });

  it("keeps inline fragments with a shifted top on the line they sit in", () => {
    // Small inline code and a superscript share the row; the wrapped
    // continuation below is the second line.
    const fragments = [rect(100, 22, 96), rect(105, 15, 53), rect(99.6, 14, 6), rect(100, 22, 67), rect(126)];
    expect(countVisualLines(fragments)).toBe(2);
  });

  it("separates tight heading rows whose fragments overlap a little", () => {
    expect(countVisualLines([rect(0, 24), rect(19.8, 24)])).toBe(2);
  });

  it("counts a blank code line and a flex row as the rows they render", () => {
    expect(countVisualLines([rect(0, 19, 100), rect(21, 19, 8), rect(42, 19, 100)])).toBe(3);
    expect(countVisualLines([rect(0, 22, 163), rect(0, 22, 96)])).toBe(1);
  });

  it("does not merge rows that share a top across regions, whatever the order", () => {
    const rows = [rect(26, 22, 300, 1), rect(0, 22, 300, 2), rect(0, 22, 300, 1), rect(26, 22, 300, 2)];
    expect(countVisualLines(rows)).toBe(4);
  });
});

describe("yankMessageForSelection", () => {
  it("reports the visual lines of a selection over its copied text lines", () => {
    expect(yankMessageForSelection("one\n\ntwo\n\nthree", 8)).toBe("8 lines yanked");
    expect(yankMessageForSelection("word", 1)).toBe("1 line yanked");
    expect(yankMessageForSelection("https://fjp.es/es/rss.xml", 1)).toBe("1 line yanked");
  });

  it("falls back to the text lines when the selection cannot be measured", () => {
    expect(yankMessageForSelection("one\ntwo", null)).toBe("2 lines yanked");
    expect(yankMessageForSelection("   ", null)).toBe("1 line yanked");
    expect(yankMessageForSelection("real text", 0)).toBe("1 line yanked");
  });

  it("stays silent for an empty copy and for a selection of blank space only", () => {
    expect(yankMessageForSelection("", 3)).toBeNull();
    expect(yankMessageForSelection("\n\n", 0)).toBeNull();
  });
});

describe("colorschemeMessage", () => {
  it("names the scheme after the theme it applies", () => {
    expect(colorschemeMessage("dark")).toBe(":colorscheme fjp-dark");
    expect(colorschemeMessage("light")).toBe(":colorscheme fjp-light");
  });
});

describe("exCommandResult", () => {
  it("closes a closable buffer on :q and announces the bdelete on :q!", () => {
    expect(exCommandResult("q", "es", "dark", "libros.md")).toEqual({
      message: "",
      kind: "info",
      closeBuffer: true,
    });
    expect(exCommandResult("quit", "en", "dark", "books.md")?.closeBuffer).toBe(true);
    expect(exCommandResult("q!", "es", "dark", "libros.md")).toEqual({
      message: ":bdelete libros.md",
      kind: "info",
      closeBuffer: true,
    });
    expect(exCommandResult("quit!", "en", "dark", "books.md")?.message).toBe(":bdelete books.md");
  });

  it("answers quit on a pinned buffer with E37 in both languages", () => {
    expect(exCommandResult("q", "es")?.message).toContain("E37: No write since last change");
    expect(exCommandResult("quit", "en")?.message).toContain("E37: No write since last change");
    expect(exCommandResult("q!", "es")?.message).toContain("E37");
    expect(exCommandResult("q", "es")?.kind).toBe("error");
    expect(exCommandResult("q", "es")?.closeBuffer).toBeUndefined();
    expect(exCommandResult("q!", "es")?.closeBuffer).toBeUndefined();
  });

  it("keeps E37 for write-and-quit even on a closable buffer", () => {
    for (const command of ["wq", "wq!", "x", "ZZ"]) {
      const result = exCommandResult(command, "es", "dark", "libros.md");
      expect(result?.message).toContain("E37");
      expect(result?.closeBuffer).toBeUndefined();
    }
  });

  it("runs :colorscheme like Vim: bare names the current scheme, a known name applies it", () => {
    expect(exCommandResult("colorscheme", "es", "dark")).toEqual({ message: "fjp-dark", kind: "info" });
    expect(exCommandResult("colorscheme", "en", "light")).toEqual({ message: "fjp-light", kind: "info" });
    expect(exCommandResult("colorscheme fjp-light", "es", "dark")).toEqual({
      message: ":colorscheme fjp-light",
      kind: "info",
      theme: "light",
    });
    expect(exCommandResult("colo fjp-dark", "en", "light")).toEqual({
      message: ":colorscheme fjp-dark",
      kind: "info",
      theme: "dark",
    });
  });

  it("answers an unknown colorscheme with E185 and applies nothing", () => {
    const result = exCommandResult("colorscheme tokyonight", "es", "dark");
    expect(result).toEqual({ message: "E185: Cannot find color scheme 'tokyonight'", kind: "error" });
    expect(result?.theme).toBeUndefined();
  });

  it("routes the third-batch commands to their vim actions", () => {
    expect(exCommandResult("cnext", "es")?.vimAction).toBe("quickfix-next");
    expect(exCommandResult("cprev", "en")?.vimAction).toBe("quickfix-prev");
    expect(exCommandResult("copen", "es")?.vimAction).toBe("quickfix-open");
    expect(exCommandResult("registers", "es")?.vimAction).toBe("registers");
    expect(exCommandResult("reg 2", "en")?.vimAction).toBe("registers:2");
    expect(exCommandResult("marks", "es")?.vimAction).toBe("marks");
    expect(exCommandResult("jumps", "es")?.vimAction).toBe("jumps");
    expect(exCommandResult("terminal", "en")?.vimAction).toBe("terminal");
    expect(exCommandResult("GitStatus", "es")?.vimAction).toBe("git-status");
    expect(exCommandResult("help gitstatus", "es")?.vimAction).toBe("help:gitstatus");
    expect(exCommandResult("help", "es")?.vimAction).toBe("help:fjp.es");
    expect(exCommandResult("help folds", "en")?.vimAction).toBe("help:folds");
    expect(exCommandResult("help nowhere", "es")?.message).toBe("E149: Sorry, no help for nowhere");
  });

  it("answers write attempts and unknown commands like Vim", () => {
    expect(exCommandResult("w", "es")?.message).toContain("E212");
    expect(exCommandResult("frobnicate", "en")?.message).toBe("E492: Not an editor command: frobnicate");
    expect(exCommandResult("", "es")).toBeNull();
    expect(exCommandResult("  ", "en")).toBeNull();
  });

  it("applies :set and carries the new settings in the result", () => {
    expect(exCommandResult("set colorcolumn=72", "es")).toEqual({
      message: "",
      kind: "info",
      settings: { colorcolumn: 72, textwidth: 84, wrap: true, hlsearch: true },
    });
    expect(exCommandResult("set", "es")).toEqual({
      message: "colorcolumn=80  textwidth=84  wrap  hlsearch",
      kind: "info",
    });
    expect(exCommandResult("set textwidth?", "en")?.message).toBe("textwidth=84");
    expect(exCommandResult("set nowrap", "es")?.settings?.wrap).toBe(false);
  });

  it("answers :set errors like Vim and still carries what applied before the error", () => {
    expect(exCommandResult("set number", "es")).toEqual({ message: "E518: Unknown option: number", kind: "error" });
    const partial = exCommandResult("set nowrap bogus", "es");
    expect(partial?.message).toBe("E518: Unknown option: bogus");
    expect(partial?.kind).toBe("error");
    expect(partial?.settings?.wrap).toBe(false);
  });

  it("routes :nohlsearch and :noh to the search suspension", () => {
    expect(exCommandResult("nohlsearch", "es")?.vimAction).toBe("search-suspend");
    expect(exCommandResult("noh", "en")?.vimAction).toBe("search-suspend");
  });

  it("assigns the search register with :let @/ and a string literal", () => {
    expect(exCommandResult('let @/ = ""', "es")).toEqual({ message: "", kind: "info", searchRegister: "" });
    expect(exCommandResult('let @/="orwell"', "es")).toEqual({ message: "", kind: "info", searchRegister: "orwell" });
    expect(exCommandResult("let @/ = 'orwell'", "en")).toEqual({ message: "", kind: "info", searchRegister: "orwell" });
    expect(exCommandResult('let   @/   =   "gran hermano"', "es")?.searchRegister).toBe("gran hermano");
    expect(exCommandResult("let @/ = 'it''s'", "es")?.searchRegister).toBe("it's");
  });

  it("refuses every other :let the way Vim refuses, with no register carried", () => {
    expect(exCommandResult("let @/ = orwell", "es")).toEqual({
      message: "E121: Undefined variable: orwell",
      kind: "error",
    });
    expect(exCommandResult('let @/ = "a" . "b"', "es")).toEqual({
      message: 'E15: Invalid expression: "a" . "b"',
      kind: "error",
    });
    expect(exCommandResult("let @/ =", "es")?.kind).toBe("error");
    expect(exCommandResult("let @/", "es")?.kind).toBe("error");
    expect(exCommandResult('let @a = "x"', "es")).toEqual({
      message: "E354: Invalid register name: 'a'",
      kind: "error",
    });
    expect(exCommandResult('let contador = "x"', "es")).toEqual({
      message: "E121: Undefined variable: contador",
      kind: "error",
    });
    expect(exCommandResult('let @a = "x"', "es")?.searchRegister).toBeUndefined();
  });
});

describe("exCommandCompletions", () => {
  it("offers the known command names behind a typed prefix", () => {
    expect(exCommandCompletions("")).toContain("colorscheme");
    expect(exCommandCompletions("")).toContain("libros");
    expect(exCommandCompletions("c")).toEqual([
      "colorscheme",
      "colo",
      "cnext",
      "cprev",
      "copen",
      "categorias",
      "cursos",
      "cv",
    ]);
    expect(exCommandCompletions("c", "en")).toEqual([
      "colorscheme",
      "colo",
      "cnext",
      "cprev",
      "copen",
      "categories",
      "challenges",
      "courses",
      "cv",
    ]);
    expect(exCommandCompletions("help f")).toEqual(["help fjp.es", "help folds"]);
    expect(exCommandCompletions("help ")).toContain("help registers");
    expect(exCommandCompletions("lib")).toEqual(["libros"]);
    expect(exCommandCompletions("boo", "en")).toEqual(["books"]);
    expect(exCommandCompletions("q")).toEqual(["q", "q!"]);
    expect(exCommandCompletions("w")).toEqual(["w", "wq"]);
    expect(exCommandCompletions("wq")).toEqual(["wq"]);
    expect(exCommandCompletions("zzz")).toEqual([]);
  });

  it("completes scheme names after colorscheme and its alias, nothing else with arguments", () => {
    expect(exCommandCompletions("colorscheme ")).toEqual(["colorscheme fjp-dark", "colorscheme fjp-light"]);
    expect(exCommandCompletions("colorscheme fjp-l")).toEqual(["colorscheme fjp-light"]);
    expect(exCommandCompletions("colo fjp-")).toEqual(["colo fjp-dark", "colo fjp-light"]);
    expect(exCommandCompletions("colorscheme tokyo")).toEqual([]);
    expect(exCommandCompletions("wq now")).toEqual([]);
    expect(exCommandCompletions("e lib")).toEqual(["e libros.md"]);
    expect(exCommandCompletions("e boo", "en")).toEqual(["e books.md"]);
    expect(exCommandCompletions("edit ini")).toEqual(["edit inicio.md"]);
  });

  it("completes :set option names and values behind Tab", () => {
    expect(exCommandCompletions("set")).toContain("set");
    expect(exCommandCompletions("set co")).toEqual(["set colorcolumn"]);
    expect(exCommandCompletions("set textwidth=")).toEqual([
      "set textwidth=62",
      "set textwidth=76",
      "set textwidth=84",
      "set textwidth=92",
    ]);
    expect(exCommandCompletions("noh")).toEqual(["nohlsearch", "noh"]);
  });

  it("completes :let @/ and its clearing form behind Tab", () => {
    expect(exCommandCompletions("le")).toEqual(["let"]);
    expect(exCommandCompletions("let ")).toEqual(["let @/"]);
    expect(exCommandCompletions("let @")).toEqual(["let @/"]);
    expect(exCommandCompletions("let @/ =")).toEqual(['let @/ = ""']);
    expect(exCommandCompletions("let x")).toEqual([]);
  });

  it("finds the prefix every candidate shares", () => {
    expect(commonPrefix(["colorscheme", "colo"])).toBe("colo");
    expect(commonPrefix(["colorscheme fjp-dark", "colorscheme fjp-light"])).toBe("colorscheme fjp-");
    expect(commonPrefix(["q", "q!"])).toBe("q");
    expect(commonPrefix([])).toBe("");
  });
});

describe("telescope selection", () => {
  it("wraps around both ends and starts from the nearest end", () => {
    expect(nextTelescopeIndex(-1, 3, 1)).toBe(0);
    expect(nextTelescopeIndex(-1, 3, -1)).toBe(2);
    expect(nextTelescopeIndex(2, 3, 1)).toBe(0);
    expect(nextTelescopeIndex(0, 3, -1)).toBe(2);
    expect(nextTelescopeIndex(0, 0, 1)).toBe(-1);
  });

  it("moves on arrows and Ctrl-j/Ctrl-k, never on the browser-owned Ctrl-n/Ctrl-p", () => {
    expect(telescopeKeyDelta("ArrowDown", false)).toBe(1);
    expect(telescopeKeyDelta("ArrowUp", false)).toBe(-1);
    expect(telescopeKeyDelta("j", true)).toBe(1);
    expect(telescopeKeyDelta("k", true)).toBe(-1);
    expect(telescopeKeyDelta("J", true)).toBe(1);
    expect(telescopeKeyDelta("n", true)).toBe(0);
    expect(telescopeKeyDelta("p", true)).toBe(0);
    expect(telescopeKeyDelta("j", false)).toBe(0);
    expect(telescopeKeyDelta("k", false)).toBe(0);
  });

  it("formats the counter as selected over total", () => {
    expect(telescopeCounter(-1, 0)).toBe("0/0");
    expect(telescopeCounter(0, 12)).toBe("1/12");
    expect(telescopeCounter(11, 12)).toBe("12/12");
  });
});

describe("ex navigation commands", () => {
  it("navigates to sections by their Spanish and English names", () => {
    expect(exCommandResult("libros", "es")?.navigate).toBe("/es/libros");
    expect(exCommandResult("books", "en")?.navigate).toBe("/en/books");
    expect(exCommandResult("books", "es")?.navigate).toBe("/es/libros");
    expect(exCommandResult("inicio", "es")?.navigate).toBe("/es/");
    expect(exCommandResult("home", "en")?.navigate).toBe("/en/");
    expect(exCommandResult("cv", "es")?.navigate).toBe("/es/cv/");
    expect(exCommandResult("cv", "en")?.navigate).toBe("/en/cv/");
    expect(exCommandResult("sobre-mi", "es")?.navigate).toBe("/es/acerca-de");
    expect(exCommandResult("about", "en")?.navigate).toBe("/en/about");
    expect(exCommandResult("autores", "es")?.navigate).toBe("/es/autores");
    expect(exCommandResult("retos", "es")?.navigate).toBe("/es/retos");
    expect(exCommandResult("challenges", "en")?.navigate).toBe("/en/challenges");
    expect(exCommandResult("privacidad", "es")?.navigate).toBe("/es/privacidad");
    expect(exCommandResult("rss", "es")?.navigate).toBe("/es/feeds");
    expect(exCommandResult("estanteria", "es")?.navigate).toBe("/es/libros/estanteria");
    expect(exCommandResult("stats", "en")?.navigate).toBe("/en/books/stats");
    expect(exCommandResult("experiencia", "es")?.navigate).toBe("/es/#home-experience-buffer");
  });

  it("opens section files with :e, with or without the .md suffix", () => {
    expect(exCommandResult("e libros.md", "es")?.navigate).toBe("/es/libros");
    expect(exCommandResult("e libros", "es")?.navigate).toBe("/es/libros");
    expect(exCommandResult("edit cv.md", "en")?.navigate).toBe("/en/cv/");
    expect(exCommandResult("libros.md", "es")?.navigate).toBe("/es/libros");
    expect(exCommandResult("e /es/libros/1984-de-george-orwell", "es")?.navigate).toBe(
      "/es/libros/1984-de-george-orwell",
    );
  });

  it("answers :e without a file and unknown files like Vim", () => {
    expect(exCommandResult("e", "es")).toEqual({ message: "E32: No file name", kind: "error" });
    expect(exCommandResult("e no-existe.md", "es")?.message).toContain("E484");
    expect(exCommandResult("e https://example.com", "es")?.message).toContain("E484");
    expect(exCommandResult("libros ahora", "es")?.message).toBe("E492: Not an editor command: libros ahora");
  });
});

describe("editorModeFor", () => {
  it("is INSERT in a text field, VISUAL over a selection and NORMAL otherwise", () => {
    expect(editorModeFor({ textFieldFocused: true, hasSelection: false })).toBe("insert");
    expect(editorModeFor({ textFieldFocused: false, hasSelection: true })).toBe("visual");
    expect(editorModeFor({ textFieldFocused: false, hasSelection: false })).toBe("normal");
    // Selecting inside the search prompt is still typing there.
    expect(editorModeFor({ textFieldFocused: true, hasSelection: true })).toBe("insert");
  });
});

describe("exCommandResult :ls", () => {
  it("routes :ls and :buffers to the buffer list action", () => {
    expect(exCommandResult("ls", "es")).toEqual({ message: "", kind: "info", vimAction: "buffers" });
    expect(exCommandResult("buffers", "en")).toEqual({ message: "", kind: "info", vimAction: "buffers" });
  });

  it("completes the command names", () => {
    expect(exCommandCompletions("ls", "es")).toEqual(["ls"]);
    expect(exCommandCompletions("buf", "es")).toEqual(["buffers"]);
  });
});

describe("rulerText", () => {
  it("names the edges the way the Vim ruler does", () => {
    expect(rulerText(0, 800, 4000)).toBe("Top");
    expect(rulerText(3200, 800, 4000)).toBe("Bot");
    expect(rulerText(0, 800, 700)).toBe("All");
  });

  it("reports the percentage scrolled in between", () => {
    expect(rulerText(800, 800, 4000)).toBe("25%");
    expect(rulerText(1600, 800, 4000)).toBe("50%");
  });
});

describe("countVisualLines geometry", () => {
  const rect = (top: number, height = 22, width = 300, region = 0) => ({ top, height, width, region });

  it("counts the same rows however the fragments are ordered", () => {
    const rows = [rect(0), rect(26), rect(52), rect(0, 22, 300, 1), rect(26, 22, 300, 1)];
    expect(countVisualLines(rows)).toBe(5);
    expect(countVisualLines([...rows].reverse())).toBe(5);
  });

  it("joins a fragment overlapping exactly half the smaller height, and splits one just under", () => {
    expect(countVisualLines([rect(0, 20), rect(10, 20)])).toBe(1);
    expect(countVisualLines([rect(0, 20), rect(11, 20)])).toBe(2);
  });
});

describe("exCommandResult exact answers", () => {
  it("answers :w and :write with the exact E212 line in both languages", () => {
    expect(exCommandResult("w", "es")).toEqual({
      message: "E212: Can't open file for writing — búfer de solo lectura",
      kind: "error",
    });
    expect(exCommandResult("write", "en")).toEqual({
      message: "E212: Can't open file for writing — read-only buffer",
      kind: "error",
    });
  });

  it("answers :wq and :q! on a pinned buffer with their exact lines", () => {
    expect(exCommandResult("wq", "es")).toEqual({
      message: "E37: No write since last change — y no hay dónde escribir: búfer de solo lectura",
      kind: "error",
    });
    expect(exCommandResult("wq", "en")).toEqual({
      message: "E37: No write since last change — and nowhere to write: read-only buffer",
      kind: "error",
    });
    expect(exCommandResult("q!", "es")).toEqual({
      message: "E37: No write since last change — ni con !, este búfer se queda",
      kind: "error",
    });
    expect(exCommandResult("q!", "en")).toEqual({
      message: "E37: No write since last change — not even with !, this buffer stays",
      kind: "error",
    });
    expect(exCommandResult("q", "en")).toEqual({
      message: "E37: No write since last change (add ! to override)",
      kind: "error",
    });
  });

  it("carries the file in the :e answer for a section, exactly as Vim echoes it", () => {
    expect(exCommandResult("e libros.md", "es")).toEqual({
      message: ":e libros.md",
      kind: "info",
      navigate: "/es/libros",
    });
    expect(exCommandResult("e géneros", "es")?.navigate).toBe("/es/generos");
    expect(exCommandResult("GÉNEROS", "es")?.navigate).toBe("/es/generos");
    expect(exCommandResult("e  libros", "es")?.navigate).toBe("/es/libros");
  });

  it("refuses paths that only almost stay inside the site", () => {
    expect(exCommandResult("e /es/libros!", "es")?.message).toBe("E484: Can't open file /es/libros!");
    expect(exCommandResult("e /es/libros#TOP", "es")?.message).toBe("E484: Can't open file /es/libros#TOP");
  });

  it("names a multiword colorscheme whole in its E185, and a bare one names the current scheme", () => {
    expect(exCommandResult("colorscheme blue red", "es")?.message).toBe("E185: Cannot find color scheme 'blue red'");
    expect(exCommandResult("colorscheme", "es")).toEqual({ message: "fjp-dark", kind: "info" });
  });

  it("answers a :set of pure queries with no settings attached, joined the Vim way", () => {
    expect(exCommandResult("set colorcolumn?", "es")).toEqual({ message: "colorcolumn=80", kind: "info" });
    expect(exCommandResult("set colorcolumn? textwidth?", "es")?.message).toBe("colorcolumn=80  textwidth=84");
  });

  it("routes the remaining panel commands to their exact actions", () => {
    expect(exCommandResult("diff", "es")).toEqual({ message: "", kind: "info", vimAction: "diff" });
    expect(exCommandResult("term", "en")).toEqual({ message: "", kind: "info", vimAction: "terminal" });
    expect(exCommandResult("reg", "es")).toEqual({ message: "", kind: "info", vimAction: "registers" });
  });
});

describe("every section by name", () => {
  const sections: Array<[string, string, string, string]> = [
    ["inicio", "home", "/es/", "/en/"],
    ["experiencia", "experience", "/es/#home-experience-buffer", "/en/#home-experience-buffer"],
    ["sobre-mi", "about", "/es/acerca-de", "/en/about"],
    ["publicaciones", "posts", "/es/publicaciones", "/en/posts"],
    ["tutoriales", "tutorials", "/es/tutoriales", "/en/tutorials"],
    ["libros", "books", "/es/libros", "/en/books"],
    ["estanteria", "shelf", "/es/libros/estanteria", "/en/books/shelf"],
    ["estadisticas", "stats", "/es/libros/estadisticas", "/en/books/stats"],
    ["autores", "authors", "/es/autores", "/en/authors"],
    ["categorias", "categories", "/es/categorias", "/en/categories"],
    ["generos", "genres", "/es/generos", "/en/genres"],
    ["editoriales", "publishers", "/es/editoriales", "/en/publishers"],
    ["series", "series", "/es/series", "/en/series"],
    ["retos", "challenges", "/es/retos", "/en/challenges"],
    ["cursos", "courses", "/es/cursos", "/en/courses"],
    ["feeds", "feeds", "/es/feeds", "/en/feeds"],
    ["privacidad", "privacy", "/es/privacidad", "/en/privacy"],
    ["cv", "cv", "/es/cv/", "/en/cv/"],
  ];

  it.each(sections)("%s / %s lands on its own page in both languages", (esName, enName, esHref, enHref) => {
    expect(exCommandResult(esName, "es")?.navigate).toBe(esHref);
    expect(exCommandResult(enName, "en")?.navigate).toBe(enHref);
    expect(exCommandResult(enName, "es")?.navigate).toBe(esHref);
    expect(exCommandResult(esName, "en")?.navigate).toBe(enHref);
  });
});

describe("exCommandCompletions anchors", () => {
  it("offers the panel and listing commands among the bare names", () => {
    const all = exCommandCompletions("");
    for (const name of [
      "terminal",
      "term",
      "registers",
      "reg",
      "marks",
      "jumps",
      "diff",
      "GitStatus",
      "help",
      "edit",
    ]) {
      expect(all).toContain(name);
    }
  });

  it("never completes a command Vim would not run from this line", () => {
    expect(exCommandCompletions("x")).toEqual(["x"]);
    expect(exCommandCompletions("xhelp f")).toEqual([]);
    expect(exCommandCompletions("colorscheme fjp-dark extra")).toEqual([]);
    expect(exCommandCompletions("help  folds")).toEqual(["help folds"]);
  });
});

describe("rulerText boundaries", () => {
  it("clamps the percentage into 1..99 and names the exact edges", () => {
    expect(rulerText(0, 100, 100)).toBe("All");
    expect(rulerText(899, 100, 1000)).toBe("Bot");
    expect(rulerText(1, 100, 1000)).toBe("1%");
    expect(rulerText(898, 100, 1000)).toBe("99%");
  });
});
