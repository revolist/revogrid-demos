import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/product-react-surfaces.config.ts',
    mode: 'react',
    build: { outDir: 'dist/product-react-surfaces-test' },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}tests/product-react-surfaces.html`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('product editor validates names and emits normalized editable costs', async () => {
  const page = await browser.newPage();
  try {
    page.setDefaultTimeout(5000);
    await page.goto(url);
    const form = page.locator('form');
    await form.getByLabel('Product name').fill('Edited Product');
    const cost = form.getByRole('spinbutton', {
      name: 'Landed Cost',
      exact: true,
    });
    const before = Number(await cost.inputValue());
    await form.getByRole('button', { name: 'Increase Landed Cost' }).click();
    assert.equal(Number(await cost.inputValue()), before + 1);
    await cost.fill('50');
    await form.getByRole('button', { name: 'Save Changes' }).click();
    const draft = JSON.parse(await page.locator('output').innerText());
    assert.equal(draft.label, 'Edited Product');
    assert.equal(draft.landed, 0.5);
    await form.getByLabel('Product name').fill('Fernbank Walking Boot');
    await form.getByRole('button', { name: 'Save Changes' }).click();
    await form.getByRole('alert').waitFor();
  } finally {
    await page.close();
  }
});
test('target preview updates and restores shared defaults', async () => {
  const page = await browser.newPage();
  try {
    page.setDefaultTimeout(5000);
    await page.goto(url);
    const target = page.getByRole('combobox', { name: 'Weekly sales target' });
    await target.click();
    await page.getByRole('option', { name: '$30K / wk', exact: true }).click();
    await page.getByRole('button', { name: 'Apply targets' }).click();
    assert.equal(
      JSON.parse(await page.locator('output').innerText()).weeklySalesTarget,
      30000,
    );
    await page.getByRole('button', { name: 'Restore defaults' }).click();
    await page.getByRole('button', { name: 'Apply targets' }).click();
    assert.equal(
      JSON.parse(await page.locator('output').innerText()).weeklySalesTarget,
      20000,
    );
  } finally {
    await page.close();
  }
});
