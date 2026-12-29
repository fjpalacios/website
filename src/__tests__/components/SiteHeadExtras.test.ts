// Tests for SiteHeadExtras component
// Verifies analytics providers are not contacted before consent:
// no unconditional preconnect/dns-prefetch hints and no Umami
// script tag published ahead of the consent flow. This guarantee
// used to be asserted against the legacy Layout.astro as well;
// that layout was deleted with the 404 editor migration, and
// SiteHeadExtras is now the only head-extras owner.

import fs from "fs";
import path from "path";

import { describe, expect, it } from "vitest";

const SITE_HEAD_EXTRAS_PATH = path.resolve(__dirname, "../../components/shell/SiteHeadExtras.astro");

describe("SiteHeadExtras component", () => {
  it("should not publish unconditional provider connection hints", () => {
    const content = fs.readFileSync(SITE_HEAD_EXTRAS_PATH, "utf-8");
    const analyticsHints =
      /<link\s+rel="(?:preconnect|dns-prefetch)"\s+href="https:\/\/(?:cloud\.umami\.is|cloudflareinsights\.com)"/;

    expect(content).not.toMatch(analyticsHints);
  });

  it("should not publish an unconditional Umami script", () => {
    const content = fs.readFileSync(SITE_HEAD_EXTRAS_PATH, "utf-8");

    expect(content).not.toMatch(/<script[^>]+src="https:\/\/cloud\.umami\.is\/script\.js"/);
  });
});
