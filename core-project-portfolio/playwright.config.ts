import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL: 'http://127.0.0.1:4183',
    viewport: { width: 1363, height: 936 },
  },
  webServer: {
    command:
      'pnpm exec vite --mode vue --host 127.0.0.1 --port 4183 --strictPort',
    cwd: import.meta.dirname,
    url: 'http://127.0.0.1:4183',
    reuseExistingServer: !process.env.CI,
  },
});
