import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/visit-booking-form-vue.config.ts',
    mode: 'vue',
    build: { outDir: 'dist/visit-booking-form-vue-test' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = server.resolvedUrls.local[0] + 'tests/visit-booking-form-vue.html';
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('booking editor suggests a qualified technician and saves the selected date', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    const form = page.locator('form');
    await form.getByText('Only crews certified for water quality').waitFor();
    assert.match(await form.getByRole('status').innerText(), /available/);
    await form.getByRole('button', { name: 'Book Visit' }).click();
    const result = JSON.parse(await page.locator('output').innerText());
    assert.equal(result.kitchen, 0);
    assert.equal(result.service, 'water');
    assert.equal(result.day, 20);
    assert.ok(['Samir Shah', 'Mara Ellis'].includes(result.crew));
  } finally {
    await page.close();
  }
});
