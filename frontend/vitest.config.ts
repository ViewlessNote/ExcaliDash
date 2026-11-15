import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["tests/**/*.test.tsx"],
    alias: {
      "@excalimath/core": fileURLToPath(
        new URL("./tests/stubs/excalimath-core.ts", import.meta.url),
      ),
    },
  },
});
