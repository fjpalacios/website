import { rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Cloudflare Pages answers a missing route with the closest 404.html
// walking up the directory tree, so /en/... needs dist/en/404.html.
// Astro's directory format builds src/pages/en/404.astro to
// en/404/index.html, which that walk never finds. Moving the built
// file (not copying it) also keeps /en/404/ from answering 200 as if
// it were a real page.
export function localized404() {
  return {
    name: "localized-404",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const output = fileURLToPath(dir);
        for (const lang of ["es", "en"]) {
          await rename(join(output, lang, "404", "index.html"), join(output, lang, "404.html"));
          await rm(join(output, lang, "404"), { recursive: true });
        }
      },
    },
  };
}
