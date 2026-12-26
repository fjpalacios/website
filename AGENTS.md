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

## Hard Rules

- No `any` types. No inline styles. No magic numbers. No duplicated logic.
- All code, comments, commits, and docs in **English**.
- Changing a URL? Update `public/_redirects`.
- Spotted something refactorable? Document it in `docs/` — propose it now.
- Failing test? Fix it. No exceptions.
