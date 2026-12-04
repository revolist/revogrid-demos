import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser;
before(async () => {
  server = await preview({
    mode: 'ts',
    build: { outDir: 'dist/standalone-ts-check' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('JavaScript preview opens the selected example independently', async () => {
  const page = await browser.newPage();
  try {
    for (const [id, label] of [
      ['sales-to-target', 'Store Sales vs. Targets'],
      ['product-kpis', 'Sales Performance'],
    ]) {
      await page.goto(`${server.resolvedUrls.local[0]}previews/${id}/javascript/`);
      await page.getByRole('heading', { name: label }).waitFor();
      await page.locator('revo-grid').waitFor();
      assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
    }
    await page.goto(
      `${server.resolvedUrls.local[0]}previews/product-kpis/javascript/`,
    );
    await page.getByRole('heading', { name: 'Sales Performance' }).waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
  } finally {
    await page.close();
  }
});
