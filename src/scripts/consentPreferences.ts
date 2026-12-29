export interface ConsentSnapshot {
  analytics: boolean;
  videos: boolean;
}

interface ConsentRecord extends ConsentSnapshot {
  version: 1;
  expiresAt: number;
}

export const CONSENT_STORAGE_KEY = "fjp-consent";
const VERSION = 1;
const MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
const DENIED: ConsentSnapshot = Object.freeze({ analytics: false, videos: false });
const listeners = new Set<(snapshot: ConsentSnapshot) => void>();
let currentSnapshot: ConsentSnapshot = DENIED;
let volatileDenial = false;

const isRecord = (value: unknown): value is ConsentRecord => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Partial<ConsentRecord>;
  return (
    record.version === VERSION &&
    typeof record.analytics === "boolean" &&
    typeof record.videos === "boolean" &&
    typeof record.expiresAt === "number" &&
    Number.isFinite(record.expiresAt)
  );
};

export const readConsent = (storage?: Storage, now = Date.now()): ConsentSnapshot => {
  if (volatileDenial) return DENIED;
  try {
    const value = (storage ?? localStorage).getItem(CONSENT_STORAGE_KEY);
    if (!value) {
      currentSnapshot = DENIED;
      return DENIED;
    }
    const record: unknown = JSON.parse(value);
    if (!isRecord(record) || record.expiresAt <= now || record.expiresAt > now + MAX_AGE_MS) {
      currentSnapshot = DENIED;
      return DENIED;
    }
    currentSnapshot = { analytics: record.analytics, videos: record.videos };
    return currentSnapshot;
  } catch {
    currentSnapshot = DENIED;
    return DENIED;
  }
};

const publish = (snapshot: ConsentSnapshot): void => {
  for (const listener of listeners) listener(snapshot);
};

export const saveConsent = (snapshot: ConsentSnapshot, storage?: Storage, now = Date.now()): boolean => {
  try {
    (storage ?? localStorage).setItem(
      CONSENT_STORAGE_KEY,
      JSON.stringify({ version: VERSION, ...snapshot, expiresAt: now + MAX_AGE_MS } satisfies ConsentRecord),
    );
    volatileDenial = false;
    currentSnapshot = snapshot;
    publish(snapshot);
    return true;
  } catch {
    currentSnapshot = DENIED;
    volatileDenial = true;
    try {
      (storage ?? localStorage).removeItem(CONSENT_STORAGE_KEY);
    } catch {
      // In-memory denial remains effective for this document.
    }
    publish(DENIED);
    return false;
  }
};

export const clearConsent = (storage?: Storage): boolean => {
  currentSnapshot = DENIED;
  publish(DENIED);
  try {
    (storage ?? localStorage).removeItem(CONSENT_STORAGE_KEY);
    volatileDenial = false;
    return true;
  } catch {
    volatileDenial = true;
    return false;
  }
};

export const hasStoredConsent = (storage?: Storage): boolean => {
  if (volatileDenial) return false;
  try {
    const value = (storage ?? localStorage).getItem(CONSENT_STORAGE_KEY);
    if (!value) return false;
    const record: unknown = JSON.parse(value);
    const now = Date.now();
    return isRecord(record) && record.expiresAt > now && record.expiresAt <= now + MAX_AGE_MS;
  } catch {
    return false;
  }
};

export const getConsentSnapshot = (): ConsentSnapshot => readConsent();

export const reconcileConsent = (): ConsentSnapshot => {
  const snapshot = readConsent();
  publish(snapshot);
  return snapshot;
};

export const subscribeConsent = (listener: (snapshot: ConsentSnapshot) => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
