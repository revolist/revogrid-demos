import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
const framework = process.env.STORE_FRAMEWORK || 'vue';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: `tests/store-sales-${framework}.config.ts`,
    mode: framework,
    build: {
      outDir:
        framework === 'angular'
          ? 'dist/store-sales-angular'
          : `dist/store-sales-${framework}-test`,
    },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}tests/store-sales-${framework}.html`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test(`${framework} rejects duplicate names and supports delete undo`, async () => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  try {
    await page.goto(url);
    await page.getByRole('button', { name: /^Behind/ }).click();
    await page.getByRole('button', { name: 'Add Store' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Store name').fill('  denver union station  ');
    await dialog.getByRole('button', { name: 'Create Store' }).click();
    await dialog
      .getByRole('alert')
      .getByText('Another store has this name.')
      .waitFor();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .click();
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText('Denver Union Station deleted.').first().waitFor();
    await page
      .getByRole('button', { name: 'Undo', exact: true })
      .last()
      .click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .waitFor();
    assert.equal(await dialog.isVisible(), false);
  } finally {
    await page.close();
  }
});
