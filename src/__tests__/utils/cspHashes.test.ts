import { describe, expect, it } from "vitest";

import {
  INLINE_SCRIPT_HASHES_PLACEHOLDER,
  applyInlineScriptHashes,
  collectInlineScriptHashes,
  extractInlineScriptHashes,
} from "@/utils/cspHashes";

// SHA-256 of the exact string "abc", base64-encoded (the FIPS 180-4 example digest).
const ABC_HASH = "sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=";
// SHA-256 of the empty string, base64-encoded.
const EMPTY_HASH = "sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=";

describe("extractInlineScriptHashes", () => {
  it("hashes a plain inline script by its exact body", () => {
    expect(extractInlineScriptHashes("<script>abc</script>")).toEqual([ABC_HASH]);
  });

  it("hashes module scripts", () => {
    expect(extractInlineScriptHashes('<script type="module">abc</script>')).toEqual([ABC_HASH]);
  });

  it("hashes an empty inline script", () => {
    expect(extractInlineScriptHashes("<script></script>")).toEqual([EMPTY_HASH]);
  });

  it("ends a script at an end tag with whitespace or stray attributes, like the HTML parser", () => {
    expect(extractInlineScriptHashes('<script>abc</script >\n<script></script data-x="1">')).toEqual([
      EMPTY_HASH,
      ABC_HASH,
    ]);
  });

  it("skips scripts loaded from a source", () => {
    expect(extractInlineScriptHashes('<script src="/_astro/app.js"></script>')).toEqual([]);
    expect(extractInlineScriptHashes("<script src='/pagefind/pagefind.js'>abc</script>")).toEqual([]);
  });

  it("skips data blocks that never execute", () => {
    expect(extractInlineScriptHashes('<script type="application/ld+json">abc</script>')).toEqual([]);
    expect(extractInlineScriptHashes('<script type="importmap">abc</script>')).toEqual([]);
  });

  it("dedupes repeated scripts and sorts the result", () => {
    const html = "<script>abc</script><script></script><script>abc</script>";
    expect(extractInlineScriptHashes(html)).toEqual([EMPTY_HASH, ABC_HASH].sort());
  });
});

describe("collectInlineScriptHashes", () => {
  it("merges the hashes of many documents into one sorted set", () => {
    const documents = ["<script>abc</script>", "<p>no scripts</p>", "<script></script><script>abc</script>"];
    expect(collectInlineScriptHashes(documents)).toEqual([EMPTY_HASH, ABC_HASH].sort());
  });
});

describe("applyInlineScriptHashes", () => {
  it("replaces the placeholder with the quoted hash list", () => {
    const headers = `/*\n  Content-Security-Policy: script-src 'self' ${INLINE_SCRIPT_HASHES_PLACEHOLDER} https://cloud.umami.is\n`;
    expect(applyInlineScriptHashes(headers, [ABC_HASH])).toBe(
      `/*\n  Content-Security-Policy: script-src 'self' '${ABC_HASH}' https://cloud.umami.is\n`,
    );
  });

  it("fails instead of shipping a policy with no hashes", () => {
    expect(() => applyInlineScriptHashes(`script-src ${INLINE_SCRIPT_HASHES_PLACEHOLDER}`, [])).toThrow(
      /no inline script hashes/i,
    );
  });

  it("fails when the placeholder is missing, so a renamed token cannot slip through", () => {
    expect(() => applyInlineScriptHashes("script-src 'self'", [ABC_HASH])).toThrow(/placeholder/);
  });
});
