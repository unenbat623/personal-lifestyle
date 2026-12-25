import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts: the API tests need neither vinext nor workerd.
export default defineConfig({ test: { include: ["test/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 30_000 } });
