import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { preview } from 'vite';
import { chromium } from 'playwright';
const framework = process.env.PRODUCT_FRAMEWORK || 'ts';
let server, browser, url;
before(async () => {
  const angular = framework === 'angular';
  const fixture = framework !== 'ts';
  server = await preview({
    ...(fixture ? { configFile: `tests/product-${framework}.config.ts` } : {}),
    mode: framework,
    build: {
      outDir:
        framework === 'ts'
          ? 'dist/product-check'
          : angular
            ? 'dist/product-angular'
            : `dist/product-${framework}-test`,
    },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}${fixture ? `tests/product-${framework}.html#product-kpis` : 'previews/product-kpis/javascript/'}`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test(`${framework} exports selected product data as CSV`, async () => {
  const page = await browser.newPage({ acceptDownloads: true });
  try {
    await page.goto(url);
    await page
      .getByRole('checkbox', { name: 'Select Alder Summit Boot' })
      .click();
    const bar = page.getByRole('toolbar', { name: 'Selected products' });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      bar.getByRole('button', { name: 'Export' }).click(),
    ]);
    assert.equal(download.suggestedFilename(), 'selected-products.csv');
    const csv = await readFile(await download.path(), 'utf8');
    assert.match(csv, /^"Product","SKU","Department","Decision"\r?\n/);
    assert.match(csv, /"Alder Summit Boot"/);
  } finally {
    await page.close();
  }
});
