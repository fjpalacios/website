import {
  applySetArguments,
  formatSettings,
  parseStoredSettings,
  TEXTWIDTH_MEASURES,
  type EditorSettings,
} from "@scripts/editorSettings";
import {
  beginExHistoryRecall,
  exHistoryRecallLine,
  nextExHistory,
  stepExHistoryRecall,
} from "@scripts/editorShortcuts";
import {
  commonPrefix,
  countVisualLines,
  exCommandCompletions,
  exCommandResult,
  rulerText,
  type VisualLineRect,
} from "@scripts/editorVim";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

/**
 * Property-based tests for the ex command surface. The example tests
 * in editorVim.test.ts pin the answers Javi reads; these state the
 * rules the whole grammar has to keep for any input, generated from
 * the grammar's own tokens plus arbitrary junk, so a case nobody
 * thought of is exactly what gets tried. Every property runs the
 * real parser — no reimplementation beside the history model, which
 * is the specification of the recorder stated a second way.
 */

const LANGS = ["es", "en"] as const;

const COMMAND_WORDS = [
  "q",
  "q!",
  "quit",
  "quit!",
  "wq",
  "wq!",
  "x",
  "ZZ",
  "w",
  "write",
  "cnext",
  "cprev",
  "copen",
  "marks",
  "jumps",
  "terminal",
  "term",
  "diff",
  "GitStatus",
  "ls",
  "buffers",
  "registers",
  "reg",
  "nohlsearch",
  "noh",
  "help",
  "colorscheme",
  "colo",
  "e",
  "edit",
  "set",
];

const SECTION_WORDS = [
  "inicio",
  "home",
  "experiencia",
  "experience",
  "sobre-mi",
  "about",
  "acerca-de",
  "publicaciones",
  "posts",
  "tutoriales",
  "tutorials",
  "libros",
  "books",
  "estanteria",
  "shelf",
  "estadisticas",
  "stats",
  "autores",
  "authors",
  "categorias",
  "categories",
  "generos",
  "genres",
  "editoriales",
  "publishers",
  "series",
  "retos",
  "challenges",
  "cursos",
  "courses",
  "feeds",
  "rss",
  "privacidad",
  "privacy",
  "cv",
];

const ARG_WORDS = [
  "fjp-dark",
  "fjp-light",
  "folds",
  "ex",
  "gitstatus",
  "libros.md",
  "generos.md",
  "/es/libros",
  "/en/books",
  "/es/libros#top",
  "colorcolumn=80",
  "colorcolumn=1000",
  "colorcolumn=-1",
  "textwidth=62",
  "textwidth=63",
  "wrap",
  "nowrap",
  "cc?",
  "hlsearch",
  "invwrap",
  "bogus",
  "0",
  "80",
  "999",
];

const wordArb = fc.oneof(
  fc.constantFrom(...COMMAND_WORDS),
  fc.constantFrom(...SECTION_WORDS),
  fc.constantFrom(...ARG_WORDS),
  fc.string({ maxLength: 10 }),
);

const commandLineArb = fc
  .record({
    words: fc.array(wordArb, { maxLength: 4 }),
    separator: fc.constantFrom(" ", "  ", "\t"),
    padStart: fc.boolean(),
    padEnd: fc.boolean(),
  })
  .map(
    ({ words, separator, padStart, padEnd }) => `${padStart ? " " : ""}${words.join(separator)}${padEnd ? " " : ""}`,
  );

const settingsArb: fc.Arbitrary<EditorSettings> = fc.record({
  colorcolumn: fc.integer({ min: 0, max: 999 }),
  textwidth: fc.constantFrom(...TEXTWIDTH_MEASURES),
  wrap: fc.boolean(),
  hlsearch: fc.boolean(),
});

const historyCommandsArb = fc.array(
  fc.oneof(
    fc.constantFrom("q", "set wrap", "e libros", "colorscheme", "help", "  q  ", "", "   "),
    fc.string({ maxLength: 8 }),
  ),
  { maxLength: 120 },
);

describe("exCommandResult properties", () => {
  it("never throws, and only answers in Vim's voice: null for a blank line, E### for an error", async () => {
    await fc.assert(
      fc.property(
        commandLineArb,
        fc.constantFrom(...LANGS),
        fc.constantFrom("dark", "light"),
        fc.option(fc.constant("libros.md"), { nil: null }),
        settingsArb,
        (line, lang, theme, bufferFile, settings) => {
          const result = exCommandResult(line, lang, theme, bufferFile, settings);
          if (line.trim() === "") {
            expect(result).toBeNull();
            return;
          }
          if (result === null) {
            // The one silent answer to a non-blank line: a :set that
            // changes nothing and queries nothing. Recompute it with
            // the parser's own engine; any other silence fails here.
            const [name, ...args] = line.trim().split(/\s+/);
            expect(name).toBe("set");
            const outcome = applySetArguments(args, settings);
            expect(outcome.error).toBeNull();
            expect(outcome.changed).toBe(false);
            expect(outcome.queries).toEqual([]);
            return;
          }
          expect(["error", "info"]).toContain(result.kind);
          expect(typeof result.message).toBe("string");
          if (result.kind === "error") expect(result.message).toMatch(/^E\d+:/);
          if (result.navigate !== undefined) expect(result.navigate.startsWith("/")).toBe(true);
          if (result.theme !== undefined) expect(["dark", "light"]).toContain(result.theme);
          if (result.vimAction !== undefined) expect(result.vimAction.length).toBeGreaterThan(0);
        },
      ),
    );
  });

  it("is deterministic: the same line parses to the same answer twice", async () => {
    await fc.assert(
      fc.property(commandLineArb, fc.constantFrom(...LANGS), settingsArb, (line, lang, settings) => {
        expect(exCommandResult(line, lang, "dark", "libros.md", settings)).toEqual(
          exCommandResult(line, lang, "dark", "libros.md", settings),
        );
      }),
    );
  });

  it("resolves section names through case and accents, the way the command line promises", async () => {
    const accents: Record<string, string> = { a: "á", e: "é", i: "í", o: "ó", u: "ú", n: "ñ" };
    const accented = (word: string): string => [...word].map((ch) => accents[ch] ?? ch).join("");
    await fc.assert(
      fc.property(
        fc.constantFrom(...SECTION_WORDS),
        fc.constantFrom(...LANGS),
        fc.boolean(),
        fc.boolean(),
        (name, lang, upper, withAccents) => {
          const canonical = exCommandResult(name, lang);
          expect(canonical?.navigate).toBeDefined();
          let variant = withAccents ? accented(name) : name;
          if (upper) variant = variant.toUpperCase();
          expect(exCommandResult(variant, lang)).toEqual(canonical);
        },
      ),
    );
  });
});

describe("exCommandCompletions properties", () => {
  // The parser rebuilds candidates with canonical single spaces, so
  // extension is judged after collapsing whitespace runs on both
  // sides; what matters is that Tab completes what was typed, not
  // the exact spacing of the rebuild.
  const collapseWhitespace = (line: string): string => line.replace(/\s+/g, " ");

  const prefixArb = fc.oneof(
    fc
      .tuple(commandLineArb, fc.nat())
      .map(([line, cut]) => (line.length === 0 ? line : line.slice(0, cut % (line.length + 1)))),
    fc.string({ maxLength: 8 }),
  );

  it("every candidate extends the typed line, none repeats, and narrowing to the shared prefix is idempotent", async () => {
    await fc.assert(
      fc.property(prefixArb, fc.constantFrom(...LANGS), (prefix, lang) => {
        const candidates = exCommandCompletions(prefix, lang);
        for (const candidate of candidates)
          expect(collapseWhitespace(candidate).startsWith(collapseWhitespace(prefix))).toBe(true);
        expect(new Set(candidates).size).toBe(candidates.length);
        if (candidates.length > 0) {
          expect(exCommandCompletions(commonPrefix(candidates), lang)).toEqual(candidates);
        }
      }),
    );
  });
});

describe("ex history properties", () => {
  it("recording follows the model: trimmed, no blanks, no consecutive repeats, capped at the newest 50", async () => {
    await fc.assert(
      fc.property(historyCommandsArb, (commands) => {
        let entries: string[] = [];
        const model: string[] = [];
        for (const command of commands) {
          const snapshot = [...entries];
          const next = nextExHistory(entries, command);
          expect(entries).toEqual(snapshot);
          entries = next;
          const trimmed = command.trim();
          if (trimmed && model[model.length - 1] !== trimmed) model.push(trimmed);
        }
        expect(entries).toEqual(model.slice(-50));
      }),
    );
  });

  it("recall only ever shows the draft or an entry it prefixes, clamps at the oldest, and returns to the draft", async () => {
    await fc.assert(
      fc.property(historyCommandsArb, fc.string({ maxLength: 6 }), fc.nat({ max: 60 }), (commands, draft, steps) => {
        let entries: string[] = [];
        for (const command of commands) entries = nextExHistory(entries, command);
        const recall = beginExHistoryRecall(entries, draft);
        expect(recall.matches).toEqual(entries.filter((entry) => entry.startsWith(draft)));
        expect(exHistoryRecallLine(recall)).toBe(draft);
        let walker = recall;
        for (let i = 0; i < steps; i += 1) {
          walker = stepExHistoryRecall(walker, -1);
          const line = exHistoryRecallLine(walker);
          expect(line === draft || recall.matches.includes(line)).toBe(true);
        }
        expect(walker.index).toBe(Math.max(0, recall.matches.length - steps));
        for (let i = 0; i < steps; i += 1) walker = stepExHistoryRecall(walker, 1);
        expect(walker.index).toBe(recall.matches.length);
        expect(exHistoryRecallLine(walker)).toBe(draft);
      }),
    );
  });
});

describe(":set properties", () => {
  it("the printed settings parse back to exactly the same settings, from any start", async () => {
    await fc.assert(
      fc.property(settingsArb, settingsArb, (target, start) => {
        const printed = formatSettings(target);
        const outcome = applySetArguments(printed.split(/\s+/), start);
        expect(outcome.error).toBeNull();
        expect(outcome.settings).toEqual(target);
        expect(formatSettings(outcome.settings)).toBe(printed);
      }),
    );
  });

  it("arbitrary arguments never throw, keep the settings valid, and an error keeps exactly the good prefix", async () => {
    await fc.assert(
      fc.property(fc.array(wordArb, { maxLength: 6 }), settingsArb, (args, start) => {
        const outcome = applySetArguments(args, start);
        expect(Number.isInteger(outcome.settings.colorcolumn)).toBe(true);
        expect(outcome.settings.colorcolumn).toBeGreaterThanOrEqual(0);
        expect(outcome.settings.colorcolumn).toBeLessThanOrEqual(999);
        expect(TEXTWIDTH_MEASURES).toContain(outcome.settings.textwidth);
        if (outcome.error !== null) {
          expect(outcome.error).toMatch(/^E(474|518|521):/);
          const prefixes = args.map((_, k) => applySetArguments(args.slice(0, k), start));
          const kept = prefixes.some(
            (prefix) =>
              prefix.error === null &&
              prefix.changed === outcome.changed &&
              JSON.stringify(prefix.settings) === JSON.stringify(outcome.settings),
          );
          expect(kept).toBe(true);
        }
      }),
    );
  });

  it("stored settings parse totally: any JSON value yields valid settings, and valid settings round-trip", async () => {
    await fc.assert(
      fc.property(fc.jsonValue(), (raw) => {
        const parsed = parseStoredSettings(raw);
        expect(Number.isInteger(parsed.colorcolumn)).toBe(true);
        expect(parsed.colorcolumn).toBeGreaterThanOrEqual(0);
        expect(parsed.colorcolumn).toBeLessThanOrEqual(999);
        expect(TEXTWIDTH_MEASURES).toContain(parsed.textwidth);
        expect(typeof parsed.wrap).toBe("boolean");
        expect(typeof parsed.hlsearch).toBe("boolean");
      }),
    );
    await fc.assert(
      fc.property(settingsArb, (settings) => {
        expect(parseStoredSettings(JSON.parse(JSON.stringify(settings)) as unknown)).toEqual(settings);
      }),
    );
  });
});

describe("ruler and visual-line properties", () => {
  it("the ruler only says Top, Bot, All or a percentage between 1 and 99", async () => {
    await fc.assert(
      fc.property(
        fc.nat({ max: 100000 }),
        fc.nat({ max: 10000 }),
        fc.nat({ max: 100000 }),
        (scrollTop, clientHeight, scrollHeight) => {
          const text = rulerText(scrollTop, clientHeight, scrollHeight);
          if (text === "All" || text === "Top" || text === "Bot") return;
          expect(text).toMatch(/^\d+%$/);
          const percent = Number(text.slice(0, -1));
          expect(percent).toBeGreaterThanOrEqual(1);
          expect(percent).toBeLessThanOrEqual(99);
        },
      ),
    );
  });

  it("counting visual lines does not depend on the order fragments arrive in", async () => {
    const rectArb: fc.Arbitrary<VisualLineRect> = fc.record({
      top: fc.integer({ min: 0, max: 200 }),
      height: fc.integer({ min: 0, max: 40 }),
      width: fc.integer({ min: 0, max: 100 }),
      region: fc.integer({ min: 0, max: 2 }),
    });
    await fc.assert(
      fc.property(fc.array(rectArb, { maxLength: 12 }), (rects) => {
        const count = countVisualLines(rects);
        expect(count).toBeGreaterThanOrEqual(0);
        expect(count).toBeLessThanOrEqual(rects.length);
        expect(countVisualLines([...rects].reverse())).toBe(count);
      }),
    );
  });
});
