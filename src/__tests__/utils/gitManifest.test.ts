import { describe, expect, it } from "vitest";

import { entryFromManifestJson } from "@/utils/gitManifest";

const manifest = {
  files: {
    "posts/uno.mdx": { modified: "2026-12-20T10:00:00+01:00", previous: "2026-11-02T09:30:00+01:00", lang: "es" },
    "posts/dos.mdx": { modified: "2026-12-18T10:00:00+01:00", previous: null, lang: "en" },
  },
};

describe("entryFromManifestJson", () => {
  it("returns the entry for a known content path", () => {
    expect(entryFromManifestJson(manifest, "posts/uno.mdx")).toEqual({
      modified: "2026-12-20T10:00:00+01:00",
      previous: "2026-11-02T09:30:00+01:00",
      lang: "es",
    });
    expect(entryFromManifestJson(manifest, "posts/dos.mdx")?.previous).toBeNull();
  });

  it("returns null for unknown paths and malformed manifests", () => {
    expect(entryFromManifestJson(manifest, "posts/tres.mdx")).toBeNull();
    expect(entryFromManifestJson(null, "posts/uno.mdx")).toBeNull();
    expect(entryFromManifestJson({ files: "nope" }, "posts/uno.mdx")).toBeNull();
  });

  it("treats a degraded manifest as no git data at all", () => {
    expect(entryFromManifestJson({ degraded: true, files: manifest.files }, "posts/uno.mdx")).toBeNull();
  });
});
