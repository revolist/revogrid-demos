import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser;
before(async () => {
  server = await preview({
    mode: 'angular',
    build: { outDir: 'dist/store-sales-angular-entry' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('standalone Angular preview opens Store Sales and opens independently', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(`${server.resolvedUrls.local[0]}previews/sales-to-target/angular/`);
    await page.getByRole('button', { name: /^Behind/ }).click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
    await page.goto(`${server.resolvedUrls.local[0]}previews/product-kpis/angular/`);
    await page.locator('revo-grid .rgCell').first().waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
  } finally {
    await page.close();
  }
});
