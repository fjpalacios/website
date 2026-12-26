import { getEffectiveConsent, onConsentChange } from "@scripts/consent";

const SCRIPT_ID = "fjp-umami";
const SCRIPT_URL = "https://cloud.umami.is/script.js";
const WEBSITE_ID = "426f751f-3947-4965-a78d-a4573516bd8c";
const DOMAIN = "fjp.es";
let initialized = false;

export const initializeAnalyticsConsent = (): void => {
  if (initialized) return;
  initialized = true;
  let loaded = false;
  let pendingPageView = false;
  let lastAnalytics = getEffectiveConsent().analytics;
  let lastLocation = `${location.pathname}${location.search}${location.hash}`;
  const allowed = (): boolean => getEffectiveConsent().analytics;
  const track = (): void => {
    if (!allowed()) return;
    if (typeof window.umami?.track !== "function") {
      pendingPageView = true;
      return;
    }
    pendingPageView = false;
    window.umami.track();
  };
  const ensureScript = (): void => {
    if (!allowed() || loaded || document.getElementById(SCRIPT_ID)) return;
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.defer = true;
    script.src = SCRIPT_URL;
    script.dataset.websiteId = WEBSITE_ID;
    script.dataset.autoTrack = "false";
    script.dataset.domains = DOMAIN;
    script.addEventListener("load", () => {
      loaded = true;
      if (!allowed() || !pendingPageView) return;
      track();
    });
    document.head.appendChild(script);
  };
  onConsentChange((snapshot) => {
    const newlyAllowed = snapshot.analytics && !lastAnalytics;
    lastAnalytics = snapshot.analytics;
    if (!snapshot.analytics) {
      pendingPageView = false;
      return;
    }
    ensureScript();
    if (newlyAllowed) track();
  });
  ensureScript();
  document.addEventListener("astro:page-load", () => {
    const nextLocation = `${location.pathname}${location.search}${location.hash}`;
    if (nextLocation === lastLocation) return;
    lastLocation = nextLocation;
    ensureScript();
    track();
  });
  if (allowed()) track();
};

declare global {
  interface Window {
    umami?: { track: () => void };
  }
}
