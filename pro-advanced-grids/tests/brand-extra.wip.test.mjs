import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
const framework = process.env.BRAND_FRAMEWORK || 'vue';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: `tests/brand-${framework}.config.ts`,
    mode: framework,
    build: {
      outDir:
        framework === 'angular'
          ? 'dist/brand-angular'
          : `dist/brand-${framework}-test`,
    },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}tests/brand-${framework}.html`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test(`${framework} rejects duplicate brands and supports remove undo`, async () => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  try {
    await page.goto(url);
    await page.getByRole('button', { name: 'Add Brand' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Brand name').fill('  wildhaven  ');
    await dialog.getByRole('button', { name: 'Create Brand' }).click();
    await dialog
      .getByRole('alert')
      .getByText('Another brand has this name.')
      .waitFor();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Open Wildhaven' }).click();
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText('Wildhaven deleted.').first().waitFor();
    await page
      .getByRole('button', { name: 'Undo', exact: true })
      .last()
      .click();
    await page.getByRole('button', { name: 'Open Wildhaven' }).waitFor();
    assert.equal(await dialog.isVisible(), false);
  } finally {
    await page.close();
  }
});
