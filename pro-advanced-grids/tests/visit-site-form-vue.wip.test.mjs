import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/visit-site-form-vue.config.ts',
    mode: 'vue',
    build: { outDir: 'dist/visit-site-form-vue-test' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = server.resolvedUrls.local[0] + 'tests/visit-site-form-vue.html';
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('site editor validates duplicate names and saves the chosen services', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    const form = page.locator('form');
    await form.getByLabel('Site name').fill('Harbor Learning Centre');
    await form.getByLabel('Address').fill('12 Test Street');
    await form.getByRole('combobox', { name: 'Area Manager' }).click();
    await page.getByRole('option', { name: 'Inez Ward' }).click();
    await form.getByRole('button', { name: 'Add Site' }).click();
    await form
      .getByRole('alert')
      .getByText('Another site already has this name.')
      .waitFor();
    await form.getByLabel('Site name').fill('New Site');
    await form.getByRole('checkbox', { name: 'Air Handling' }).uncheck();
    await form.getByRole('button', { name: 'Add Site' }).click();
    const result = JSON.parse(await page.locator('output').innerText());
    assert.equal(result.label, 'New Site');
    assert.equal(result.manager, 'Inez Ward');
    assert.ok(!result.services.includes('air'));
  } finally {
    await page.close();
  }
});
