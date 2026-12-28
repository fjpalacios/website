import { initialSeen, sectionSigns, seenAfterVisit, type GitChangeEntry, type GitSeen } from "@scripts/gitChanges";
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
