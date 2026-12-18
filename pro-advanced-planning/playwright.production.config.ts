import { defineConfig } from '@playwright/test';

const origin = process.env.PRODUCTION_DEMO_ORIGIN ?? 'http://127.0.0.1:4186';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/production.browser.spec.ts',
  use: { baseURL: origin, viewport: { width: 1440, height: 900 } },
  webServer: process.env.PRODUCTION_DEMO_ORIGIN
    ? undefined
    : {
        command:
          'pnpm build:vue && pnpm exec vite preview --host 127.0.0.1 --port 4186 --strictPort',
        url: `${origin}/production.html`,
        reuseExistingServer: !process.env.CI,
        timeout: 90_000,
      },
});
