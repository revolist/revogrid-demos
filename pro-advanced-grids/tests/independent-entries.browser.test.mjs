import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

let server;
let browser;
before(async () => {
  server = await preview({
    mode: 'ts',
    build: { outDir: process.env.DEMO_REUSE_TEST_OUT_DIR ?? 'dist/browser-test' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});

for (const id of [
  'campaign-performance', 'product-kpis', 'sales-to-target', 'project-budget',
  'service-visits', 'category-forecast', 'job-schedule', 'supplier-quality',
  'reliability-index', 'scale-up-index', 'brand-scorecard', 'patient-cohorts',
]) {
  test(`${id} opens independently with a rendered grid`, async () => {
    const page = await browser.newPage();
    try {
      await page.goto(`${server.resolvedUrls.local[0]}previews/${id}/javascript/`);
      await page.locator('revo-grid .rgCell').first().waitFor();
      assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
    } finally {
      await page.close();
    }
  });
}
