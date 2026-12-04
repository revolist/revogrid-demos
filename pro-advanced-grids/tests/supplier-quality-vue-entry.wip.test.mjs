import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser;
before(async () => {
  server = await preview({
    mode: 'vue',
    build: { outDir: 'dist/supplier-quality-vue-entry' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('standalone Vue preview opens Supplier Quality and opens independently', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(`${server.resolvedUrls.local[0]}previews/supplier-quality/vue/`);
    await page
      .getByRole('button', { name: 'Open Aster Circuit Works' })
      .waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
    await page.goto(`${server.resolvedUrls.local[0]}previews/product-kpis/vue/`);
    await page.locator('revo-grid .rgCell').first().waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
  } finally {
    await page.close();
  }
});
