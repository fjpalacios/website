# AGENTS.md

Astro static site. Bilingual (ES/EN), book reviews + blog. TypeScript strict, Atomic Design with pure CSS, TDD. Lighthouse 100, WCAG AAA.

---

## Commands

```bash
# Dev & build
bun run dev              # localhost:4321
bun run build            # production build (Astro + Pagefind)
bun run preview          # preview built site

# Lint & format
bun run format           # Prettier (write)
bun run lint             # ESLint (fix)
bun run lint:css         # Stylelint guardrails (tokens + component CSS)
bun run typecheck        # tsc --noEmit (strict)

# Unit tests (Vitest)
bun run test                          # all unit tests
bun run test src/__tests__/utils/foo.test.ts  # single file
bun run test:watch                    # watch mode
bun run test:coverage                 # coverage report

# E2E tests (Playwright)
bun run test:e2e                      # full e2e suite (builds first)
bun run test:e2e:ui                   # Playwright UI
bun run test:visual                   # visual regression only
bun run test:visual:update            # update visual snapshots

# Local pre-commit (ALL must pass)
bun run format && bun run lint && bun run typecheck && bun run test
```

---

## Project Layout

```
src/
├── components/
│   ├── atoms/           # Atomic Design
│   ├── molecules/       #   each piece: PascalCase .astro + colocated kebab-case .css
│   ├── organisms/
│   └── blog/ shell/     # MDX embeds and document helpers
├── templates/           # Page templates, one kebab folder each (same colocation rule)
├── content/             # MDX collections: books, authors, posts, tutorials…
│   └── config.ts        # Zod schemas for all collections
├── layouts/             # Page layouts (EditorLayout owns the document)
├── pages/               # Routes — [lang]/[...route].astro (dynamic bilingual)
├── styles/
│   ├── tokens.css       # Design tokens (pure CSS) + the @layer order
│   └── base.css         # Document base (reset, font, shell document)
├── utils/               # Pure typed helpers (camelCase)
├── config/              # App-wide config: nav, routing, i18n
├── constants/           # UPPER_SNAKE_CASE constants
├── types/               # Shared TS interfaces
├── locales/             # i18n strings
└── __tests__/           # Vitest — mirrors src/ structure

e2e/                     # Playwright specs + visual snapshots
public/_redirects        # Cloudflare 301 redirects (SEO — update when changing URLs)
docs/                    # All project documentation
scripts/                 # Build/migration/validation helpers
```

---

## Code Style

### TypeScript

- `strict: true` — no `any`, no implicit returns, no magic numbers
- Explicit types on all function signatures
- Interfaces for object shapes; `zod` for runtime validation
- Prefix unused vars with `_` (ESLint enforced)

### Imports

Path aliases are mandatory — no relative `../../` chains:

```ts
import { something } from "@/utils/something";
import MyComponent from "@components/MyComponent.astro";
```

Order (enforced by ESLint `import/order`): **builtin → external → `@/` aliases → sibling/parent**. Blank line between groups, alphabetized within each.

### Naming

| What            | Convention                 | Example                             |
| --------------- | -------------------------- | ----------------------------------- |
| Components      | PascalCase `.astro`        | `AuthorInfo.astro`                  |
| Utils / helpers | camelCase `.ts`            | `bookLinkHelpers.ts`                |
| CSS files       | kebab-case, colocated      | `rating.css` next to `Rating.astro` |
| CSS classes     | BEM                        | `book-list__title--active`          |
| Constants       | UPPER_SNAKE_CASE           | `MAX_BOOKS_PER_PAGE`                |
| Test files      | `*.test.ts` next to source | `Rating.test.ts`                    |

### Styles — Atomic Design, pure CSS

Decision (2026-12-23, recorded here because the repo has no ADR folder):
styling is **pure CSS**, not SCSS. Context: the editor shell needs
exact row alignment and a token system; Sass compile-time values cannot
switch themes at runtime. Consequences: tokens are custom
properties, nesting is only for states, and there is no `sass`
dependency.

- **Tokens**: `src/styles/tokens.css` is the single runtime source
  (colour `--editor-*`, `--text-*`, `--space-*`, `--measure-*`,
  `--editor-syntax-*`, `--motion-*`, `--row-*`). New code uses tokens for
  colours and sizes; literal lengths/hex in colocated CSS fail Stylelint.
  Breakpoints cannot be custom properties: the only allowed literals
  are min-width 768/992/1200px and max-width 767/991/1199px.
- **Cascade**: `@layer tokens, base, atoms, molecules, organisms,
templates;` is declared once, inline at the top of the document
  head in `EditorLayout.astro`, because Astro hoists component styles
  above bundled ones and the first layer mentioned fixes the order.
  Every component
  stylesheet wraps its rules in its level's layer. Unlayered CSS
  beats layered CSS, so no component stylesheet stays unlayered.
- **Colocation**: a component's CSS lives next to it
  (`atoms/rating/Rating.astro` + `rating.css`), is imported only by
  that component, and selects only its own BEM block
  (`block__element--modifier`, flat; nesting only for states).
  Templates follow the same rule. Scoped `<style>` is not the general
  pattern: MDX slots and Pagefind do not inherit Astro scope. Two
  exceptions skin generated DOM: `organisms/search-modal/search-modal.css`
  may select `pagefind-ui*` classes and carry counted `!important`
  declarations (Pagefind ships an unlayered stylesheet), and
  `organisms/prose/prose.css` may select the injected code-toolbar
  classes. Both lists are capped in the architecture tests and
  Stylelint. Code highlighting is build-time only: the theme in
  `src/config/editor-code-theme.mjs` references `--editor-syntax-*`
  tokens, so highlighted spans carry token references, never literal
  colours, and prose.css owns only the code frame. Cross-organism
- **Code fence author syntax** (rehype-pretty-code meta, all
  optional): `title="src/lib/fetch.ts"` renders a file tab. Without an
  explicit title, a first-line comment that is only a file path in the
  fence language's comment syntax (`//`, `#`, `<!-- -->`, `/* */`,
  `--`) becomes that tab instead (`src/config/remark-code-path-title.mjs`):
  the path must be a single token with a known extension, a dotfile or
  well-known extensionless filename (`Dockerfile`), or sit under a
  dot-directory (`.husky/pre-commit`); slash words (`Ubuntu/Debian`)
  and extensionless paths stay comments, as do path comments in
  language-less, `text` and `console` fences, which render no tab. The
  comment line is stripped, so copying yields the file content and the
  tab carries the path; an explicit `title=` always wins and keeps the
  comment. Highlight ranges count source lines and shift up one when
  the comment is stripped,
  `{3,5-7}` marks lines, `/word/` marks words, `diff` fences wash
  added/removed lines, and terminal fences (`console` language or
  `terminal` in the meta, e.g. ```bash terminal) get a `$` prompt
  with no line numbers. Plain `bash` keeps numbers, because most
  shell blocks mix commands with output. Long lines soft-wrap with breakindent (continuations align
  with the line indent, no horizontal scroll); `text` fences keep
  scrolling because ASCII tables rely on alignment. Blocks over 24 lines fold
  behind an expand button; print always shows them whole.
  state uses data hooks (`data-editor-shell`, `data-cv`,
  `data-buffer-frame`), never another block's classes.
- **Editor dialogs**: search and shortcut help share the
  `molecules/editor-dialog` frame (header, ghost close, scrollbar)
  and the `Button` variants (primary/secondary/ghost). Pagefind
  assets load on first search open, never on page load; in dev the
  server checks `public/pagefind` first, so a missing index shows
  the unavailable message instead of 404s. Decorative `#`/`##`
  heading markers carry `data-pagefind-ignore` so they never enter
  result titles.
- **Guardrails**: `bun run lint:css` (Stylelint, component CSS) plus
  `src/__tests__/architecture/architecture.test.ts` (reachability,
  undefined tokens, cross-component CSS imports, layer order,
  `!important` counts). The only `!important` left is the search
  modal's Pagefind override and the document base theme-swap guard,
  both counted in that test.
- **Zero inline styles** in `.astro` files (custom ESLint rule enforces this)

### Design system — one language for every section

The editor identity is one system, not a treatment per section. New
pieces join these families; a new family needs a reason that survives
being written here.

Consistency is one language, not one gesture: the same tokens,
rhythm and hover spirit everywhere, with each family answering in
its own context. A breadcrumb, a link inside a paragraph, a row and
a taxonomy cell must be recognisable as one system without being
identical — forcing the same hover surface onto all of them is how
a tint rectangle ends up stuck to prose glyphs. When a context
loses meaning under the shared gesture, differentiate it here, in
writing, instead of copying the neighbour.

- **Textual links** (prose, metadata, share, author biographies,
  generated HTML): accent,
  underlined in `currentColor` at a 3px offset. Hover strengthens
  the link itself — `--editor-accent-hover` and a 2px underline —
  with no background, so a link in a paragraph never reads as a
  row. The `Link` atom `inline` variant is this family; the piece
  that owns generated DOM repeats exactly these declarations.
- **Quiet links** (standalone navigation: aux links, contacts, CV
  contacts): inherited or muted colour, no underline,
  44px target,
  tint background and accent text on hover. The tint is a surface,
  so it always carries padding around the text (a negative margin
  keeps the text on its column); a tint flush with the glyphs is a
  defect, wherever it appears. The `Link` atom `quiet` variant is
  this family.
- **Breadcrumb links** are their own quiet family: muted, no
  underline at rest, 44px target, and hover/focus answer with the
  accent and an underline — no tint. A path is not a row and not
  prose; the accent alone says "you can go here".
- **Row/title links** (book index, entry rows, publication rows,
  taxonomy directory, shelf, stats, course lessons): the whole
  row is the link, as in the book index — hovering or clicking the
  date, excerpt, order or count answers exactly like the title:
  tint over the whole row, accent title, the title's rule-coloured
  underline turning accent with it, and keyboard focus rings the
  whole row inset by `--focus-offset`. Publication feed rows are
  the one exception at rest: their titles run long over an excerpt,
  so they are plain until hover or focus gives them the accent
  underline, because the row surface already says the whole entry
  is the link. One link per row, named by
  its title; where the title is the anchor, a stretched
  `::after` carries its area over the row instead of wrapping the
  row in an anchor around headings. A row with real secondary links
  (roles nested under a company, raised through the entry slot)
  sits above the stretched primary — never nested anchors — and
  the nested row then answers as its own surface; row descriptions
  carry no links of their own. Section headings
  that open a group (a course title over its lessons) are not rows
  and keep a title-sized target.
- **Publication feed rows** (publications, tutorials and the
  category detail) are one row, not a card grid and not a category
  dialect: title and date on one line, excerpt on the reading
  measure, kind and course or series context muted below at 11px.
  No cover art in the feed — it is decorative there and repeats per
  course, so it tells entries apart worse than the title, date and
  context do; the detail page and the book index keep the cover,
  where it identifies the work.
- **Current is a state, hover is a surface.** The entry that is
  current in time (the latest publication on the first index page
  and on the home buffer, the current role) carries the accent rail
  on its left edge and the accent date — and number, where the row
  is numbered — with no fill. Hover and focus are the tint surface
  with the accent title, and nothing else is tinted at rest, so a
  tinted row can only mean the pointer or the keyboard is on it.
  A current row under the pointer shows both marks at once.
  Roles nested under a company hang from the explorer guide — one
  hairline a row padding left of their text, dates flush with the
  company column — and the company container itself is never the
  current mark: only the current role's rail, painted over the
  guide, and its date carry the accent. Location always shows: a
  flat job keeps it on the role line, a multi-role company carries
  it beside the company name, and every job header — flat, first
  role or next role — keeps the same air above it.
- **No anchor keeps the browser link colour.** Generated Markdown,
  legacy lists and runtime results (Pagefind) join the family their
  context already speaks — textual in a paragraph, quiet for a
  standalone contact, row for a special-list title — by skinning
  the generated DOM where the piece owns it, never with a page
  override and never with a blanket `a { color: inherit }` that
  would hide the next missing family.
- **Buttons** come only from the `Button` atom (primary accent fill,
  secondary ruled surface, ghost transparent), as `<button>` or
  `<a href>` with the same geometry: 44px target, 8/12 padding,
  tint-and-accent hover. No component invents its own button CSS;
  the paginator keeps its page-number geometry but the same hover.
  Every "view all" is a secondary button with no arrow glyph, on the
  home buffer and in the book stats alike.
- **Focus** is one ring: 2px `--editor-focus` at `--focus-offset`
  (2px). Full-bleed row links inset it by the same magnitude
  (`calc(var(--focus-offset) * -1)`) so it is never clipped by the
  row rule; there is no second offset.
- **Section rhythm** on screen is 40/20/20: 40px from the previous
  block to the section rule, 20px from the rule to the `##` title,
  20px from the title to the content. Page headers step 20px to
  their content. Print keeps the compact CV rhythm.
- **Headings**: page `h1` on `--text-heading`, section `h2` at 18px
  bold with the `##` marker (the `Heading` atom), prose `h3` and
  below at 16px. Taxonomy letters are directory labels (14px accent),
  not section titles. No heading repeats the page title.
- **Row scale**: row titles 14px bold, dates and counts 11px muted
  tabular (accent only for the current entry or a masthead date),
  secondary text 12px, badges from the `Badge` atom at 11px.
  Equivalent rows share token columns so names, dates, counts and
  bars start and end at exactly the same x.
- **Taxonomies** (authors, genres, categories, series, publishers,
  challenges) share the one grouped directory: the letter is a rail
  label beside three equal columns of padded cells, name over count
  on one shared 12px inset, so a one-item group costs one cell row
  instead of a heading over two empty columns. The whole cell is
  the link; hover is the tint surface with the accent rail on its
  edge and the accent name, its rule-coloured underline turning
  accent with it. Categories are not a separate layout.
- **Summary boxes** are one box (`EditorBox`, ruled surface) that
  fills its context: shelf and stats frontmatter and the gender
  split end on the same frame edge as the data rows below them, so
  a page never carries two right edges. Covers and portraits share
  the one `ImageFrame`. Bars fill with `--editor-bar`, a graphic
  token that can carry more saturation in the light theme than the
  AAA text accent can.
- **Detail metadata is frontmatter.** Book, tutorial and article
  details carry every metadata row — date, reading time, taxonomy,
  course, publisher, editions — in the one `Frontmatter` box at the
  top of the masthead (beside the cover on a book, on the reading
  measure on the others), with the same label column and textual
  links in all three. No loose date line above the box and no
  metadata section closing the page; Colabora (`Share`) is the
  closing section.
- **Reading columns**: prose documents read in one 84ch column
  (about, author biography with its reviews stacked below, feeds as
  compact rows on the prose measure). A second column that sits
  nearly empty against long prose is a defect, not a layout.
- **Course lessons** are one row (`CourseLessonRow`) in the index
  and the detail: order, title and short date on shared tracks, the
  excerpt under the title only in the detail.
- **Metadata separators trail their segment** (`MetaLine`), so a
  wrapped line never opens with an orphan middot. On mobile the
  breadcrumb keeps its ancestors and drops the painted current
  title the `h1` repeats, and the tab bar fades at its right edge
  to say more buffers scroll that way.
- **Filenames agree per language**: explorer, tabs, mobile explorer
  and statusline name the same buffer the same way (`retos.md` in
  Spanish, `challenges.md` in English; `privacidad.md`/`privacy.md`).
- **Consent** is a foot card over the shell, never a shell row that
  pushes the document: accept and reject keep equal weight,
  configure is ghost, and analytics stay gated until a choice is
  saved. The privacy page keeps the same panel in flow.
- **Search excerpts** drop leading repetitions of the result title
  through Pagefind's `processResult` hook; breadcrumbs are
  navigation and stay out of the index.
- **Vim furniture** speaks one language: search is a Telescope
  prompt (`>` prompt, `>` marker in the reserved rail column, n/m
  counter, arrows and Ctrl-j/Ctrl-k move the selection while the
  prompt keeps focus, Enter opens, Esc closes and returns focus;
  Ctrl-n/Ctrl-p are the browser's own new-window/print keys and
  are never promised); every buffer ends with the `~` tildes
  (`BufferEof`, decorative, out of the index and out of print);
  one polite message line over the statusline reports yanks
  (`N lines yanked` for every copy or cut of a selection anywhere,
  counting the rendered rows the selection covers, and for
  code-block clipboard writes, counting the block's source lines),
  ex commands
  (`:q` closes the current closable buffer like its tab cross and
  `:q!` announces the `:bdelete`, while the pinned home pair keeps
  the E37 joke and `:wq`/`ZZ` answer E37 because there is nowhere
  to write; `:colorscheme fjp-light`/
  `fjp-dark` really switch and persist the theme, bare
  `:colorscheme` names the current one, an unknown name answers
  E185, all behind the same shortcuts switch; the command line
  recalls the session history with ArrowUp/ArrowDown, narrowed by
  the typed prefix, and Tab completes command and scheme names)
  and the colorscheme name on theme change, never stealing focus;
  the shortcut help documents the working keys, Ctrl/Cmd-K for
  search and one sober `:section` navigation row included, and
  leaves the other eggs to be discovered; the
  statusline mode segment wears
  its mode token (NORMAL gold, INSERT green while a text field
  holds focus, VISUAL purple over a selection) with the label
  still naming the mode; the statusline also carries the ruler —
  `Top`, `Bot`, `All` or the percentage of the reading buffer
  scrolled, updated on scroll and elided on small screens with
  the encoding segment; the tab bar is a dynamic bufferline over
  the static tabs (visited sections open as closable buffers,
  persisted, least-recently-visited eviction past eight, the home
  pair pinned, closing the active buffer lands on its neighbour,
  no script keeps the static tabs; a buffer remembers the last
  detail opened inside it and its tab returns there, opening the
  index makes the index its content again, closing or evicting
  forgets the detail, and a detail from the other language or one
  that no longer exists falls back to the index); ex commands also
  navigate (`:libros`, `:cv`, `:e autores.md`, section names in either
  language, Tab completing names and files, E492/E484 answers);
  `gf` follows the focused explorer file or buffer link, or a
  whole `.md` name taken as a selection, answering E446 when
  there is nothing under the cursor and E447 when the name
  resolves to no buffer — the clicks on those same links already
  navigated, the keystroke is what is new — and Ctrl-d/Ctrl-u
  scroll the reading buffer half a window, claimed only inside
  that buffer with the shortcuts on, so the browser keeps its
  own Ctrl-d everywhere else;
  article, book and tutorial prose wears the colorcolumn wash on
  column 80 (gone on paper), and so does the author biography
  section of a book detail, on the same column as its review with
  the portrait painted over it; the
  home name carries the blinking block cursor (still under
  reduced motion) and every buffer ends with its modeline above
  the tildes. The modeline is a real Vim modeline, not a costume:
  Markdown has no comment syntax of its own, so it rides in an HTML
  comment and names that `commentstring`, with the inner closing
  marker escaped (`--\>`) so it cannot end the comment early, and
  every option it sets is on the `modelinestrict` whitelist and true
  of its buffer — `expandtab shiftwidth=2` from `.editorconfig`,
  `readonly` because there is nowhere to write. Article, book and
  tutorial buffers add `textwidth=84 colorcolumn=80`, the reading
  measure and wash their prose wears; every other buffer omits them
  rather than claim a column it does not draw. One shared Vim panel is the split for the
  session furniture: `:copen` lists the quickfix — the last
  search's real Pagefind results, walked with `:cnext`/`:cprev`
  (E553 past the end, E42 when empty); `:registers` lists the
  session's yanks numbered 0–9, newest first; `:terminal` opens a
  small shell (`whoami`, `neofetch`, `pwd`, `ls`, `date`, `echo`,
  `clear`, `exit`) answering from the current buffer's real data;
  `:help fjp.es` takes tags and an unknown tag answers E149,
  while the `?` dialog keeps documenting only the working keys.
  Long prose folds by heading: `zc` closes the fold at the
  reading line, `zo` opens the closed fold whose heading is
  visible before falling back to the reading line, `zM`/`zR`
  fold and unfold all, and the message line only reports real
  changes (`Fold already open` when nothing moved). The same
  folds wear a clickable foldcolumn: a `-`/`+` sign hangs in the
  frame padding at each foldable heading, flipping its fold
  through the same state the z sequences write, so the column
  and the keys can never disagree, and the heading text keeps
  its exact place. Marks are
  `:ls` (or `:buffers`) lists the open buffers read off the tab
  bar itself, `%a` on the current one and `#` on the previous
  one — the alternate tracked from the session's buffer visits,
  home/experience swaps included — and every quoted name in the
  list is a link that opens its buffer. Marks are
  session state: `ma` sets one, `'a` returns to it with its
  scroll restored, `:marks` and `:jumps` list them, and
  Ctrl-o/Ctrl-i walk the session jumplist with H/L as the
  guaranteed path. `qa` records the ex commands run while
  recording and `@a` replays them through the same ex runner.
  `:set` is real for the four options that move something here —
  `colorcolumn`, `textwidth` (stepped through the token measures
  62/76/84/92), `wrap` on code blocks and `hlsearch` — persisted
  per reader, with E518/E521/E474 answering what Vim would
  refuse and no option offered that changes nothing. `/` searches
  the buffer's reading body with Pagefind's own folding (case and
  accents), Enter and `n`/`N` walk the matches with a real count,
  `:nohlsearch` suspends the paint without forgetting the
  pattern, and arriving from a search result paints its terms
  the same way. `:let @/ = "…"` is the register itself: a text
  assigns it where it stands, and `""` erases it from the
  session, so a reload repaints nothing and `n` answers E35;
  every other `:let` — other registers, variables, expressions —
  is refused in Vim's voice (E354/E121/E15), because an
  assignment is not an expression interpreter. Git changes speak through the
  same furniture: the build writes a manifest from `git log`,
  the explorer marks a section `+` or `~` against the baseline
  stored from the last visit (a first visit only sets it), the
  signs carry their meaning as a tooltip, the statusline counts
  what is left, clicking the count — or `:GitStatus` — lists
  the files in the shared panel with the real last-change date
  of each and a link, and visiting a section clears its mark
  while the count follows without a reload. The frontmatter
  row of a detail names its last change and opens its `:diff`.
  The extras behind the panel, folds, registers, marks and
  macros load on the first gesture that needs them, never with
  the shell — a gesture being a sequence key or a pointer down on
  the buffer's own surface, which is what can precede a
  foldcolumn click, while presses on links and buttons inside
  the buffer load nothing; the session state they read is recorded eagerly
  (a copy, a search and a navigation feed the registers, the
  quickfix list and the jumplist without any gesture), the
  panel's close cross and Esc stay eager because the diff and
  the changes list open that panel from plain controls, and
  `:diff`, `:nohlsearch`, `:GitStatus` and `:let @/`
  never load the extras at all — their code already rides with
  the shell.
- **The CV chrome is deliberately its own density.** The CV is a
  printable A4 sheet wearing the editor language, not a shell page:
  its pane label and compact rail appear earlier, its sidebar
  carries technologies and education instead of the site tree, and
  print keeps the one-page rhythm. Aligning it to the shell would
  break the sheet; the shared pieces (toolbar, explorer, statusline,
  entry rows) already carry the same geometry in both.
- **Separators** are the 1px `--editor-rule` hairline. The accent
  rule marks the current entry or focus, never a section boundary.
  A list does not close itself when the next section opens with its
  own rule: one hairline between blocks, never two. Tables stay
  open on the right — row hairlines run to the measure edge with no
  closing border — while the frontmatter box keeps its fences.

### Error Handling

- Typed error classes in `src/utils/errors.ts`
- Never silently swallow — log or rethrow
- Content validation errors (`bun run validate`) must fail the build

---

## Testing

- **TDD**: tests first, then implementation. Target **100% coverage**.
- **Mandatory TDD cycle**: every change follows **RED → GREEN → REFACTOR → REGRESSION**. Demonstrate the focused test failing before the production change, then passing after the minimal fix.
- Unit tests live in `src/__tests__/`, mirroring `src/` structure.
- E2E specs in `e2e/`. Two projects in `playwright.config.ts`: `chromium` runs every spec except the visual-regression, bookshelf and dev-server-routing specs; `visual-regression` runs `visual-regression.spec.ts` and `bookshelf.spec.ts`. `dev-server-routing.spec.ts` only runs against `astro dev`, through `playwright.dev-server.config.ts` (`bun run test:e2e:dev-server`).
- There is no per-device project matrix — responsive assertions live inside individual specs that set their own viewport (for example `shell.spec.ts` at 320px and 1440px, `accessibility.spec.ts` at 375x667).
- Visual snapshots are only comparable when fonts and browser match the ones that produced them, so CI runs the `visual-regression` project in the official Playwright image pinned to the `@playwright/test` version (`mcr.microsoft.com/playwright:v1.66.1-noble`); bump the image and the package together. Regenerate snapshots in that image, never on the host, where font drift bakes into the PNGs:

  ```bash
  docker run --rm --ipc=host -v "$PWD":/work -v "$HOME/.bun/bin/bun":/usr/local/bin/bun:ro -w /work -e CI=1 \
    mcr.microsoft.com/playwright:v1.66.1-noble \
    bash -lc "bun install --frozen-lockfile && bun run build && bun x playwright test --project=visual-regression --update-snapshots"
  ```

  Look at every regenerated PNG before committing it: updating snapshots blesses the current render, broken or not. On the host the visual project may fail on font differences alone; that is expected and not a reason to update snapshots there.

- `astro:content` is mocked via `src/__mocks__/astro-content.ts` — check it before writing content-related tests.
- Test environment: `happy-dom` (configured in `vitest.config.ts`).

---

## Git

- Main branch: `master`. Feature branches: `feat/…`, `fix/…`, `refactor/…`
- Conventional commits in **English** (`feat:`, `fix:`, `refactor:`, `chore:`)
- **NEVER commit or push without explicit user approval**
- Run the full local pre-commit chain above before every commit — fix any failure immediately
- Full E2E remains required in CI via `.github/workflows/ci.yml`; it is not a local pre-commit prerequisite. Run E2E locally when the environment supports it

---

## Accessibility decisions

- **The 404 never auto-redirects.** A five-second countdown is a timing
  barrier (WCAG 2.2.1 Timing Adjustable, 3.2.5 Change on Request): it is
  too short to read the diagnostic, hear it through a screen reader or
  find and press a cancel button, and gating it on
  `prefers-reduced-motion` confuses a motion preference with a timing
  need. The buffer instead stays put and offers the `:e` link to the
  language home, plus the shell navigation and search. Do not
  reintroduce a timed redirect here.
- **One static 404 document per language.** Cloudflare Pages answers a
  missing route with the closest `404.html` walking up the directory
  tree, so the build places `es/404.html` and `en/404.html` next to the
  root fallback (`src/config/localized-404.mjs` moves Astro's
  directory-format output into place). That keeps the document static
  with the right `lang`, title and `noindex` head and no hreflang
  alternates, with no host rewrite rules and no client-side language
  swap. The E484 line names the real missing route, filled in from
  `location.pathname` because the baked path is the 404 document
  itself.

---

## Security headers

- **The CSP is enforced, and it lives in `public/_headers`** (Cloudflare
  Pages serves it verbatim). `scripts/serve-dist.ts` applies the same
  file locally — `astro preview` ignores `_headers`, so never judge the
  policy from the preview server. `e2e/security-headers.spec.ts` runs
  the key pages against the enforced policy in CI, and Lighthouse is
  served through `serve-dist` for the same reason.
- **script-src carries build-time hashes, never `'unsafe-inline'`.**
  `scripts/apply-csp-hashes.ts` collects the SHA-256 of every inline
  executable script in `dist/` and rewrites the
  `__INLINE_SCRIPT_HASHES__` placeholder in the built `_headers`. It
  is wired into `bun run build`; a bare `astro build` ships the
  placeholder, so `bun run build` is the only supported entry point
  (same caveat as the git-changes manifest). Inline event-handler
  attributes (`onclick=…`) cannot be hashed — wire behaviour with
  `addEventListener` in the component script instead (the CV print
  button is the precedent).
- **The deliberate exceptions, and why.** `'wasm-unsafe-eval'` in
  script-src: Pagefind compiles its WASM index in the browser, and
  nothing else needs it. style-src keeps `'unsafe-inline'`: Astro
  inlines per-page critical CSS and ClientRouter injects transition
  styles at runtime, so style hashes are not workable — and CSS
  injection is not a script-execution vector. frame-src names
  `https://www.youtube.com` because that is the origin the consent
  facade actually loads (the old report-only line named
  youtube-nocookie, which nothing used); img-src allows
  `i.ytimg.com` for the facade thumbnails. Umami's origin covers both
  the consent-gated script and its `/api/send` beacons.
- **No reporting endpoint is configured.** The policy ships without
  `report-to`/`report-uri` because the project has no collector;
  violations are only visible in a visitor's console and in the e2e
  spec. When an endpoint is provisioned, add the reporting directive
  so production starts reporting what escapes the tests.
- **Cloudflare Web Analytics is not loaded by the site.** If it is
  ever enabled at the account level, the edge-injected beacon needs
  `https://static.cloudflareinsights.com` in script-src and
  `https://cloudflareinsights.com` in connect-src, or it will be
  blocked by the enforced policy.
- **CI scans the full git history with gitleaks** (pinned,
  checksum-verified). `.gitleaks.toml` extends the default ruleset
  with a single allowlist for a documented false positive: a
  fabricated key printed as the anti-example in the tutorial about
  hardcoded secrets.

---

## Performance budgets

- **Long lists skip their off-screen rows.** The shelf (165 rows,
  unpaginated), the taxonomy directories (100 authors, 55 publishers
  on a page), the book stats (35 rows) and the course details (up to
  40 lessons) put `content-visibility: auto` on their row components
  (`shelf-book-row`, `taxonomy-row`, `stat-row`, `course-lesson-row`),
  with `contain-intrinsic-size` taken from the measured row heights
  (the `--row-*-block` tokens), so the scrollbar reports the full
  list from the first paint and settles on the real height once a row
  has rendered. The paginated indexes (books, publications, tutorials)
  stay out: at 12 rows a page there is nothing worth skipping. The
  home and CV entry rows stay out too — the CV is a print sheet, and
  skipped content is a print-pagination risk. Pagefind is unaffected:
  it indexes the built HTML at build time, never the rendered DOM.
  `e2e/content-visibility.spec.ts` pins the behaviour.
- **JavaScript budgets are a CI gate, not a guideline.**
  `scripts/check-js-budget.ts` measures the built `dist/` — the eager
  editor chunk, the lazy Vim extras chunk, and the worst initial page
  load (the static-import closure of a page's scripts plus its inline
  scripts, sized as node:zlib gzip) — and the CI `build` job fails
  when one is exceeded, printing the actual size and the excess. The
  numbers and their margin live in the script; raising one is a
  deliberate decision recorded there, never a drive-by edit to make a
  red job pass.

---

## Hard Rules

- No `any` types. No inline styles. No magic numbers. No duplicated logic.
- All code, comments, commits, and docs in **English**.
- Changing a URL? Update `public/_redirects`.
- Spotted something refactorable? Document it in `docs/` — propose it now.
- Failing test? Fix it. No exceptions.
