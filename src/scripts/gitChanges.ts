import { showEditorMessage } from "@scripts/editorVim";

import type { DiffLine } from "@/utils/gitHistory";
import { formatPublicationDate } from "@/utils/publicationDates";

/**
 * Git signs and the last-change diff, read from the manifest the
 * build generates out of `git log` (see scripts/generate-git-changes).
 * The signs compare that record against the dates this visitor last
 * saw, kept in localStorage: a first visit only sets the baseline,
 * so nobody is greeted by a wall of marks that mean nothing to them.
 */

export interface GitChangeEntry {
  modified: string;
  previous: string | null;
  lang: "es" | "en";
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

export function sectionSigns(
  files: Record<string, GitChangeEntry>,
  seen: GitSeen | null,
  language: "es" | "en",
): Record<string, "new" | "changed"> {
  if (seen === null) return {};
  const signs: Record<string, "new" | "changed"> = {};
  for (const [path, entry] of Object.entries(files)) {
    if (entry.lang !== language) continue;
    const section = sectionOf(path);
    if (!(path in seen)) signs[section] = "new";
    else if (seen[path] < entry.modified && signs[section] !== "new") signs[section] = "changed";
  }
  return signs;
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
    const spoken = document.createElement("span");
    spoken.className = "sr-only";
    spoken.textContent = sign === "new" ? (es ? " (nuevo)" : " (new)") : es ? " (actualizado)" : " (updated)";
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
  });
}
