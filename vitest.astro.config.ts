import path from "path";

import { getViteConfig } from "astro/config";
import { defineConfig } from "vitest/config";

export default defineConfig(
  getViteConfig({
    resolve: {
      alias: {
        // `astro:content` only resolves inside an Astro build. Integration tests stub the
        // loader so taxonomy pipeline tests exercise the real generation code.
        "astro:content": path.resolve(__dirname, "./src/__mocks__/astro-content.ts"),
      },
    },
    test: {
      environment: "node",
      globals: true,
      allowOnly: false,
      include: ["src/__tests__/**/*.integration.test.ts"],
      pool: "forks",
      setupFiles: ["./src/__tests__/setup.ts"],
    },
  }),
);
