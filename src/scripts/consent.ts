import {
  CONSENT_STORAGE_KEY,
  getConsentSnapshot,
  hasStoredConsent,
  readConsent,
  reconcileConsent,
  saveConsent,
  subscribeConsent,
  type ConsentSnapshot,
} from "@scripts/consentPreferences";

export const CONSENT_OPEN_EVENT = "fjp:consent-open";
let initialized = false;
let returnFocus: HTMLElement | null = null;

const syncUI = (syncChoices = true): void => {
  const banner = document.querySelector<HTMLElement>("[data-consent-banner]");
  if (!banner) return;
  const policy = banner.dataset.consentPolicy === "true";
  const saved = hasStoredConsent();
  const panel = banner.querySelector<HTMLElement>("[data-consent-panel]");
  const expanded = Boolean(panel && !panel.hidden);
  banner.hidden = !policy && saved;
  banner.dataset.consentSaved = String(policy && saved);
  banner.dataset.consentCollapsed = String(policy && saved && !expanded);
  const inner = banner.querySelector<HTMLElement>("[data-consent-inner]");
  if (inner) inner.hidden = policy && saved && !expanded;
  const copy = banner.querySelector<HTMLElement>(".consent-banner__copy");
  if (copy) copy.hidden = policy && saved;
  const firstLayer = banner.querySelector<HTMLElement>("[data-consent-first-layer]");
  if (firstLayer) firstLayer.hidden = policy && saved;
  banner.querySelector<HTMLButtonElement>("[data-consent-toggle]")?.setAttribute("aria-expanded", String(expanded));
  banner.querySelector<HTMLButtonElement>("[data-consent-settings]")?.setAttribute("aria-expanded", String(expanded));
  if (syncChoices) {
    const snapshot = getConsentSnapshot();
    const analytics = banner.querySelector<HTMLInputElement>("[data-consent-analytics]");
    const videos = banner.querySelector<HTMLInputElement>("[data-consent-videos]");
    if (analytics) analytics.checked = snapshot.analytics;
    if (videos) videos.checked = snapshot.videos;
  }
};

const openSettings = (opener: HTMLElement | null, hideFirstLayer = false): void => {
  const banner = document.querySelector<HTMLElement>("[data-consent-banner]");
  const panel = banner?.querySelector<HTMLElement>("[data-consent-panel]");
  if (!banner || !panel) return;
  if (opener) returnFocus = opener;
  banner.hidden = false;
  panel.hidden = false;
  syncUI(false);
  if (hideFirstLayer) {
    const firstLayer = banner.querySelector<HTMLElement>("[data-consent-first-layer]");
    if (firstLayer) firstLayer.hidden = true;
  }
  banner.querySelector<HTMLInputElement>("[data-consent-analytics]")?.focus();
};

const save = (snapshot: ConsentSnapshot): boolean => {
  const saved = saveConsent(snapshot);
  const banner = document.querySelector<HTMLElement>("[data-consent-banner]");
  const error = banner?.querySelector<HTMLElement>("[data-consent-error]");
  if (error) error.hidden = saved;
  if (saved) {
    const panel = banner?.querySelector<HTMLElement>("[data-consent-panel]");
    if (panel) panel.hidden = true;
  }
  syncUI();
  return saved;
};

const restoreFocus = (): void => {
  const opener =
    returnFocus?.isConnected && !returnFocus.closest("[hidden]")
      ? returnFocus
      : document.querySelector<HTMLElement>("[data-consent-toggle], [data-consent-open]");
  returnFocus = null;
  opener?.focus();
};

export const initializeConsent = (): void => {
  if (!initialized) {
    initialized = true;
    readConsent();
    subscribeConsent(() => syncUI());
    document.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const disclosure = target.closest<HTMLButtonElement>("[data-consent-toggle]");
      if (disclosure) {
        event.preventDefault();
        const banner = disclosure.closest<HTMLElement>("[data-consent-banner]");
        const panel = banner?.querySelector<HTMLElement>("[data-consent-panel]");
        if (panel && !panel.hidden) {
          panel.hidden = true;
          syncUI(false);
          returnFocus = disclosure;
          restoreFocus();
        } else {
          openSettings(disclosure, true);
        }
        return;
      }
      const opener = target.closest<HTMLElement>("[data-consent-open]");
      if (opener) {
        event.preventDefault();
        openSettings(opener);
        return;
      }
      if (target.closest("[data-consent-accept]")) {
        if (save({ analytics: true, videos: true })) restoreFocus();
        return;
      }
      if (target.closest("[data-consent-reject]")) {
        if (save({ analytics: false, videos: false })) restoreFocus();
        return;
      }
      if (target.closest("[data-consent-save]")) {
        const banner = document.querySelector<HTMLElement>("[data-consent-banner]");
        const saved = save({
          analytics: banner?.querySelector<HTMLInputElement>("[data-consent-analytics]")?.checked ?? false,
          videos: banner?.querySelector<HTMLInputElement>("[data-consent-videos]")?.checked ?? false,
        });
        if (saved) restoreFocus();
        return;
      }
      if (target.closest("[data-consent-settings]")) {
        returnFocus ??=
          target.closest<HTMLButtonElement>("[data-consent-settings]") ??
          document.querySelector<HTMLElement>("[data-consent-open]");
        const banner = document.querySelector<HTMLElement>("[data-consent-banner]");
        const panel = banner?.querySelector<HTMLElement>("[data-consent-panel]");
        const open = panel?.hidden ?? true;
        if (panel) panel.hidden = !open;
        syncUI(false);
        if (open) banner?.querySelector<HTMLInputElement>("[data-consent-analytics]")?.focus();
        else restoreFocus();
      }
    });
    window.addEventListener("storage", (event) => {
      if (event.key === null || event.key === CONSENT_STORAGE_KEY) {
        reconcileConsent();
        syncUI();
      }
    });
    document.addEventListener("astro:before-swap", () => {
      returnFocus = null;
      const banner = document.querySelector<HTMLElement>("[data-consent-banner]");
      const panel = banner?.querySelector<HTMLElement>("[data-consent-panel]");
      if (panel) panel.hidden = true;
      banner?.querySelector<HTMLButtonElement>("[data-consent-settings]")?.setAttribute("aria-expanded", "false");
      banner?.querySelector<HTMLButtonElement>("[data-consent-toggle]")?.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("astro:page-load", () => syncUI());
    document.addEventListener(CONSENT_OPEN_EVENT, () => openSettings(null));
  }
  syncUI();
};

export const getEffectiveConsent = (): ConsentSnapshot => getConsentSnapshot();
export const onConsentChange = (listener: (snapshot: ConsentSnapshot) => void): (() => void) =>
  subscribeConsent(listener);
