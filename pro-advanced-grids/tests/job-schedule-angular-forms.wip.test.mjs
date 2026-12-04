import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, page;
before(async () => {
  server = await preview({
    configFile: 'tests/job-schedule-angular-forms.config.ts',
    mode: 'angular',
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage();
  page.setDefaultTimeout(3000);
  page.on('pageerror', (error) => console.error(error));
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular-forms.html`,
  );
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('Angular edit form returns a draft using shared dropdown and date controls', async () => {
  await page.getByLabel('Event').fill('Community rehearsal');
  await page.getByLabel('Venue').fill('Main Hall');
  await page.getByLabel('City').fill('Lisbon');
  await page
    .getByRole('textbox', { name: 'Due Date', exact: true })
    .fill('2026-11-20');
  await page.getByRole('combobox', { name: 'Lead' }).click();
  await page
    .getByRole('option', { name: 'Idris Bennett', exact: true })
    .click();
  await page.getByRole('button', { name: 'Add Job', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('output')?.textContent?.length,
  );
  const result = JSON.parse(await page.getByLabel('Result').textContent());
  assert.equal(result.event, 'Community rehearsal');
  assert.equal(result.lead, 'Idris Bennett');
  assert.equal(result.due, '2026-11-20');
});
test('Angular slide preview updates and returns schedule changes', async () => {
  await page.getByRole('button', { name: 'slide', exact: true }).click();
  const table = page.getByRole('table', { name: 'Crew hours across all jobs' });
  await table.waitFor();
  const before = await table.innerText();
  await page.getByRole('button', { name: 'Increase workdays' }).click();
  await page.waitForFunction(
    (previous) => document.querySelector('table')?.innerText !== previous,
    before,
  );
  assert.notEqual(await table.innerText(), before);
  await page.getByRole('button', { name: 'Slide jobs' }).click();
  await page.waitForFunction(() =>
    document.querySelector('output')?.textContent?.startsWith('['),
  );
  assert.ok(
    JSON.parse(await page.getByLabel('Result').textContent()).length > 0,
  );
});

test('Angular menu, crew-day and detail controls dispatch their actions', async () => {
  await page.getByRole('button', { name: 'menu', exact: true }).click();
  const menu = page.getByRole('menu', {
    name: 'Actions for Lantern Festival Setup',
  });
  await menu.getByRole('menuitem', { name: 'Edit Job' }).click();
  await page.waitForFunction(
    () => document.querySelector('output')?.textContent === 'edit',
  );
  assert.equal(await page.getByLabel('Result').textContent(), 'edit');
  await page.getByRole('button', { name: 'day', exact: true }).click();
  await page.getByLabel('Crew hours').fill('6');
  await page.getByRole('button', { name: 'Add crew day', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('output')?.textContent === '6',
  );
  assert.equal(await page.getByLabel('Result').textContent(), '6');
  await page.getByRole('button', { name: 'details', exact: true }).click();
  await page.getByText('Job details', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Edit Job', exact: true }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('output')?.textContent ===
      'Lantern Festival Setup',
  );
  assert.equal(
    await page.getByLabel('Result').textContent(),
    'Lantern Festival Setup',
  );
});
