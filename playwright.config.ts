import { defineConfig } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PORT}`, locale: "ru-RU" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "phone", use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/kk`,
    timeout: 240_000,
    // In-memory store and canned AI answers: no keys and no network.
    env: { AI_PROVIDER: "mock", NEXT_PUBLIC_SUPABASE_URL: "", DAILY_ANALYSIS_LIMIT: "2", MONTHLY_TOTAL_LIMIT: "1000" },
  },
});
