import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/visit-site-details-vue.config.ts',
    mode: 'vue',
    build: { outDir: 'dist/visit-site-details-vue-test' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = server.resolvedUrls.local[0] + 'tests/visit-site-details-vue.html';
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('site details show the live service plan and activity history', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    await page.getByText('Service Cycles').waitFor();
    await page
      .getByRole('button', { name: /Air Handling/ })
      .first()
      .waitFor();
    await page.getByRole('tab', { name: /History/ }).click();
    await page.getByText('Site details edited').waitFor();
    await page.getByRole('button', { name: 'Export CSV' }).waitFor();
    assert.ok((await page.locator('.visit-kitchen-history__row').count()) >= 2);
  } finally {
    await page.close();
  }
});
