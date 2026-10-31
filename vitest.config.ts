import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    env: { DEMO_MODE: "true", NODE_ENV: "test" },
    testTimeout: 15000,
  },
});
