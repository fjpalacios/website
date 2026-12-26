import fs from "fs";
import path from "path";

import { describe, it, expect } from "vitest";

describe("YouTubeEmbed consent boundary", () => {
  const componentPath = path.resolve(__dirname, "../../components/organisms/youtube-embed/YoutubeEmbed.astro");
  const cssPath = path.resolve(__dirname, "../../components/organisms/youtube-embed/youtube-embed.css");
  const content = fs.readFileSync(componentPath, "utf-8");
  const consentScript = fs.readFileSync(path.resolve(__dirname, "../../scripts/youtubeConsent.ts"), "utf-8");
  const template = content.split("---")[2] ?? "";

  it("renders no automatic remote image or player request in its initial template", () => {
    expect(template).not.toMatch(/\b(?:src|srcset)\s*=/i);
    expect(template).not.toContain("i.ytimg.com");
    expect(template).not.toContain("youtube.com/embed");
    expect(template).not.toContain("<iframe");
  });

  it("provides a localized explicit YouTube link and an accessible play control", () => {
    expect(template).toContain("youtube.com/watch?v=");
    expect(content).toContain('t(locale, "consent.watchOnYouTube")');
    expect(template).toContain("aria-label");
    expect(template).toContain('loading="lazy"');
    expect(template).toContain("width=");
    expect(template).toContain("height=");
  });

  it("keeps the existing component props and accessible title contract", () => {
    expect(content).toContain("id: string");
    expect(content).toContain("title?: string");
    expect(content).toContain('title = "YouTube video"');
    expect(consentScript).toContain('iframe.title = wrapper.dataset.videoTitle ?? "YouTube video"');
    expect(consentScript).toContain("iframe.allowFullscreen = true");
  });

  it("uses the shared effective Video permission and responds to consent changes", () => {
    expect(consentScript).toContain("getEffectiveConsent");
    expect(consentScript).toContain("onConsentChange");
    expect(consentScript).toContain("astro:page-load");
  });

  it("retains the existing allowlisted player URL and safe DOM construction", () => {
    expect(consentScript).toContain("`https://www.youtube.com/embed/${id}?autoplay=1`");
    expect(consentScript).toContain('createElement("iframe")');
    expect(consentScript).toContain("referrerpolicy");
    expect(consentScript).not.toContain("frameBorder");
  });

  it("keeps the embed styles for its local placeholder, controls and player", () => {
    const css = fs.readFileSync(cssPath, "utf-8");
    expect(css).toContain(".youtube-embed__placeholder");
    expect(css).toContain(".youtube-embed__play");
    expect(css).toContain(".youtube-embed__iframe");
    expect(css).toContain("aspect-ratio: 16 / 9");
    expect(css).toContain("@layer organisms");
  });
});
