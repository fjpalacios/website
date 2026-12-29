import {
  changedFiles,
  changesSummary,
  initialSeen,
  sectionSigns,
  seenAfterVisit,
  type GitChangeEntry,
  type GitChangeItem,
  type GitSeen,
} from "@scripts/gitChanges";
import { describe, expect, it } from "vitest";

const files: Record<string, GitChangeEntry> = {
  "posts/uno.mdx": { modified: "2026-12-20T10:00:00+01:00", previous: "2026-11-02T09:30:00+01:00", lang: "es" },
  "posts/dos.mdx": { modified: "2026-12-18T10:00:00+01:00", previous: null, lang: "es" },
  "posts/one.mdx": { modified: "2026-12-19T10:00:00+01:00", previous: null, lang: "en" },
  "books/tres.mdx": { modified: "2026-12-15T10:00:00+01:00", previous: "2026-10-01T08:00:00+02:00", lang: "es" },
};

describe("sectionSigns", () => {
  it("shows nothing on the first visit, when there is no baseline yet", () => {
    expect(sectionSigns(files, null, "es")).toEqual({});
  });

  it("marks a section changed when a file moved past the seen date", () => {
    const seen: GitSeen = {
      "posts/uno.mdx": "2026-11-02T09:30:00+01:00",
      "posts/dos.mdx": "2026-12-18T10:00:00+01:00",
      "books/tres.mdx": "2026-12-15T10:00:00+01:00",
    };
    expect(sectionSigns(files, seen, "es")).toEqual({ posts: "changed" });
  });

  it("marks a section new when a file is missing from the baseline, ahead of changed", () => {
    const seen: GitSeen = {
      "posts/uno.mdx": "2026-11-02T09:30:00+01:00",
      "books/tres.mdx": "2026-12-15T10:00:00+01:00",
    };
    expect(sectionSigns(files, seen, "es")).toEqual({ posts: "new" });
  });

  it("only counts the files of the language being read", () => {
    const seen: GitSeen = { "posts/one.mdx": "2026-12-19T10:00:00+01:00" };
    expect(sectionSigns(files, seen, "es")).toEqual({ posts: "new", books: "new" });
    expect(sectionSigns(files, seen, "en")).toEqual({});
  });
});

describe("initialSeen", () => {
  it("records every file at its manifest date", () => {
    expect(initialSeen(files)).toEqual({
      "posts/uno.mdx": "2026-12-20T10:00:00+01:00",
      "posts/dos.mdx": "2026-12-18T10:00:00+01:00",
      "posts/one.mdx": "2026-12-19T10:00:00+01:00",
      "books/tres.mdx": "2026-12-15T10:00:00+01:00",
    });
  });
});

describe("seenAfterVisit", () => {
  it("brings one section of one language up to date and leaves the rest untouched", () => {
    const seen: GitSeen = {
      "posts/uno.mdx": "2026-11-02T09:30:00+01:00",
      "posts/one.mdx": "2026-01-01T00:00:00+01:00",
    };
    expect(seenAfterVisit(seen, files, "posts", "es")).toEqual({
      "posts/uno.mdx": "2026-12-20T10:00:00+01:00",
      "posts/dos.mdx": "2026-12-18T10:00:00+01:00",
      "posts/one.mdx": "2026-01-01T00:00:00+01:00",
    });
  });
});

describe("changedFiles", () => {
  it("is empty on the first visit, when there is no baseline yet", () => {
    expect(changedFiles(files, null, "es")).toEqual([]);
  });

  it("is empty when every file sits at its seen date", () => {
    expect(changedFiles(files, initialSeen(files), "es")).toEqual([]);
  });

  it("lists a file past its seen date as changed and a missing one as new, newest first", () => {
    const seen: GitSeen = {
      "posts/uno.mdx": "2026-11-02T09:30:00+01:00",
      "books/tres.mdx": "2026-12-15T10:00:00+01:00",
    };
    expect(changedFiles(files, seen, "es")).toEqual([
      { path: "posts/uno.mdx", kind: "changed", modified: "2026-12-20T10:00:00+01:00" },
      { path: "posts/dos.mdx", kind: "new", modified: "2026-12-18T10:00:00+01:00" },
    ]);
  });

  it("only lists the files of the language being read", () => {
    const seen: GitSeen = { "posts/one.mdx": "2026-12-19T10:00:00+01:00" };
    expect(changedFiles(files, seen, "en")).toEqual([]);
    expect(changedFiles(files, seen, "es").map((item) => item.path)).toEqual([
      "posts/uno.mdx",
      "posts/dos.mdx",
      "books/tres.mdx",
    ]);
  });
});

describe("changesSummary", () => {
  const item = (kind: GitChangeItem["kind"]): GitChangeItem => ({
    path: "posts/uno.mdx",
    kind,
    modified: "2026-12-20T10:00:00+01:00",
  });

  it("is null when there is nothing to count", () => {
    expect(changesSummary([], "es")).toBeNull();
    expect(changesSummary([], "en")).toBeNull();
  });

  it("counts changed files in Spanish, singular and plural", () => {
    expect(changesSummary([item("changed")], "es")).toBe("~ 1 cambio");
    expect(changesSummary([item("changed"), item("changed"), item("changed")], "es")).toBe("~ 3 cambios");
  });

  it("counts new files and joins both kinds", () => {
    expect(changesSummary([item("new")], "es")).toBe("+ 1 nuevo");
    expect(changesSummary([item("changed"), item("new"), item("new")], "es")).toBe("~ 1 cambio · + 2 nuevos");
  });

  it("counts in English", () => {
    expect(changesSummary([item("changed"), item("changed")], "en")).toBe("~ 2 changes");
    expect(changesSummary([item("changed"), item("new")], "en")).toBe("~ 1 change · + 1 new");
  });
});

describe("changedFiles ordering and summaries, exactly", () => {
  it("sorts by the manifest date, not by the order the manifest lists files", () => {
    const unordered: Record<string, GitChangeEntry> = {
      "posts/viejo.mdx": { modified: "2026-12-10T10:00:00+01:00", previous: null, lang: "es" },
      "posts/nuevo.mdx": { modified: "2026-12-22T10:00:00+01:00", previous: null, lang: "es" },
      "posts/medio.mdx": { modified: "2026-12-15T10:00:00+01:00", previous: null, lang: "es" },
    };
    expect(changedFiles(unordered, {}, "es")).toEqual([
      { path: "posts/nuevo.mdx", kind: "new", modified: "2026-12-22T10:00:00+01:00" },
      { path: "posts/medio.mdx", kind: "new", modified: "2026-12-15T10:00:00+01:00" },
      { path: "posts/viejo.mdx", kind: "new", modified: "2026-12-10T10:00:00+01:00" },
    ]);
  });

  it("never mentions zero changes when only new files arrived", () => {
    const added = (path: string): GitChangeItem => ({
      path,
      kind: "new",
      modified: "2026-12-20T10:00:00+01:00",
    });
    expect(changesSummary([added("posts/a.mdx"), added("posts/b.mdx")], "es")).toBe("+ 2 nuevos");
    expect(changesSummary([added("posts/a.mdx")], "en")).toBe("+ 1 new");
  });
});
