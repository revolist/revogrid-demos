import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: 'http://127.0.0.1:4184' },
  webServer: {
    command: 'pnpm exec vite --host 127.0.0.1 --port 4184 --strictPort',
    cwd: import.meta.dirname,
    url: 'http://127.0.0.1:4184/previews/campaign-performance/javascript/',
    reuseExistingServer: !process.env.CI,
  },
});
