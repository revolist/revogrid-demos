import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser;
before(async () => {
  server = await preview({
    mode: 'angular',
    build: { outDir: 'dist/campaign-angular-entry' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});

test('Angular campaign grid initializes on mobile', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(
      `${server.resolvedUrls.local[0]}previews/campaign-performance/angular/`,
    );
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor({ timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

for (const example of ['brand-scorecard', 'scale-up-index']) {
  test(`mobile ${example} projection is stable after clearing search`, async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    try {
      await page.goto(`${server.resolvedUrls.local[0]}previews/${example}/angular/`);
      await page.locator('revo-grid .rgRow').first().waitFor();
      const grid = page.locator('revo-grid').first();
      const labels = () =>
        grid.evaluate(async (element) =>
          (await element.getVisibleSource()).map((row) => row.label),
        );
      const initial = await labels();
      const search = page.getByRole('searchbox').first();
      await search.fill('zzmissingzz');
      await page.waitForFunction(
        () => document.querySelector('revo-grid').source.length === 0,
      );
      await search.fill('');
      await page.waitForFunction(
        (count) => document.querySelector('revo-grid').source.length === count,
        initial.length,
      );
      assert.deepEqual(await labels(), initial);
    } finally {
      await page.close();
    }
  });
}

for (const example of ['brand-scorecard', 'scale-up-index']) {
  test(`mobile ${example} projection updates when viewport changes`, async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    try {
      await page.goto(`${server.resolvedUrls.local[0]}previews/${example}/angular/`);
      await page.locator('revo-grid .rgRow').first().waitFor();
      const grid = page.locator('revo-grid').first();
      const size = () =>
        grid.evaluate(
          async (element) => (await element.getVisibleSource()).length,
        );
      const mobile = await size();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForFunction(
        (count) => document.querySelector('revo-grid').source.length !== count,
        mobile,
        { timeout: 5000 },
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(
        (count) => document.querySelector('revo-grid').source.length === count,
        mobile,
        { timeout: 5000 },
      );
    } finally {
      await page.close();
    }
  });
}
