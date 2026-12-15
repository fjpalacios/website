import { getYouTubeThumbnailUrl } from "@scripts/youtubeConsent";
import { describe, expect, it } from "vitest";

describe("YouTube consent URLs", () => {
  it("creates a thumbnail URL only for a valid YouTube video identifier", () => {
    expect(getYouTubeThumbnailUrl("pZ82pECqiUg")).toBe("https://i.ytimg.com/vi/pZ82pECqiUg/hqdefault.jpg");
    expect(getYouTubeThumbnailUrl("bad/id")).toBeNull();
    expect(getYouTubeThumbnailUrl('x"><script>')).toBeNull();
  });
});
