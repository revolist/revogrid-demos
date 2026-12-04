import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
let server;
let browser;
let url;
before(async () => {
  server = await preview({
    mode: 'ts',
    build: {
      outDir: process.env.DEMO_REUSE_TEST_OUT_DIR ?? 'dist/browser-test',
    },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}previews/service-visits/javascript/`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});

test('booking status uses visible, selectable radio controls', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    await page.getByRole('button', { name: 'Book Visit', exact: true }).click();
    const confirmed = page.getByRole('radio', { name: 'Confirmed' });
    const box = await confirmed.boundingBox();
    assert.ok(box && box.width >= 12 && box.width <= 24);
    await confirmed.check();
    assert.equal(await confirmed.isChecked(), true);
  } finally {
    await page.close();
  }
});

test('selection replaces the normal toolbar until cleared', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    const panel = page.locator('.visit-selection');
    const search = page.getByRole('searchbox');
    await search.waitFor();
    assert.equal(await panel.isVisible(), false);
    await page
      .getByRole('checkbox', { name: 'Select Riverside Arts Hall' })
      .check();
    await panel.waitFor({ state: 'visible' });
    assert.equal(await search.isVisible(), false);
    await panel.getByRole('button', { name: 'Clear', exact: true }).click();
    await search.waitFor({ state: 'visible' });
    assert.equal(await panel.isVisible(), false);
  } finally {
    await page.close();
  }
});
