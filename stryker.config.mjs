// @ts-check
/**
 * Known equivalent mutants, left alive on purpose: in
 * editorSettings, relaxing the `equals > 0` guard or the suffix
 * length check changes nothing, because an argument starting with
 * `=` or a bare `?`/`!` reaches the same E518 / empty completions
 * either way; in editorVim, dropping the multi-word guard in the
 * completions, the first-element self-comparison in commonPrefix,
 * `some` for `every` over the one-alias section lists, and the
 * single-argument ternary in :e are all unobservable for the same
 * reason — the joined or compared value already decides the
 * outcome. The suite pins the observable behaviour; these have none.
 *
 * Mutation testing for the editor's pure modules: the ex command
 * parser, :set, the session state, the git-changes derivation and
 * the bufferline state. These are the modules whose tests must prove
 * behaviour, not just execute lines, so they are the ones Stryker
 * grades. DOM bindings in the same files stay in the denominator;
 * the report separates covered from no-coverage mutants so the pure
 * logic's score is readable on its own.
 *
 * Run with `bun run test:mutation`. Thresholds document the baseline
 * the suite reached when the gate was introduced; `break` stays null
 * on purpose — the score is a signal that starts conversations, not
 * a wall (see the test-master skill).
 *
 * @type {import("@stryker-mutator/api/core").PartialStrykerOptions}
 */
export default {
  testRunner: "vitest",
  vitest: {
    configFile: "vitest.config.ts",
  },
  mutate: [
    "src/scripts/editorVim.ts",
    "src/scripts/editorSettings.ts",
    "src/scripts/editorSession.ts",
    "src/scripts/gitChanges.ts",
    "src/scripts/bufferline.ts",
  ],
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  thresholds: { high: 80, low: 60, break: null },
  ignorePatterns: ["odd", "wordpress-extracted", "cv-output", "dist", "coverage", "playwright-report", "test-results"],
};
