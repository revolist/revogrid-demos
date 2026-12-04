import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/scale-form-vue.config.ts',
    mode: 'vue',
    build: { outDir: 'dist/scale-form-vue-test' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}tests/scale-form-vue.html`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('Vue company editor validates names and computes the preview from inputs', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    const form = page.locator('form');
    await form.getByLabel('Company name').fill('Edited Company');
    await form.getByLabel('Stage').click();
    await page.getByRole('option', { name: 'Tracked', exact: true }).click();
    await form.getByLabel('Revenue FY24').fill('5');
    await form.getByLabel('Revenue FY25').fill('10');
    await form.getByLabel('EBITDA FY25').fill('2');
    assert.match(
      await form.locator('.scale-score-preview').innerText(),
      /Index score/,
    );
    await form.getByRole('button', { name: 'Save Changes' }).click();
    const draft = JSON.parse(await page.locator('output').innerText());
    assert.equal(draft.label, 'Edited Company');
    assert.equal(Number(draft.revenue25), 10);
    await form
      .getByLabel('Company name')
      .fill(
        await page.locator('[data-duplicate]').getAttribute('data-duplicate'),
      );
    await form.getByRole('button', { name: 'Save Changes' }).click();
    await form
      .getByRole('alert')
      .getByText('Another company has this name.')
      .waitFor();
  } finally {
    await page.close();
  }
});
