import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser;
before(async () => {
  server = await preview({
    mode: 'react',
    build: { outDir: 'dist/patient-access-react-entry' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('standalone React preview opens Patient Access and opens independently', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(`${server.resolvedUrls.local[0]}previews/patient-cohorts/react/`);
    await page.getByRole('button', { name: 'Collapse Clinical Fit' }).waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
    await page.getByRole('tab', { name: 'Hold risk' }).click();
    assert.equal(
      await page
        .getByRole('tab', { name: 'Hold risk' })
        .getAttribute('aria-selected'),
      'true',
    );
    await page.goto(`${server.resolvedUrls.local[0]}previews/product-kpis/react/`);
    await page.locator('revo-grid .rgCell').first().waitFor();
    assert.equal(await page.locator('.advanced-grid-gallery').count(), 0);
  } finally {
    await page.close();
  }
});
