import { hideEditorMessage, showEditorMessage } from "@scripts/editorVim";

/**
 * The dynamic bufferline state: which section buffers are open, in
 * display order, how recently each was visited and the last detail
 * opened inside each. Only ids and paths are stored, so the same
 * state renders with each language's filenames and hrefs from the
 * catalogue the page already carries.
 */
export interface BufferlineState {
  /** Open section ids, in the order their tabs render. */
  ids: string[];
  /** The same ids, least recently visited first. */
  recent: string[];
  /** The last detail path opened inside each section, by section id. */
  details: Record<string, string>;
}

/** Section buffers beyond the pinned home pair; the line scrolls past this. */
export const MAX_BUFFER_TABS = 8;

function detailsFor(ids: string[], details: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(details).filter(([id]) => ids.includes(id)));
}

export function openBufferTab(state: BufferlineState, id: string, max: number = MAX_BUFFER_TABS): BufferlineState {
  const recent = [...state.recent.filter((entry) => entry !== id), id];
  if (state.ids.includes(id)) return { ids: [...state.ids], recent, details: { ...state.details } };
  const ids = [...state.ids, id];
  while (ids.length > max) {
    const evicted = recent.find((entry) => entry !== id && ids.includes(entry));
    if (!evicted) break;
    ids.splice(ids.indexOf(evicted), 1);
    recent.splice(recent.indexOf(evicted), 1);
  }
  // An evicted buffer is gone, detail and all.
  return { ids, recent, details: detailsFor(ids, state.details) };
}

export interface CloseBufferResult {
  state: BufferlineState;
  /** The tab a reader lands on when the closed one was active. */
  neighbour: string | null;
}

export function closeBufferTab(state: BufferlineState, id: string): CloseBufferResult {
  const index = state.ids.indexOf(id);
  if (index === -1) return { state, neighbour: null };
  const ids = state.ids.filter((entry) => entry !== id);
  return {
    state: { ids, recent: state.recent.filter((entry) => entry !== id), details: detailsFor(ids, state.details) },
    neighbour: ids[index] ?? ids[index - 1] ?? null,
  };
}

const DETAIL_PATH = /^\/(es|en)(\/[a-z0-9-]+)+$/;

/**
 * Reads stored state, dropping ids the site no longer knows. Null
 * means nothing usable was stored, which is the caller's cue to
 * seed the usual buffers; a stored empty line is a choice and
 * round-trips as empty. Remembered details survive only for open
 * sections and only as plain site paths; anything else degrades to
 * no detail instead of reseeding the line.
 */
export function parseBufferlineState(raw: string | null, knownIds: readonly string[]): BufferlineState | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const { ids, recent, details } = parsed as { ids?: unknown; recent?: unknown; details?: unknown };
  if (!Array.isArray(ids) || !Array.isArray(recent)) return null;
  const known = new Set(knownIds);
  const clean = (values: unknown[]): string[] => [
    ...new Set(values.filter((value): value is string => typeof value === "string" && known.has(value))),
  ];
  const cleanIds = clean(ids);
  const cleanRecent = clean(recent).filter((id) => cleanIds.includes(id));
  for (const id of cleanIds) if (!cleanRecent.includes(id)) cleanRecent.push(id);
  const cleanDetails: Record<string, string> = {};
  if (typeof details === "object" && details !== null && !Array.isArray(details)) {
    for (const [id, path] of Object.entries(details)) {
      if (cleanIds.includes(id) && typeof path === "string" && DETAIL_PATH.test(path)) cleanDetails[id] = path;
    }
  }
  return { ids: cleanIds, recent: cleanRecent, details: cleanDetails };
}

const withoutTrailingSlash = (path: string): string => path.replace(/\/$/, "") || "/";

/**
 * What a page leaves in its section buffer: the detail path inside
 * the section, null on the index itself (the index is the buffer
 * content then, so an older detail is forgotten), and undefined for
 * a page that is not this section's to remember.
 */
export function detailPathFor(indexHref: string, pathname: string): string | null | undefined {
  const index = withoutTrailingSlash(indexHref);
  const path = withoutTrailingSlash(pathname);
  if (path === index) return null;
  return path.startsWith(`${index}/`) ? path : undefined;
}

export function rememberBufferDetail(state: BufferlineState, id: string, detail: string | null): BufferlineState {
  if (!state.ids.includes(id)) return state;
  const details = { ...state.details };
  if (detail) details[id] = detail;
  else delete details[id];
  return { ids: [...state.ids], recent: [...state.recent], details };
}

/**
 * Where a tab leads: its remembered detail when that detail lives
 * under this language's section index, the index otherwise. A
 * detail from the other language never crosses over; its slug may
 * not even exist there.
 */
export function rememberedDetailHref(indexHref: string, detail: string | undefined): string {
  if (!detail) return indexHref;
  return detailPathFor(indexHref, detail) === detail ? detail : indexHref;
}

const STORAGE_KEY = "editor-bufferline";

const VISITS_KEY = "editor-buffer-visits";
const MAX_BUFFER_VISITS = 50;

function readVisits(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(VISITS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Remembers that a buffer was read, in visit order, for the one
 * flag :ls adds beside the current buffer: the alternate, the
 * buffer read just before it. Session state like the jumplist,
 * because a reload has no previous buffer worth naming.
 */
export function recordBufferVisit(key: string): void {
  const visits = readVisits();
  if (visits[visits.length - 1] === key) return;
  visits.push(key);
  try {
    window.sessionStorage.setItem(VISITS_KEY, JSON.stringify(visits.slice(-MAX_BUFFER_VISITS)));
  } catch {
    /* a blocked store simply loses the alternate flag */
  }
}

export interface OpenBufferEntry {
  key: string;
  file: string;
  href: string;
  label: string;
  current: boolean;
  alternate: boolean;
}

/**
 * The open buffers as the tab bar shows them, in bar order: the
 * pinned home pair first, then the open sections. The current flag
 * is the tab bar's own aria-current; the alternate is the last
 * visited buffer that is not the current one. Section labels come
 * from the explorer, whose rows name the sections in prose; the
 * pinned pair names itself from its file, like the statusline does.
 */
export function listOpenBuffers(): OpenBufferEntry[] {
  const tabsBar = document.querySelector<HTMLElement>(".editor-toolbar__tabs");
  if (!tabsBar) return [];
  const labels = new Map<string, string>();
  for (const link of document.querySelectorAll<HTMLElement>("[data-buffer-section][data-buffer-label]")) {
    const id = link.dataset.bufferSection;
    const label = link.dataset.bufferLabel;
    if (id && label && !labels.has(id)) labels.set(id, label);
  }
  const entries: OpenBufferEntry[] = [];
  for (const link of tabsBar.querySelectorAll<HTMLAnchorElement>("a.editor-toolbar__tab")) {
    const wrapper = link.closest<HTMLElement>("[data-buffer-tab]");
    const key =
      wrapper?.dataset.bufferTab ??
      (link.classList.contains("editor-toolbar__tab--home")
        ? "home"
        : link.classList.contains("editor-toolbar__tab--experience")
          ? "experience"
          : null);
    if (!key) continue;
    const file = link.textContent?.trim() ?? key;
    entries.push({
      key,
      file,
      href: link.getAttribute("href") ?? "/",
      label: labels.get(key) ?? file.replace(/\.md$/, ""),
      current: link.hasAttribute("aria-current"),
      alternate: false,
    });
  }
  const currentKey = entries.find((entry) => entry.current)?.key;
  const alternateKey = [...readVisits()].reverse().find((key) => key !== currentKey);
  const alternate = alternateKey ? entries.find((entry) => entry.key === alternateKey) : undefined;
  if (alternate) alternate.alternate = true;
  return entries;
}

/** Every section id a stored line may name, whatever this page shows. */
const KNOWN_SECTION_IDS = [
  "about",
  "posts",
  "tutorials",
  "books",
  "feeds",
  "categories",
  "genres",
  "publishers",
  "series",
  "challenges",
  "authors",
  "courses",
  "privacy",
];

interface SectionBuffer {
  id: string;
  href: string;
  file: string;
  label: string;
}

function seedState(seed: string[]): BufferlineState {
  return { ids: seed, recent: seed, details: {} };
}

function readState(seed: string[]): BufferlineState {
  try {
    return parseBufferlineState(window.localStorage.getItem(STORAGE_KEY), KNOWN_SECTION_IDS) ?? seedState(seed);
  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") return seedState(seed);
    throw error;
  }
}

function writeState(state: BufferlineState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    if (error instanceof DOMException && (error.name === "SecurityError" || error.name === "QuotaExceededError"))
      return;
    throw error;
  }
}

/** Navigates the way a tab click does, so view transitions still apply. */
export function navigateToBuffer(href: string): void {
  const target = new URL(href, window.location.href);
  if (target.pathname === window.location.pathname && target.hash) {
    window.location.hash = target.hash;
    return;
  }
  const link = document.createElement("a");
  link.href = href;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

interface ActiveBufferline {
  /** The closable buffer being read, or null on a pinned one. */
  file: () => string | null;
  /** Closes it like its tab cross; false when there is none to close. */
  close: (message: string | null) => boolean;
}

/**
 * The bufferline of the page being read, for the ex command line.
 * A swap disconnects the old shell before the new one binds, and
 * the connected check keeps a stale binding from answering for a
 * buffer that is no longer on screen.
 */
let activeBufferline: (ActiveBufferline & { shell: HTMLElement }) | null = null;
let visitsHashBound = false;

export function activeBufferFile(): string | null {
  return activeBufferline?.shell.isConnected ? activeBufferline.file() : null;
}

export function closeActiveBuffer(message: string | null): boolean {
  return activeBufferline?.shell.isConnected ? activeBufferline.close(message) : false;
}

/**
 * Enhances the static tab bar into the dynamic bufferline: visited
 * sections open as closable tabs, each buffer remembers the last
 * detail opened inside it, the line persists between visits and
 * the least recently visited buffer leaves when it overflows.
 * Without script the static tabs are the whole story, unchanged.
 */
export function bindBufferline(shell: HTMLElement): void {
  const tabsBar = shell.querySelector<HTMLElement>(".editor-toolbar__tabs");
  if (!tabsBar || tabsBar.dataset.bufferlineBound === "true") return;
  tabsBar.dataset.bufferlineBound = "true";

  const catalogue = new Map<string, SectionBuffer>();
  for (const link of shell.querySelectorAll<HTMLAnchorElement>("[data-buffer-section]")) {
    const id = link.dataset.bufferSection;
    const file = link.dataset.visualFilename;
    if (!id || !file || catalogue.has(id)) continue;
    catalogue.set(id, { id, href: link.getAttribute("href") ?? "/", file, label: link.dataset.bufferLabel ?? file });
  }
  const seed: string[] = [];
  for (const tab of tabsBar.querySelectorAll<HTMLElement>("[data-buffer-tab]")) {
    const id = tab.dataset.bufferTab;
    const link = tab.querySelector<HTMLAnchorElement>("a[href]");
    if (!id || !link) continue;
    seed.push(id);
    // A seeded buffer the explorer does not list still renders.
    if (!catalogue.has(id)) {
      catalogue.set(id, {
        id,
        href: link.getAttribute("href") ?? "/",
        file: link.textContent?.trim() ?? id,
        label: link.textContent?.trim() ?? id,
      });
    }
  }
  const closeLabel = tabsBar.dataset.closeBufferLabel ?? "Close";
  const icon = tabsBar.querySelector(".editor-toolbar__tab svg")?.cloneNode(true);

  const route = shell.dataset.editorRoute;
  const currentId =
    route && catalogue.has(route)
      ? route
      : [...catalogue.values()].find(
          (section) =>
            new URL(section.href, window.location.href).pathname.replace(/\/$/, "") ===
            window.location.pathname.replace(/\/$/, ""),
        )?.id;

  let state = readState(seed.filter((id) => catalogue.has(id)));
  if (currentId) {
    state = openBufferTab(state, currentId);
    const section = catalogue.get(currentId);
    const detail = section ? detailPathFor(section.href, window.location.pathname) : undefined;
    if (detail !== undefined) state = rememberBufferDetail(state, currentId, detail);
  } else {
    // A page no section claims whose path a buffer remembers is the
    // 404 of a detail that vanished: forget it, so its tab answers
    // with the index instead of the same dead end.
    const path = withoutTrailingSlash(window.location.pathname);
    for (const [id, detail] of Object.entries(state.details)) {
      if (detail === path) state = rememberBufferDetail(state, id, null);
    }
  }
  writeState(state);

  // The visit trail :ls reads for its alternate flag. The home pair
  // is not in the catalogue, so it is named from the page itself;
  // its two buffers trade places by hash, which the listener below
  // keeps recording after this binding is done.
  const homePath = `/${document.documentElement.lang}/`;
  const homeVisitKey = (): string => (window.location.hash === "#home-experience-buffer" ? "experience" : "home");
  if (currentId) recordBufferVisit(currentId);
  else if (window.location.pathname === homePath) recordBufferVisit(homeVisitKey());
  if (!visitsHashBound) {
    visitsHashBound = true;
    window.addEventListener("hashchange", () => {
      if (window.location.pathname === homePath) recordBufferVisit(homeVisitKey());
    });
  }

  const tabHref = (section: SectionBuffer): string => rememberedDetailHref(section.href, state.details[section.id]);

  const render = (): void => {
    for (const tab of tabsBar.querySelectorAll("[data-buffer-tab]")) tab.remove();
    for (const id of state.ids) {
      const section = catalogue.get(id);
      if (!section) continue;
      const wrapper = document.createElement("span");
      wrapper.className = "editor-toolbar__buffer";
      wrapper.dataset.bufferTab = id;
      const link = document.createElement("a");
      link.className = "editor-toolbar__tab";
      link.href = tabHref(section);
      if (link.getAttribute("href") !== section.href) link.dataset.bufferDetail = id;
      if (id === currentId) link.setAttribute("aria-current", "page");
      if (icon) link.appendChild(icon.cloneNode(true));
      link.appendChild(document.createTextNode(section.file));
      const close = document.createElement("button");
      close.className = "editor-toolbar__tab-close";
      close.type = "button";
      close.dataset.closeBuffer = id;
      close.setAttribute("aria-label", `${closeLabel} ${section.file}`);
      const cross = document.createElement("span");
      cross.setAttribute("aria-hidden", "true");
      cross.textContent = "×";
      close.appendChild(cross);
      wrapper.appendChild(link);
      wrapper.appendChild(close);
      tabsBar.appendChild(wrapper);
    }
    const activeLink = tabsBar.querySelector<HTMLElement>("[aria-current]");
    const active = activeLink?.closest<HTMLElement>("[data-buffer-tab]") ?? activeLink;
    if (active) {
      const bar = tabsBar.getBoundingClientRect();
      const tab = active.getBoundingClientRect();
      if (tab.left < bar.left) tabsBar.scrollLeft -= bar.left - tab.left;
      else if (tab.right > bar.right) tabsBar.scrollLeft += tab.right - bar.right;
    }
  };
  render();

  /**
   * Opens a buffer at its remembered detail. A detail deleted since
   * it was remembered answers 404 to a HEAD; the buffer then forgets
   * it and lands on the index rather than the dead end. Any other
   * answer, or no answer at all, opens the detail as asked.
   */
  const openBuffer = (section: SectionBuffer): void => {
    const href = tabHref(section);
    if (href === section.href) {
      navigateToBuffer(href);
      return;
    }
    void fetch(href, { method: "HEAD" })
      .then((response) => {
        if (response.status === 404 || response.status === 410) {
          state = rememberBufferDetail(state, section.id, null);
          writeState(state);
          navigateToBuffer(section.href);
          return;
        }
        navigateToBuffer(href);
      })
      .catch(() => navigateToBuffer(href));
  };

  const closeBuffer = (id: string, message: string | null): void => {
    const result = closeBufferTab(state, id);
    state = result.state;
    writeState(state);
    // Spoken before navigating: the message line persists across
    // the switch, so the notice lands readable on the neighbour.
    if (message) showEditorMessage(message);
    else hideEditorMessage();
    if (id === currentId) {
      const neighbour = result.neighbour ? catalogue.get(result.neighbour) : undefined;
      if (neighbour) openBuffer(neighbour);
      else navigateToBuffer(`/${document.documentElement.lang}/`);
      return;
    }
    render();
    const focusTarget =
      tabsBar.querySelector<HTMLAnchorElement>(`[data-buffer-tab="${result.neighbour}"] a`) ??
      tabsBar.querySelector<HTMLAnchorElement>(".editor-toolbar__tab");
    focusTarget?.focus({ preventScroll: true });
  };

  activeBufferline = {
    shell,
    file: () => (currentId && state.ids.includes(currentId) ? (catalogue.get(currentId)?.file ?? null) : null),
    close: (message) => {
      if (!currentId || !state.ids.includes(currentId)) return false;
      closeBuffer(currentId, message);
      return true;
    },
  };

  tabsBar.addEventListener("click", (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-close-buffer]");
    const closeId = button?.dataset.closeBuffer;
    if (button && closeId) {
      event.preventDefault();
      const closed = catalogue.get(closeId);
      closeBuffer(closeId, closed ? `:bdelete ${closed.file}` : null);
      return;
    }
    // A tab leading to a remembered detail checks it still exists
    // before opening it; modified clicks keep their native meaning
    // and the buffer being read needs no check.
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[data-buffer-detail]");
    const id = link?.dataset.bufferDetail;
    if (!link || !id || event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (withoutTrailingSlash(new URL(link.href).pathname) === withoutTrailingSlash(window.location.pathname)) return;
    const section = catalogue.get(id);
    if (!section) return;
    event.preventDefault();
    openBuffer(section);
  });
}
