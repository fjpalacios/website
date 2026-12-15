import {
  clearConsent,
  hasStoredConsent,
  readConsent,
  saveConsent,
  subscribeConsent,
  type ConsentSnapshot,
} from "@scripts/consentPreferences";
import { afterEach, describe, expect, it, vi } from "vitest";

const KEY = "fjp-consent";
const granted: ConsentSnapshot = { analytics: true, videos: false };

const storage = (): Storage => localStorage;

describe("consent preferences public API", () => {
  afterEach(() => {
    clearConsent(storage());
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("defaults to denied without writing until a choice is saved", () => {
    expect(readConsent(storage())).toEqual({ analytics: false, videos: false });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("persists independent optional decisions in a bounded versioned record", () => {
    expect(saveConsent(granted, storage(), 1_000)).toBe(true);
    const record = JSON.parse(localStorage.getItem(KEY) ?? "null") as Record<string, unknown>;
    expect(record).toMatchObject({
      version: 1,
      analytics: true,
      videos: false,
      expiresAt: 1_000 + 180 * 24 * 60 * 60 * 1000,
    });
    expect(readConsent(storage(), 1_001)).toEqual(granted);
  });

  it("remembers rejection as an explicit all-denied choice", () => {
    expect(saveConsent({ analytics: false, videos: false }, storage())).toBe(true);
    expect(hasStoredConsent(storage())).toBe(true);
    expect(readConsent(storage())).toEqual({ analytics: false, videos: false });
  });

  it.each([
    ["malformed", "{"],
    ["wrong version", JSON.stringify({ version: 2, analytics: true, videos: true, expiresAt: 9999 })],
    ["expired", JSON.stringify({ version: 1, analytics: true, videos: true, expiresAt: 1000 })],
    ["invalid permissions", JSON.stringify({ version: 1, analytics: "yes", videos: true, expiresAt: 9999 })],
  ])("fails closed for %s data", (_case, value) => {
    localStorage.setItem(KEY, value);
    expect(readConsent(storage(), 1_000)).toEqual({ analytics: false, videos: false });
  });

  it("fails closed when storage cannot be read or written and clears a failed withdrawal", () => {
    const denied = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    } as unknown as Storage;
    expect(readConsent(denied)).toEqual({ analytics: false, videos: false });
    expect(saveConsent(granted, denied)).toBe(false);
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: 1, analytics: true, videos: true, expiresAt: Date.now() + 100_000 }),
    );
    expect(clearConsent(denied)).toBe(false);
    expect(readConsent(storage())).toEqual({ analytics: false, videos: false });
  });

  it("keeps a failed replacement denied in this document instead of exposing an old accepted choice", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: 1, analytics: true, videos: true, expiresAt: Date.now() + 10_000 }),
    );
    const unavailableWrite = {
      getItem: localStorage.getItem.bind(localStorage),
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    } as unknown as Storage;
    expect(saveConsent({ analytics: false, videos: false }, unavailableWrite)).toBe(false);
    expect(readConsent(storage())).toEqual({ analytics: false, videos: false });
    expect(hasStoredConsent(storage())).toBe(false);
  });

  it("notifies subscribers on explicit changes", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeConsent(listener);
    saveConsent(granted, storage());
    expect(listener).toHaveBeenCalledWith(granted);
    unsubscribe();
  });
});
