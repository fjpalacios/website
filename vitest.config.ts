import path from "path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    allowOnly: false,
    environment: "happy-dom",
    pool: "forks",
    setupFiles: ["./src/__tests__/setup.ts"],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      // A killed mutation run can leave its sandbox behind; its copied
      // tests are Stryker's to run, never the suite's.
      "**/.stryker-tmp/**",
      "**/e2e/**",
      "**/*.config.*",
      // Astro-rendered and pipeline integration tests run under vitest.astro.config.ts.
      "**/*.integration.test.ts",
    ],
    coverage: {
      provider: "istanbul",
      reporter: ["text", "html", "lcov"],
      // Full denominator for TypeScript modules: every one counts, tested
      // or not, so the percentage cannot flatter by excluding the hard
      // parts. Astro components stay out because the Istanbul transform
      // cannot parse uncovered .astro files; integration and e2e cover
      // them. No hard gate; the number is a signal, not a target.
      include: ["src/**/*.ts"],
      exclude: ["**/*.d.ts", "**/__tests__/**", "**/__mocks__/**", "src/content/**"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@components": path.resolve(__dirname, "./src/components"),
      "@layouts": path.resolve(__dirname, "./src/layouts"),
      "@content": path.resolve(__dirname, "./src/content"),
      "@locales": path.resolve(__dirname, "./src/locales"),
      "@types": path.resolve(__dirname, "./src/types"),
      "@styles": path.resolve(__dirname, "./src/styles"),
      "@scripts": path.resolve(__dirname, "./src/scripts"),
      "@utils": path.resolve(__dirname, "./src/utils"),
      "@config": path.resolve(__dirname, "./src/config"),
      "astro:content": path.resolve(__dirname, "./src/__mocks__/astro-content.ts"),
    },
    extensions: [".mjs", ".js", ".ts", ".jsx", ".tsx", ".json"],
  },
  define: {
    "import.meta.env.DEV": true,
  },
});
