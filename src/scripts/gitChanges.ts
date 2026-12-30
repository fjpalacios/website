import { showEditorMessage } from "@scripts/editorVim";

import { ROUTE_SEGMENTS } from "@/config/languages";
import type { DiffLine } from "@/utils/gitHistory";
import { formatPublicationDate } from "@/utils/publicationDates";

/**
 * Git signs and the last-change diff, read from the manifest the
 * build generates out of `git log` (see scripts/generate-git-changes).
 * The signs compare that record against the dates this visitor last
 * saw, kept in localStorage: a first visit only sets the baseline,
 * so nobody is greeted by a wall of marks that mean nothing to them.
 * The same comparison feeds the explorer signs, the statusline
 * count and the :GitStatus list, so the three views never disagree.
 */

export interface GitChangeEntry {
  modified: string;
  previous: string | null;
  lang: "es" | "en";
  /**
   * The slug the content declares for its public page. Optional
   * because a manifest generated before entries carried it can
   * still be the one a returning visitor's browser has cached.
   */
  slug?: string;
}

export interface GitManifest {
  degraded?: boolean;
  files: Record<string, GitChangeEntry>;
}

export type GitSeen = Record<string, string>;

const SEEN_KEY = "editor-git-signs";
const MANIFEST_URL = "/git-changes/manifest.json";

const lang = (): "es" | "en" => (document.documentElement.lang === "en" ? "en" : "es");

function sectionOf(path: string): string {
  return path.split("/")[0];
}

export function initialSeen(files: Record<string, GitChangeEntry>): GitSeen {
  const seen: GitSeen = {};
  for (const [path, entry] of Object.entries(files)) seen[path] = entry.modified;
  return seen;
}

export interface GitChangeItem {
  path: string;
  kind: "new" | "changed";
  modified: string;
  slug: string;
}

/**
 * The slug a manifest entry without one falls back on: the file
 * name. Only a stale manifest reaches this — fresh entries carry
 * the declared slug — and for a page routed by one it is the best
 * that stale record can offer.
 */
function fileSlug(path: string): string {
  return path.split("/")[1].replace(/\.(mdx|md|json)$/, "");
}

/**
 * The one comparison every view reads: the files of this language
 * that are missing from the baseline (new) or past the date the
 * visitor last saw (changed), newest first.
 */
export function changedFiles(
  files: Record<string, GitChangeEntry>,
  seen: GitSeen | null,
  language: "es" | "en",
): GitChangeItem[] {
  if (seen === null) return [];
  const items: GitChangeItem[] = [];
  for (const [path, entry] of Object.entries(files)) {
    if (entry.lang !== language) continue;
    const slug = entry.slug ?? fileSlug(path);
    if (!(path in seen)) items.push({ path, kind: "new", modified: entry.modified, slug });
    else if (seen[path] < entry.modified) items.push({ path, kind: "changed", modified: entry.modified, slug });
  }
  return items.sort((a, b) => (a.modified < b.modified ? 1 : a.modified > b.modified ? -1 : 0));
}

export function sectionSigns(
  files: Record<string, GitChangeEntry>,
  seen: GitSeen | null,
  language: "es" | "en",
): Record<string, "new" | "changed"> {
  const signs: Record<string, "new" | "changed"> = {};
  for (const item of changedFiles(files, seen, language)) {
    const section = sectionOf(item.path);
    if (item.kind === "new") signs[section] = "new";
    else if (!(section in signs)) signs[section] = "changed";
  }
  return signs;
}

export function changesSummary(items: GitChangeItem[], language: "es" | "en"): string | null {
  const changed = items.filter((item) => item.kind === "changed").length;
  const added = items.filter((item) => item.kind === "new").length;
  if (changed === 0 && added === 0) return null;
  const parts: string[] = [];
  if (language === "es") {
    if (changed > 0) parts.push("~ " + changed + " cambio" + (changed === 1 ? "" : "s"));
    if (added > 0) parts.push("+ " + added + " nuevo" + (added === 1 ? "" : "s"));
  } else {
    if (changed > 0) parts.push("~ " + changed + " change" + (changed === 1 ? "" : "s"));
    if (added > 0) parts.push("+ " + added + " new");
  }
  return parts.join(" · ");
}

export function seenAfterVisit(
  seen: GitSeen,
  files: Record<string, GitChangeEntry>,
  section: string,
  language: "es" | "en",
): GitSeen {
  const next = { ...seen };
  for (const [path, entry] of Object.entries(files)) {
    if (entry.lang === language && sectionOf(path) === section) next[path] = entry.modified;
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* Storage and manifest loading                                        */
/* ------------------------------------------------------------------ */

function readSeen(): GitSeen | null {
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;
    const seen: GitSeen = {};
    for (const [path, value] of Object.entries(parsed)) {
      if (typeof value === "string") seen[path] = value;
    }
    return seen;
  } catch {
    return null;
  }
}

function writeSeen(seen: GitSeen): void {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* a blocked store simply means the signs come back next visit */
  }
}

let manifestPromise: Promise<GitManifest | null> | null = null;

function loadManifest(): Promise<GitManifest | null> {
  manifestPromise ??= fetch(MANIFEST_URL)
    .then(async (response) => {
      if (!response.ok) return null;
      const parsed = (await response.json()) as GitManifest;
      if (parsed.degraded || typeof parsed.files !== "object" || parsed.files === null) return null;
      return parsed;
    })
    .catch(() => null);
  return manifestPromise;
}

/* ------------------------------------------------------------------ */
/* Signs in the explorer                                               */
/* ------------------------------------------------------------------ */

function paintSigns(signs: Record<string, "new" | "changed">): void {
  const es = lang() === "es";
  for (const anchor of document.querySelectorAll<HTMLElement>("[data-editor-explorer] [data-buffer-section]")) {
    const section = anchor.dataset.bufferSection;
    if (!section || !(section in signs) || anchor.querySelector("[data-git-sign]")) continue;
    const sign = signs[section];
    const glyph = document.createElement("span");
    glyph.className = "editor-explorer__sign";
    glyph.dataset.gitSign = sign;
    glyph.setAttribute("aria-hidden", "true");
    glyph.textContent = sign === "new" ? "+" : "~";
    // The glyph alone says nothing to a first-time visitor: the
    // tooltip names it for the eye and the sr-only twin names it
    // inside the row link for the ear.
    const label =
      sign === "new"
        ? es
          ? "Nuevo desde tu última visita"
          : "New since your last visit"
        : es
          ? "Cambiado desde tu última visita"
          : "Changed since your last visit";
    glyph.title = label;
    const spoken = document.createElement("span");
    spoken.className = "sr-only";
    spoken.textContent = " (" + label.charAt(0).toLowerCase() + label.slice(1) + ")";
    anchor.appendChild(glyph);
    anchor.appendChild(spoken);
  }
}

function currentSection(): string | null {
  const route = document.querySelector<HTMLElement>("[data-editor-shell]")?.dataset.editorRoute;
  if (route) return route;
  const slot = document.querySelector<HTMLElement>("[data-git-changes]");
  const path = slot?.dataset.contentPath;
  return path ? sectionOf(path) : null;
}

/* ------------------------------------------------------------------ */
/* The last-change diff in the Vim panel                               */
/* ------------------------------------------------------------------ */

interface GitDiffFile {
  path: string;
  modified: string;
  previous: string;
  truncated: boolean;
  lines: DiffLine[];
}

/**
 * The panel's shared renderer writes plain text; a diff needs a
 * coloured element per line, so this fills the same split by hand.
 */
function showDiffPanel(diff: GitDiffFile): void {
  const panel = document.querySelector<HTMLElement>("[data-vim-panel]");
  const output = panel?.querySelector<HTMLElement>("[data-vim-panel-output]");
  if (!panel || !output) return;
  panel.dataset.visible = "true";
  panel.dataset.mode = "list";
  const title = panel.querySelector<HTMLElement>("[data-vim-panel-title]");
  if (title) title.textContent = ":diff";
  const form = panel.querySelector<HTMLFormElement>("[data-vim-terminal-form]");
  if (form) form.hidden = true;

  output.textContent = "";
  const heading = document.createElement("span");
  heading.className = "editor-vim-panel__diff-line editor-vim-panel__diff-line--hunk";
  heading.textContent =
    lang() === "es"
      ? `Último cambio · ${formatPublicationDate(new Date(diff.modified), "es")}`
      : `Last change · ${formatPublicationDate(new Date(diff.modified), "en")}`;
  output.appendChild(heading);
  output.appendChild(document.createTextNode("\n"));
  const prefixes: Record<DiffLine["kind"], string> = { hunk: "", add: "+", del: "-", context: " " };
  for (const line of diff.lines) {
    const span = document.createElement("span");
    span.className = `editor-vim-panel__diff-line editor-vim-panel__diff-line--${line.kind}`;
    span.textContent = prefixes[line.kind] + line.text;
    output.appendChild(span);
    output.appendChild(document.createTextNode("\n"));
  }
  if (diff.truncated) {
    const note = document.createElement("span");
    note.className = "editor-vim-panel__diff-line";
    note.textContent = lang() === "es" ? "… (diff truncado al generarlo)" : "… (diff truncated when generated)";
    output.appendChild(note);
    output.appendChild(document.createTextNode("\n"));
  }
}

export async function openDiff(contentPath: string): Promise<void> {
  const url = `/git-changes/diffs/${contentPath.replace(/\.(mdx|md|json)$/, ".json")}`;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`diff ${response.status}`);
    showDiffPanel((await response.json()) as GitDiffFile);
  } catch {
    showEditorMessage(
      lang() === "es" ? "El diff no está disponible en esta build" : "The diff is not available in this build",
      "error",
    );
  }
}

export async function openCurrentDiff(): Promise<void> {
  const slot = document.querySelector<HTMLElement>("[data-git-changes]");
  const contentPath = slot?.dataset.contentPath;
  if (!contentPath) {
    showEditorMessage(
      lang() === "es"
        ? "Este búfer no tiene diff: no es un detalle de contenido"
        : "This buffer has no diff: it is not a content detail",
      "error",
    );
    return;
  }
  const manifest = await loadManifest();
  const entry = manifest?.files[contentPath];
  if (!entry?.previous) {
    showEditorMessage(
      lang() === "es"
        ? "Sin versión anterior en git: nada que comparar"
        : "No previous version in git: nothing to compare",
      "error",
    );
    return;
  }
  await openDiff(contentPath);
}

/* ------------------------------------------------------------------ */
/* The statusline count and the :GitStatus list                        */
/* ------------------------------------------------------------------ */

/**
 * The count lives in the statusline next to the branch: it is the
 * branch's own news. It repaints from the same comparison as the
 * signs on every sync, so visiting a section lowers it without a
 * reload — a derived view, never a snapshot.
 */
function paintCounter(items: GitChangeItem[]): void {
  const button = document.querySelector<HTMLButtonElement>("[data-git-changes-count]");
  if (!button) return;
  const summary = changesSummary(items, lang());
  if (summary === null) {
    button.hidden = true;
    button.textContent = "";
    return;
  }
  button.hidden = false;
  button.textContent = summary;
  button.setAttribute(
    "aria-label",
    lang() === "es"
      ? "Ver la lista de cambios desde tu última visita (" + summary + ")"
      : "View the list of changes since your last visit (" + summary + ")",
  );
}

export function contentHref(item: GitChangeItem, language: "es" | "en"): string {
  const collection = item.path.split("/")[0];
  const segment = (ROUTE_SEGMENTS as Record<string, Record<string, string>>)[collection]?.[language];
  return segment ? `/${language}/${segment}/${item.slug}` : `/${language}`;
}

/**
 * Like the diff, the list fills the shared split by hand: its rows
 * are real links, which the panel's plain-text renderer cannot
 * write. It lives here, not in the lazy extras, because the
 * statusline count opens it with a plain click — a click that
 * waited for a chunk would read as a dead click.
 */
function showChangesPanel(items: GitChangeItem[]): void {
  const panel = document.querySelector<HTMLElement>("[data-vim-panel]");
  const output = panel?.querySelector<HTMLElement>("[data-vim-panel-output]");
  if (!panel || !output) return;
  panel.dataset.visible = "true";
  panel.dataset.mode = "list";
  const title = panel.querySelector<HTMLElement>("[data-vim-panel-title]");
  if (title) title.textContent = ":GitStatus";
  const form = panel.querySelector<HTMLFormElement>("[data-vim-terminal-form]");
  if (form) form.hidden = true;

  const es = lang() === "es";
  output.textContent = "";
  const heading = document.createElement("span");
  heading.className = "editor-vim-panel__diff-line editor-vim-panel__diff-line--hunk";
  heading.textContent = es ? "Cambios desde tu última visita" : "Changes since your last visit";
  output.appendChild(heading);
  output.appendChild(document.createTextNode("\n"));
  if (items.length === 0) {
    const empty = document.createElement("span");
    empty.className = "editor-vim-panel__change-line";
    empty.textContent = es ? "Nada nuevo: todo está como lo dejaste" : "Nothing new: everything is as you left it";
    output.appendChild(empty);
    output.appendChild(document.createTextNode("\n"));
    return;
  }
  for (const item of items) {
    const line = document.createElement("span");
    line.className = "editor-vim-panel__change-line";
    const sign = document.createElement("span");
    sign.className = "editor-vim-panel__change-sign editor-vim-panel__change-sign--" + item.kind;
    sign.textContent = item.kind === "new" ? "+" : "~";
    line.appendChild(sign);
    line.appendChild(document.createTextNode(" "));
    const link = document.createElement("a");
    link.className = "editor-vim-panel__change-link";
    link.href = contentHref(item, lang());
    link.textContent = item.path;
    line.appendChild(link);
    const date = document.createElement("span");
    date.className = "editor-vim-panel__change-date";
    date.textContent = " · " + formatPublicationDate(new Date(item.modified), lang());
    line.appendChild(date);
    output.appendChild(line);
    output.appendChild(document.createTextNode("\n"));
  }
}

export async function openChangesList(): Promise<void> {
  const manifest = await loadManifest();
  if (!manifest) {
    showEditorMessage(
      lang() === "es"
        ? "La lista de cambios no está disponible en esta build"
        : "The changes list is not available in this build",
      "error",
    );
    return;
  }
  let seen = readSeen();
  if (seen === null) {
    seen = initialSeen(manifest.files);
    writeSeen(seen);
  }
  showChangesPanel(changedFiles(manifest.files, seen, lang()));
}

/* ------------------------------------------------------------------ */
/* Binding                                                             */
/* ------------------------------------------------------------------ */

let bound = false;

export function bindGitChanges(): void {
  if (bound) return;
  bound = true;

  // The click is delegated from the document: client-side navigation
  // swaps the whole buffer, so a listener hung on the button itself
  // dies with the page that carried it and the next detail's button
  // stays dead. The signs sync re-runs on every page-load for the
  // same reason — the explorer it paints into is a fresh one too.
  document.addEventListener("click", (event) => {
    if ((event.target as Element | null)?.closest("[data-git-changes-count]")) {
      void openChangesList();
      return;
    }
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-git-changes-open]");
    if (!button) return;
    const contentPath = button.closest<HTMLElement>("[data-git-changes]")?.dataset.contentPath;
    if (contentPath) void openDiff(contentPath);
  });

  syncGitSigns();
  document.addEventListener("astro:page-load", syncGitSigns);
}

function syncGitSigns(): void {
  const hasExplorer = document.querySelector("[data-editor-explorer]") !== null;
  const slot = document.querySelector<HTMLElement>("[data-git-changes]");
  if (!hasExplorer && !slot) return;

  void loadManifest().then((manifest) => {
    if (!manifest) return;
    const language = lang();
    const { files } = manifest;

    let seen = readSeen();
    if (seen === null) {
      writeSeen(initialSeen(files));
      seen = initialSeen(files);
    } else {
      const section = currentSection();
      if (section) {
        const updated = seenAfterVisit(seen, files, section, language);
        if (JSON.stringify(updated) !== JSON.stringify(seen)) writeSeen(updated);
        seen = updated;
      }
      paintSigns(sectionSigns(files, seen, language));
    }
    paintCounter(changedFiles(files, seen, language));
  });
}
