import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { localized404 } from "../../config/localized-404.mjs";

type BuildDoneHook = (options: { dir: URL }) => Promise<void>;

describe("localized404", () => {
  let outputDir: string;

  beforeEach(() => {
    outputDir = fs.mkdtempSync(path.join(os.tmpdir(), "localized-404-"));
    for (const lang of ["es", "en"]) {
      const pageDir = path.join(outputDir, lang, "404");
      fs.mkdirSync(pageDir, { recursive: true });
      fs.writeFileSync(path.join(pageDir, "index.html"), `<html lang="${lang}">404</html>`);
    }
    fs.writeFileSync(path.join(outputDir, "404.html"), '<html lang="es">404</html>');
  });

  afterEach(() => {
    fs.rmSync(outputDir, { recursive: true, force: true });
  });

  it("moves each language 404 to the 404.html Cloudflare Pages looks for", async () => {
    const integration = localized404() as { hooks: Record<string, BuildDoneHook> };
    await integration.hooks["astro:build:done"]({ dir: pathToFileURL(`${outputDir}/`) });

    expect(fs.readFileSync(path.join(outputDir, "en", "404.html"), "utf8")).toContain('lang="en"');
    expect(fs.readFileSync(path.join(outputDir, "es", "404.html"), "utf8")).toContain('lang="es"');
    // Moved, not copied: /en/404/ must not answer 200 as a real page.
    expect(fs.existsSync(path.join(outputDir, "en", "404", "index.html"))).toBe(false);
    expect(fs.existsSync(path.join(outputDir, "es", "404", "index.html"))).toBe(false);
    expect(fs.existsSync(path.join(outputDir, "404.html"))).toBe(true);
  });
});
