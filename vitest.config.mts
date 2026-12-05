import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
    env: { PGLITE_DIR: "memory", APP_ENV: "test" },
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      "server-only": path.resolve(process.cwd(), "tests/stubs/empty.ts"),
      "next/cache": path.resolve(process.cwd(), "tests/stubs/next-cache.ts"),
    },
  },
});
