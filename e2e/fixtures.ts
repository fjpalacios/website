import { test as base, type BrowserContext } from "@playwright/test";

// The preview server serves everything the specs need. Every other host is
// third-party (analytics, preconnects) that CI cannot reach or that keeps its
// connections open, which is why `waitForLoadState("networkidle")` never settles.
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Answers every non-local request with an empty 200 instead of aborting it: the
 * network settles and Chromium does not log a failed-resource console error.
 */
export async function blockThirdParty(context: BrowserContext): Promise<void> {
  await context.route("**/*", (route) => {
    const { hostname, protocol } = new URL(route.request().url());
    if (protocol !== "http:" && protocol !== "https:") return route.continue();
    if (LOCAL_HOSTNAMES.has(hostname)) return route.continue();
    return route.fulfill({ status: 200, body: "", contentType: "text/plain" });
  });
}

export const test = base.extend<{ blockThirdPartyRequests: void }>({
  blockThirdPartyRequests: [
    async ({ context }, use): Promise<void> => {
      await blockThirdParty(context);
      await use();
    },
    { auto: true },
  ],
});

export const expect = test.expect;

export type { Locator, Page, Response, Route } from "@playwright/test";
