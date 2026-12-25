import { defineConfig } from "vitest/config";

// Kept separate from vite.config.ts so the Rails plugin isn't loaded for unit tests.
export default defineConfig({
  test: {
    include: ["app/frontend/**/*.test.ts", "script/pali/**/*.test.ts"],
    environment: "node",
  },
});
