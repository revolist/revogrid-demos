import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, page;
before(async () => {
  server = await preview({
    configFile: 'tests/supplier-quality-angular-surfaces.config.ts',
    mode: 'angular',
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage();
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/supplier-quality-angular-surfaces.html`,
  );
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('supplier form preserves tier defaults and returns edited values', async () => {
  await page.getByLabel('Name').fill('Example supplier');
  await page.getByRole('combobox', { name: 'Buyer' }).click();
  await page.getByRole('option', { name: 'Rafael Costa', exact: true }).click();
  await page.getByRole('button', { name: 'Create Supplier' }).click();
  await page.waitForFunction(() =>
    document.querySelector('output')?.textContent?.startsWith('{'),
  );
  const draft = JSON.parse(await page.getByLabel('Result').textContent());
  assert.deepEqual(draft, {
    name: 'Example supplier',
    division: 'Packaging',
    tier: 'Core',
    status: 'Onboarding',
    buyer: 'Rafael Costa',
  });
});

test('supplier details show period data, charts, and action events', async () => {
  await page.getByRole('button', { name: 'details', exact: true }).click();
  await page.getByRole('heading', { name: 'Aster Circuit Works' }).waitFor();
  await page.getByText('Last 3 months · 9 inspected').waitFor();
  assert.ok(
    (await page
      .getByRole('table', { name: 'Inspected lots' })
      .locator('tbody tr')
      .count()) > 0,
  );
  await page.getByRole('button', { name: 'Edit supplier' }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('output')?.textContent === 'Aster Circuit Works',
  );
  assert.equal(
    await page.getByLabel('Result').textContent(),
    'Aster Circuit Works',
  );
  await page.getByRole('button', { name: 'form', exact: true }).click();
  await page.getByRole('heading', { name: 'New Supplier' }).waitFor();
});
