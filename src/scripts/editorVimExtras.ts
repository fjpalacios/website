import { listOpenBuffers, navigateToBuffer, type OpenBufferEntry } from "@scripts/bufferline";
import { nextSearchMatch } from "@scripts/editorSearch";
import {
  jumpBack,
  jumpForward,
  readJumplist,
  readQuickfix,
  readRegisters,
  readSessionJson,
  writeJumplist,
  writeQuickfix,
  writeSessionJson,
} from "@scripts/editorSession";
import type { QuickfixList } from "@scripts/editorSession";
import { HELP_TAGS, hideEditorMessage, showEditorMessage } from "@scripts/editorVim";

/**
 * The third Vim batch: the pieces that stand on data the page
 * already has. Registers remember real yanks, the quickfix list is
 * the last real search, marks and the jumplist track where the
 * reader actually was, folds close real sections, the terminal
 * answers from the page itself and macros replay ex commands the
 * reader really ran. Nothing here invents a source: diagnostics
 * and spellcheck were left out because a static buffer has no honest
 * one to read; the diff is not here either, because it reads the
 * build's git manifest (see gitChanges), not the page.
 *
 * This module is the lazy half of the editor: it loads on the
 * first gesture that needs it, through editorVimExtrasLoader. The
 * session state it reads (registers, quickfix, jumplist) lives in
 * editorSession because copies, searches and navigations feed it
 * whether or not this module ever loads.
 */

const MAX_MACRO_STEPS = 50;

const lang = (): "es" | "en" => (document.documentElement.lang === "en" ? "en" : "es");

/* ------------------------------------------------------------------ */
/* Registers: Vim's numbered registers over the session's real yanks.  */
/* ------------------------------------------------------------------ */

export function registerLines(filter?: string): string[] {
  const registers = readRegisters();
  const wanted = filter ? Number.parseInt(filter, 10) : null;
  const lines = registers
    .map((text, index) => ({ text, index }))
    .filter(({ index }) => wanted === null || Number.isNaN(wanted) || index === wanted)
    .map(({ text, index }) => {
      const firstLine = text.split("\n")[0];
      const preview = firstLine.length > 60 ? `${firstLine.slice(0, 60)}…` : firstLine;
      const count = text.split("\n").length;
      return `"${index}  ${preview}${count > 1 ? `  (${count} lines)` : ""}`;
    });
  return lines.length > 0
    ? lines
    : [lang() === "es" ? "Sin registros: copia algo primero" : "No registers: yank something first"];
}

/* ------------------------------------------------------------------ */
/* Quickfix: the last Pagefind search, walked with :cnext/:cprev.     */
/* ------------------------------------------------------------------ */

export function nextQuickfixIndex(current: number, total: number, delta: 1 | -1): number {
  if (total <= 0) return -1;
  if (current < 0) return delta > 0 ? 0 : total - 1;
  return Math.min(total - 1, Math.max(0, current + delta));
}

export function quickfixLines(list: QuickfixList): string[] {
  return list.items.map(
    (item, index) => `${index === list.index ? ">" : " "} ${index + 1}: ${item.title}  ${item.href}`,
  );
}

function quickfixGo(delta: 1 | -1): void {
  const list = readQuickfix();
  if (!list) {
    showEditorMessage(
      lang() === "es" ? "E42: Sin búsqueda: busca algo primero" : "E42: No search yet: search first",
      "error",
    );
    return;
  }
  const index = nextQuickfixIndex(list.index, list.items.length, delta);
  if (index === list.index) {
    showEditorMessage(delta > 0 ? "E553: No more items" : "E553: No previous items", "error");
    return;
  }
  const next = { ...list, index };
  writeQuickfix(next);
  const item = list.items[index];
  showEditorMessage(`(${index + 1} of ${list.items.length}): ${item.title}`);
  navigateToBuffer(item.href);
}

/* ------------------------------------------------------------------ */
/* Marks and jumplist. Marks remember a buffer offset under a letter; */
/* the jumplist is this session's own trail, because the browser      */
/* history keys are not the page's to promise.                        */
/* ------------------------------------------------------------------ */

export interface EditorMark {
  path: string;
  scroll: number;
  label: string;
}

const MARKS_KEY = "editor-marks";
const PENDING_MARK_JUMP_KEY = "editor-pending-mark-jump";

export function parseMarks(raw: unknown): Record<string, EditorMark> {
  if (typeof raw !== "object" || raw === null) return {};
  const marks: Record<string, EditorMark> = {};
  for (const [letter, value] of Object.entries(raw)) {
    if (!/^[a-z]$/.test(letter) || typeof value !== "object" || value === null) continue;
    const { path, scroll, label } = value as Partial<EditorMark>;
    if (typeof path === "string" && typeof scroll === "number") {
      marks[letter] = { path, scroll, label: typeof label === "string" ? label : path };
    }
  }
  return marks;
}

function readMarks(): Record<string, EditorMark> {
  return parseMarks(readSessionJson(MARKS_KEY));
}

export function markLines(): string[] {
  const marks = readMarks();
  const letters = Object.keys(marks).sort();
  if (letters.length === 0) return [lang() === "es" ? "Sin marcas: ma crea la marca a" : "No marks: ma sets mark a"];
  return letters.map((letter) => `'${letter}  ${marks[letter].label}`);
}

export function jumplistLines(): string[] {
  const { entries, index } = readJumplist();
  if (entries.length === 0) return [lang() === "es" ? "Sin saltos todavía" : "No jumps yet"];
  return entries.map((entry, position) => `${position === index ? ">" : " "} ${position + 1}: ${entry}`);
}

function jumplistGo(delta: 1 | -1): void {
  const state = readJumplist();
  const next = delta < 0 ? jumpBack(state) : jumpForward(state);
  if (next.index === state.index || next.index < 0) {
    showEditorMessage(delta < 0 ? "E19: At the start of the jumplist" : "E20: At the end of the jumplist", "error");
    return;
  }
  writeJumplist(next);
  const target = next.entries[next.index];
  if (target && target !== window.location.pathname) navigateToBuffer(target);
}

/* ------------------------------------------------------------------ */
/* Macros: qa records the ex commands run while recording; @a runs    */
/* them back through the same command line that ran them live.        */
/* ------------------------------------------------------------------ */

const MACRO_KEY = "editor-macro-a";
let recording = false;
let replaying = false;
let exRunner: ((command: string) => void) | null = null;

export function registerExRunner(runner: (command: string) => void): void {
  exRunner = runner;
}

export function macroStep(steps: readonly string[], command: string): string[] {
  const trimmed = command.trim();
  if (!trimmed || trimmed === "qa" || steps[steps.length - 1] === trimmed) return [...steps];
  return [...steps, trimmed].slice(-MAX_MACRO_STEPS);
}

export function readMacro(): string[] {
  const stored = readSessionJson<unknown>(MACRO_KEY);
  return Array.isArray(stored) ? stored.filter((entry): entry is string => typeof entry === "string") : [];
}

export function recordMacroStep(command: string): void {
  if (!recording || replaying) return;
  writeSessionJson(MACRO_KEY, macroStep(readMacro(), command));
}

export function isRecordingMacro(): boolean {
  return recording;
}

function setRecording(next: boolean): void {
  recording = next;
  if (next) writeSessionJson(MACRO_KEY, []);
  showEditorMessage(next ? "recording @a" : `Macro a: ${readMacro().length} commands recorded`);
}

function replayMacro(): void {
  const steps = readMacro();
  if (!exRunner || steps.length === 0) {
    showEditorMessage(
      lang() === "es" ? "Macro a vacía: graba con qa primero" : "Macro a is empty: record with qa first",
      "error",
    );
    return;
  }
  replaying = true;
  try {
    for (const step of steps) exRunner(step);
  } finally {
    replaying = false;
  }
}

/* ------------------------------------------------------------------ */
/* Terminal split: a small shell over facts the page itself carries.  */
/* ------------------------------------------------------------------ */

export interface TerminalContext {
  file: string;
  path: string;
  theme: string;
  buffers: number;
}

export function terminalLines(input: string, context: TerminalContext, now: Date = new Date()): string[] | null {
  const [name, ...args] = input.trim().split(/\s+/);
  switch (name) {
    case "":
      return [];
    case "whoami":
      return ["fjpalacios — full-stack developer, Valencia"];
    case "neofetch":
      return [
        "fjpalacios@fjp.es",
        "-----------------",
        `Buffer: ${context.file}`,
        `Path:   ${context.path}`,
        `Theme:  fjp-${context.theme}`,
        `Buffers open: ${context.buffers}`,
        "Shell:  editor-shell (static HTML, no SPA)",
        "Stack:  Astro · TypeScript · CSS puro",
      ];
    case "pwd":
      return [context.path];
    case "ls":
      return ["inicio.md  publicaciones.md  tutoriales.md  libros.md  cv.md"];
    case "date":
      return [now.toString()];
    case "echo":
      return [args.join(" ")];
    case "help":
      return ["whoami  neofetch  pwd  ls  date  echo  clear  exit"];
    case "clear":
      return null;
    case "exit":
      return null;
    default:
      return [`sh: command not found: ${name}`];
  }
}

/* ------------------------------------------------------------------ */
/* :help with tags. Only what exists is documented, the way the       */
/* shortcut dialog already refuses to list dead keys.                 */
/* ------------------------------------------------------------------ */

export function helpLines(tag: string): string[] | null {
  const es = lang() === "es";
  const topics: Record<string, string[]> = {
    "fjp.es": es
      ? [
          "fjp.es — un sitio estático con alma de editor.",
          ":help buffers · :help ex · :help folds · :help quickfix",
          ":help registers · :help marks · :help macros · :help terminal · :help search · :help diff · :help gitstatus",
        ]
      : [
          "fjp.es — a static site with an editor's soul.",
          ":help buffers · :help ex · :help folds · :help quickfix",
          ":help registers · :help marks · :help macros · :help terminal · :help search · :help diff · :help gitstatus",
        ],
    buffers: [
      ":ls (o :buffers) lista los búferes abiertos: %a es el actual, # el anterior, y cada nombre abre el suyo",
      ":e <sección> abre un búfer · :q lo cierra · :bdelete en la pestaña",
      "gt / gT cambian de pestaña · g + 1–9 salta a una pestaña",
    ],
    ex: [
      ":colorscheme fjp-dark|fjp-light · :e <sección|ruta> · :q · :q! · :w (E212)",
      ":set colorcolumn=80 · :set textwidth=62|76|84|92 · :set wrap|nowrap · :set a solas los muestra",
      "Historial con ↑/↓ · Tab completa comandos, esquemas y secciones",
    ],
    folds: [
      "zc cierra el pliegue bajo el cursor · zo lo abre",
      "zM cierra todos · zR abre todos (artículos largos y libros por año)",
    ],
    quickfix: [
      ":cnext / :cprev recorren la última búsqueda · :copen la muestra",
      "La lista es la búsqueda real de Pagefind, no un índice aparte",
    ],
    registers: [
      ":registers (o :reg) lista lo copiado en la sesión, del más reciente al más antiguo",
      '"0 es el último yank, como en Vim',
    ],
    marks: [
      "ma crea la marca a donde estás · 'a vuelve a ella",
      ":marks las lista · :jumps muestra la lista de saltos",
    ],
    macros: ["qa graba los comandos ex que ejecutes · q detiene la grabación · @a la reproduce"],
    terminal: [":terminal abre una shell bajo el búfer: whoami, neofetch, pwd, ls, date, echo, exit"],
    search: [
      "Ctrl/Cmd-K abre la búsqueda · Ctrl-j/Ctrl-k o ↑/↓ mueven el marcador",
      "Los resultados alimentan la lista quickfix (:cnext/:cprev)",
      "/palabra busca en esta página y la deja resaltada · n/N saltan entre coincidencias · :nohlsearch limpia el resaltado",
      ':let @/ = "" borra la búsqueda del todo: sin patrón no hay repintado al recargar y n responde E35',
    ],
    diff: es
      ? [
          ":diff muestra el último cambio de este contenido, del historial git de la build",
          "En el explorador, + es nuevo y ~ ha cambiado desde tu última visita",
        ]
      : [
          ":diff shows this content's last change, from the build's git history",
          "In the explorer, + is new and ~ changed since your last visit",
        ],
    gitstatus: es
      ? [
          ":GitStatus lista lo nuevo y lo cambiado desde tu última visita, con su fecha y su enlace",
          "El contador de la statusline (~ n cambios · + n nuevos) abre la misma lista; visitar una sección limpia su marca",
        ]
      : [
          ":GitStatus lists what is new and what changed since your last visit, with its date and link",
          "The statusline count (~ n changes · + n new) opens the same list; visiting a section clears its mark",
        ],
  };
  return (HELP_TAGS as readonly string[]).includes(tag) ? (topics[tag] ?? null) : null;
}

/* ------------------------------------------------------------------ */
/* The Vim panel: registers, quickfix, marks, help and the terminal   */
/* share one split under the buffer instead of five inventions.       */
/* ------------------------------------------------------------------ */

function panelElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-vim-panel]");
}

export function showVimPanel(title: string, lines: string[], terminal = false): void {
  const panel = panelElement();
  if (!panel) return;
  panel.dataset.visible = "true";
  panel.dataset.mode = terminal ? "terminal" : "list";
  const titleElement = panel.querySelector<HTMLElement>("[data-vim-panel-title]");
  const output = panel.querySelector<HTMLElement>("[data-vim-panel-output]");
  if (titleElement) titleElement.textContent = title;
  if (output) output.textContent = lines.join("\n");
  const form = panel.querySelector<HTMLFormElement>("[data-vim-terminal-form]");
  if (form) form.hidden = !terminal;
  if (terminal) panel.querySelector<HTMLInputElement>("[data-vim-terminal-input]")?.focus();
}

export function hideVimPanel(): void {
  const panel = panelElement();
  if (panel) panel.dataset.visible = "false";
}

/* ------------------------------------------------------------------ */
/* Ex actions: editorVim names them, this module carries them out.    */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* :ls — the open buffers, read off the tab bar itself so the list    */
/* can never disagree with the line the reader sees. It lives in the  */
/* extras like :registers and :marks: an ex command opens it, never   */
/* a plain click, so it may wait for the first gesture's chunk.       */
/* ------------------------------------------------------------------ */

export function bufferLineText(entry: OpenBufferEntry, position: number): string {
  const flags = entry.current ? "%a" : entry.alternate ? "# " : "  ";
  return `${String(position).padStart(2)} ${flags} "${entry.file}" — ${entry.label}`;
}

function showBuffersPanel(): void {
  const panel = panelElement();
  const output = panel?.querySelector<HTMLElement>("[data-vim-panel-output]");
  if (!panel || !output) return;
  panel.dataset.visible = "true";
  panel.dataset.mode = "list";
  const title = panel.querySelector<HTMLElement>("[data-vim-panel-title]");
  if (title) title.textContent = ":ls";
  const form = panel.querySelector<HTMLFormElement>("[data-vim-terminal-form]");
  if (form) form.hidden = true;
  output.textContent = "";
  const entries = listOpenBuffers();
  if (entries.length === 0) {
    output.textContent = lang() === "es" ? "Sin búferes abiertos" : "No open buffers";
    return;
  }
  entries.forEach((entry, index) => {
    // Like the changes list, the rows are built by hand: each file
    // name is a real link, which the plain-text renderer cannot write.
    const line = document.createElement("span");
    line.className = "editor-vim-panel__change-line";
    const flags = entry.current ? "%a" : entry.alternate ? "# " : "  ";
    line.appendChild(document.createTextNode(`${String(index + 1).padStart(2)} ${flags} `));
    const link = document.createElement("a");
    link.className = "editor-vim-panel__change-link";
    link.href = entry.href;
    link.textContent = `"${entry.file}"`;
    line.appendChild(link);
    line.appendChild(document.createTextNode(` — ${entry.label}`));
    output.appendChild(line);
    output.appendChild(document.createTextNode("\n"));
  });
}

export function handleVimAction(action: string): void {
  if (action === "buffers") {
    showBuffersPanel();
    return;
  }
  if (action === "registers" || action.startsWith("registers:")) {
    const filter = action.split(":")[1];
    showVimPanel(":registers", registerLines(filter));
    return;
  }
  if (action === "marks") {
    showVimPanel(":marks", markLines());
    return;
  }
  if (action === "jumps") {
    showVimPanel(":jumps", jumplistLines());
    return;
  }
  if (action === "quickfix-next") quickfixGo(1);
  else if (action === "quickfix-prev") quickfixGo(-1);
  else if (action === "quickfix-open") {
    const list = readQuickfix();
    if (!list)
      showEditorMessage(
        lang() === "es" ? "E42: Sin búsqueda: busca algo primero" : "E42: No search yet: search first",
        "error",
      );
    else showVimPanel(`:copen — ${list.query}`, quickfixLines(list));
  }
  if (action === "terminal") {
    showVimPanel(":terminal", [lang() === "es" ? "Escribe help y pulsa Enter" : "Type help and press Enter"], true);
  } else if (action.startsWith("help:")) {
    const tag = action.slice("help:".length) || "fjp.es";
    const lines = helpLines(tag);
    if (lines) showVimPanel(`:help ${tag}`, lines);
    else showEditorMessage(`E149: Sorry, no help for ${tag}`, "error");
  }
}

/* ------------------------------------------------------------------ */
/* Folds: a fold unit is a heading and the siblings it owns, in       */
/* articles, tutorials and the books-by-year stats alike.             */
/* ------------------------------------------------------------------ */

interface FoldUnit {
  heading: HTMLElement;
  body: HTMLElement[];
}

function foldUnits(buffer: HTMLElement): FoldUnit[] {
  const units: FoldUnit[] = [];
  const headings = buffer.querySelectorAll<HTMLElement>("h2, h3");
  for (const heading of headings) {
    // The page title and section titles of the shell chrome are not
    // article folds; only headings inside the reading flow count.
    if (heading.closest("[data-pagefind-ignore]")) continue;
    const level = Number(heading.tagName.slice(1));
    const body: HTMLElement[] = [];
    for (let next = heading.nextElementSibling; next instanceof HTMLElement; next = next.nextElementSibling) {
      if (/^H[1-6]$/.test(next.tagName) && Number(next.tagName.slice(1)) <= level) break;
      body.push(next);
    }
    if (body.length > 0) units.push({ heading, body });
  }
  return units;
}

function setFold(unit: FoldUnit, closed: boolean): boolean {
  // A fold that was never touched has no attribute at all and is
  // open; only "true" means closed, so materialising "false" on an
  // open fold is not a change and must not be reported as one.
  if ((unit.heading.dataset.foldClosed === "true") === closed) return false;
  unit.heading.dataset.foldClosed = String(closed);
  unit.heading.setAttribute("aria-expanded", String(!closed));
  for (const element of unit.body) element.hidden = closed;
  return true;
}

function unitAtCursor(buffer: HTMLElement): FoldUnit | null {
  const units = foldUnits(buffer);
  if (units.length === 0) return null;
  // The reading position is the buffer's scroll top, never the DOM
  // selection: a click leaves a collapsed caret wherever it happened
  // and it does not move when the reader scrolls on, so it would pin
  // every fold to the section that was clicked first. Only rendered
  // headings count: a heading inside a closed fold reports a zero
  // rect and would otherwise win the reading line over the fold that
  // contains it.
  const bufferTop = buffer.getBoundingClientRect().top;
  let current: FoldUnit | null = null;
  for (const unit of units) {
    if (unit.heading.getClientRects().length === 0) continue;
    if (unit.heading.getBoundingClientRect().top - bufferTop <= 24) current = unit;
    else break;
  }
  return current ?? units[0];
}

/* ------------------------------------------------------------------ */
/* The foldcolumn: a clickable sign in the gutter of every foldable   */
/* heading, Vim's - for an open fold and + for a closed one. The      */
/* sign is absolutely positioned in the frame's padding, so the      */
/* heading text keeps its exact place; the fold state it shows and   */
/* flips is the same dataset the z sequences write, so the two can   */
/* never disagree.                                                    */
/* ------------------------------------------------------------------ */

export function foldToggleGlyph(closed: boolean): string {
  return closed ? "+" : "-";
}

function foldToggleLabel(heading: HTMLElement, toggle: HTMLButtonElement, closed: boolean): string {
  const name = [...heading.childNodes]
    .filter((node) => node !== toggle)
    .map((node) => node.textContent ?? "")
    .join("")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 60);
  if (lang() === "es") return closed ? `Abrir la sección ${name}` : `Cerrar la sección ${name}`;
  return closed ? `Open the ${name} section` : `Close the ${name} section`;
}

function paintFoldToggles(): void {
  const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
  if (!buffer) return;
  for (const unit of foldUnits(buffer)) {
    const closed = unit.heading.dataset.foldClosed === "true";
    unit.heading.dataset.foldHeading = "true";
    let toggle = unit.heading.querySelector<HTMLButtonElement>("[data-fold-toggle]");
    if (!toggle) {
      toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "editor-vim-panel__fold-toggle";
      toggle.dataset.foldToggle = "";
      toggle.setAttribute("data-pagefind-ignore", "");
      unit.heading.appendChild(toggle);
    }
    toggle.textContent = foldToggleGlyph(closed);
    toggle.setAttribute("aria-expanded", String(!closed));
    toggle.setAttribute("aria-label", foldToggleLabel(unit.heading, toggle, closed));
  }
}

function unitToOpen(buffer: HTMLElement): FoldUnit | null {
  // Vim's zo acts on the fold under the cursor; the web analogue of
  // "under the cursor" for a closed fold is that its heading is on
  // screen, so a closed fold the reader can see wins over the section
  // at the reading line, which may already be open. Without a visible
  // closed fold, zo falls back to the reading line like zc does.
  const bufferRect = buffer.getBoundingClientRect();
  for (const unit of foldUnits(buffer)) {
    if (unit.heading.dataset.foldClosed !== "true") continue;
    if (unit.heading.getClientRects().length === 0) continue;
    const rect = unit.heading.getBoundingClientRect();
    if (rect.bottom > bufferRect.top && rect.top < bufferRect.bottom) return unit;
  }
  return unitAtCursor(buffer);
}

/* ------------------------------------------------------------------ */
/* Binding. One keydown listener owns the z/m/'/@ sequences and the   */
/* jumplist keys; it defers to the same gates the shortcut handler    */
/* uses (toggle on, not typing, no dialog open).                      */
/* ------------------------------------------------------------------ */

let bound = false;

export function bindEditorVimExtras(): void {
  if (bound) return;
  bound = true;

  // The session recorders (yanks, search results, jumplist visits)
  // are not here: they must run before any gesture, so the loader
  // binds them. This binding only restores a pending mark jump,
  // which a mark gesture — already past the gate — set up.
  document.addEventListener("astro:page-load", () => {
    paintFoldToggles();
    const pending = readSessionJson<EditorMark>(PENDING_MARK_JUMP_KEY);
    if (pending && pending.path === window.location.pathname) {
      try {
        window.sessionStorage.removeItem(PENDING_MARK_JUMP_KEY);
      } catch {
        /* a blocked store simply leaves the jump unrestored */
      }
      const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
      if (buffer) buffer.scrollTop = pending.scroll;
    }
  });

  // A search match inside a closed fold has no geometry; the search
  // module asks here because the fold units are this module's own.
  document.addEventListener("editor:reveal-fold", (event) => {
    const host = (event as CustomEvent<Element>).detail;
    const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
    if (!buffer || !host) return;
    for (const unit of foldUnits(buffer)) {
      if (unit.body.some((element) => element === host || element.contains(host))) setFold(unit, false);
    }
    paintFoldToggles();
  });

  // The panel element is swapped on every client navigation, so its
  // terminal form is delegated from the document: a listener bound
  // to the first page's panel dies with it and leaves the form
  // submitting natively. (The panel's close cross is delegated by
  // the loader instead: the diff can open the panel before this
  // module exists, so its × cannot wait for the first gesture.)
  //
  // The submit delegation also runs in the capture phase and stops
  // the event: the ClientRouter turns same-origin form submissions
  // into client navigations, and its bubble-phase listener is
  // registered first, so a bubble-phase preventDefault comes too
  // late — the router has already started fetching this page, and
  // its swap intermittently lands after the command output is
  // appended and wipes the terminal session. Capture plus
  // stopPropagation is the order-independent way to keep the
  // submit from ever becoming a navigation.
  document.addEventListener(
    "submit",
    (event) => {
      const form = (event.target as Element | null)?.closest<HTMLFormElement>("[data-vim-terminal-form]");
      if (!form) return;
      event.preventDefault();
      event.stopPropagation();
      const panel = form.closest<HTMLElement>("[data-vim-panel]");
      const input = panel?.querySelector<HTMLInputElement>("[data-vim-terminal-input]");
      const output = panel?.querySelector<HTMLElement>("[data-vim-panel-output]");
      if (!panel || !input || !output) return;
      const command = input.value;
      input.value = "";
      const context: TerminalContext = {
        file:
          document
            .querySelector<HTMLElement>("[data-editor-mode]")
            ?.closest("footer")
            ?.querySelector(".editor-statusline__status-file span")?.textContent ?? "inicio.md",
        path: window.location.pathname,
        theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
        buffers: document.querySelectorAll("[data-buffer-tab]").length,
      };
      const lines = terminalLines(command, context);
      if (lines === null) {
        if (command.trim() === "clear") output.textContent = "";
        else hideVimPanel();
        return;
      }
      output.textContent = [output.textContent, `$ ${command}`, ...lines].filter(Boolean).join("\n");
      output.scrollTop = output.scrollHeight;
    },
    { capture: true },
  );

  // The foldcolumn is delegated from the document for the same
  // reason the terminal submit is: client navigation swaps the
  // headings, so a listener bound to one heading dies with it.
  document.addEventListener("click", (event) => {
    const toggle = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-fold-toggle]");
    if (!toggle) return;
    const heading = toggle.closest<HTMLElement>("h2, h3");
    const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
    if (!heading || !buffer) return;
    const unit = foldUnits(buffer).find((candidate) => candidate.heading === heading);
    if (!unit) return;
    const closed = heading.dataset.foldClosed === "true";
    const changed = setFold(unit, !closed);
    showEditorMessage(
      changed ? (closed ? "1 fold opened" : "1 fold closed") : closed ? "Fold already open" : "Fold already closed",
    );
    paintFoldToggles();
  });

  paintFoldToggles();

  document.addEventListener("keydown", handleVimExtrasKey);
}

/* The sequence state lives at module level, not in the binding, so
   the loader can hand the very gesture that triggered the load to
   this same handler once the module arrives. */
let pending: string | null = null;

export function handleVimExtrasKey(event: KeyboardEvent): void {
  const target = event.target;
  const typing =
    target instanceof HTMLElement &&
    (target.isContentEditable || Boolean(target.closest("input, select, textarea, [role=dialog]")));
  const dialogOpen = Boolean(document.querySelector("dialog[open]"));
  const toggle = document.querySelector<HTMLButtonElement>(".editor-statusline__shortcuts");
  const enabled = toggle?.getAttribute("aria-pressed") === "true";

  if (
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    (event.key.toLowerCase() === "o" || event.key.toLowerCase() === "i")
  ) {
    // Chromium reserves Ctrl-O for its file dialog and may never
    // deliver it; when the event does arrive, the jumplist is real.
    if (!enabled || typing || dialogOpen) return;
    event.preventDefault();
    jumplistGo(event.key.toLowerCase() === "o" ? -1 : 1);
    return;
  }
  if (!enabled || typing || dialogOpen || event.altKey || event.ctrlKey || event.metaKey) {
    pending = null;
    return;
  }
  // While an ex or search line is being typed on the message line,
  // its keys belong to that line: the "n" inside :nohlsearch is
  // text, not a search jump — and the same was always true of the
  // m/'/q/z sequences, whose side effects simply went unnoticed.
  const message = document.querySelector<HTMLElement>("[data-editor-message]");
  if (message?.dataset.kind === "command" && message.dataset.visible === "true") {
    pending = null;
    return;
  }
  const buffer = document.querySelector<HTMLElement>(".editor-shell__buffer");
  if (!buffer) return;
  const key = event.key;
  // A bare modifier press is not a key of the sequence: Shift on
  // the way to M or R must not cancel a pending z.
  if (key === "Shift" || key === "CapsLock") return;
  if (pending === "z") {
    pending = null;
    if (key === "c") {
      const unit = unitAtCursor(buffer);
      if (!unit) return;
      // The message reports only a real state change; naming a fold
      // that was already in the target state would claim an effect
      // the reader cannot see.
      showEditorMessage(setFold(unit, true) ? "1 fold closed" : "Fold already closed");
    } else if (key === "o") {
      const unit = unitToOpen(buffer);
      if (!unit) return;
      showEditorMessage(setFold(unit, false) ? "1 fold opened" : "Fold already open");
    } else if (key === "M") {
      let changed = 0;
      for (const fold of foldUnits(buffer)) if (setFold(fold, true)) changed += 1;
      showEditorMessage(changed > 0 ? "All folds closed" : "All folds already closed");
    } else if (key === "R") {
      let changed = 0;
      for (const fold of foldUnits(buffer)) if (setFold(fold, false)) changed += 1;
      showEditorMessage(changed > 0 ? "All folds opened" : "All folds already open");
    } else return;
    paintFoldToggles();
    event.preventDefault();
    return;
  }
  if (pending === "m") {
    pending = null;
    if (/^[a-z]$/.test(key)) {
      const marks = readMarks();
      marks[key] = {
        path: window.location.pathname,
        scroll: buffer.scrollTop,
        label: `${window.location.pathname} · ${document.title}`,
      };
      writeSessionJson(MARKS_KEY, marks);
      showEditorMessage(`Mark '${key}' set`);
      event.preventDefault();
    }
    return;
  }
  if (pending === "'") {
    pending = null;
    if (/^[a-z]$/.test(key)) {
      const mark = readMarks()[key];
      if (!mark) {
        showEditorMessage(`E20: Mark not set`, "error");
      } else if (mark.path === window.location.pathname) {
        buffer.scrollTop = mark.scroll;
        showEditorMessage(`'${key}`);
      } else {
        writeSessionJson(PENDING_MARK_JUMP_KEY, mark);
        navigateToBuffer(mark.path);
      }
      event.preventDefault();
    }
    return;
  }
  if (pending === "q") {
    pending = null;
    if (key === "a") {
      setRecording(true);
      event.preventDefault();
    }
    return;
  }
  if (pending === "@") {
    pending = null;
    if (key === "a") {
      replayMacro();
      event.preventDefault();
    }
    return;
  }
  // n and N only reach here with no sequence in flight, so a fold
  // or a mark never loses its second key to a search jump.
  if (key === "n" || key === "N") {
    nextSearchMatch(key === "n" ? 1 : -1);
    event.preventDefault();
    return;
  }
  if (key === "z" || key === "m" || key === "'" || key === "@") {
    pending = key;
    event.preventDefault();
    return;
  }
  if (key === "q" && recording) {
    setRecording(false);
    event.preventDefault();
    return;
  }
  if (key === "q") {
    pending = "q";
    return;
  }
  if (key === "Escape") hideVimPanel();
}

export function hideMessageForTests(): void {
  hideEditorMessage();
}
