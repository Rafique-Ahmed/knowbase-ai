import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    setupFiles: ["./src/__tests__/helpers/setupEnv.ts"],
    // All test files share one local mongod test database; run everything
    // sequentially to avoid cross-file data races.
    sequence: {
      concurrent: false,
    },
    maxWorkers: 1,
  },
});