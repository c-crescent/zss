import { defineConfig, devices } from '@playwright/test';

// E2E tests run against their own short-lived server on a separate port, so
// they never reuse, collide with, or stop the developer's `npm run dev` (5173).
const PORT = 5174;

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // --bypass-lock: run alongside the developer's own dev server (Vite 8 refuses otherwise).
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
