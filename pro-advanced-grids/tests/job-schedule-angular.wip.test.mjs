import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
let server, browser, page;
before(async () => {
  server = await preview({
    configFile: 'tests/job-schedule-angular.config.ts',
    mode: 'angular',
    preview: { host: '127.0.0.1', port: 0 },
  });
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(4000);
  page.on('pageerror', (error) => console.error('PAGE ERROR', error));
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('native Angular schedule mounts, filters, navigates and adds a crew day', async () => {
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .waitFor();
  await page.getByRole('button', { name: 'Later week' }).click();
  await page.waitForFunction(
    async () =>
      (await document.querySelector('revo-grid').getColumns()).find(
        (c) => c.dateSlot,
      )?.dateSlot.date === '2026-10-26',
  );
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await page.getByRole('searchbox').fill('Storytelling Audio');
  await page.getByRole('button', { name: 'Open Storytelling Audio' }).waitFor();
  assert.equal(
    await page
      .getByRole('button', { name: 'Open Lantern Festival Setup' })
      .count(),
    0,
  );
  await page.getByRole('searchbox').fill('Lantern Festival Setup');
  await page
    .getByRole('button', {
      name: 'Add crew day, Lantern Festival Setup, Oct 27',
    })
    .click();
  await page.getByLabel('Crew hours').fill('6');
  await page.getByRole('button', { name: 'Add crew day', exact: true }).click();
  await page
    .getByRole('button', {
      name: /Lantern Festival Setup, Oct 27, planned, 6h/,
    })
    .waitFor();
});
test('native Angular can slide a selected job and undo', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('checkbox', { name: 'Select Lantern Festival Setup' })
    .check();
  await page
    .getByRole('toolbar', { name: 'Selected jobs' })
    .getByText(/1 job selected/)
    .waitFor();
  const before = await page
    .locator('revo-grid')
    .first()
    .evaluate((grid) =>
      structuredClone(
        grid.source.find((row) => row.label === 'Lantern Festival Setup').days,
      ),
    );
  await page.getByRole('button', { name: 'Slide', exact: true }).click();
  await page
    .getByRole('table', { name: 'Crew hours across all jobs' })
    .waitFor();
  await page.getByRole('button', { name: 'Slide jobs' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  assert.equal(await page.getByRole('button', { name: 'Undo' }).count(), 0);
  await page.waitForFunction(
    (expected) =>
      JSON.stringify(
        document
          .querySelector('revo-grid')
          .source.find((row) => row.label === 'Lantern Festival Setup').days,
      ) === JSON.stringify(expected),
    before,
  );
  const restored = await page
    .locator('revo-grid')
    .first()
    .evaluate((grid) =>
      structuredClone(
        grid.source.find((row) => row.label === 'Lantern Festival Setup').days,
      ),
    );
  assert.deepEqual(restored, before);
});

test('dialog closes with Escape and returns keyboard focus', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  const add = page.getByRole('button', { name: 'Add Job', exact: true });
  await add.focus();
  await add.click();
  await page.getByRole('dialog', { name: 'Add Job' }).waitFor();
  assert.equal(
    await page.evaluate(() => document.activeElement?.closest('dialog')?.open),
    true,
  );
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(
    await add.evaluate((node) => document.activeElement === node),
    true,
  );
});

test('row actions open anchored menu and transition to crew-day editor', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('button', { name: 'Actions for Lantern Festival Setup' })
    .click();
  const menu = page.getByRole('menu', {
    name: 'Actions for Lantern Festival Setup',
  });
  await menu.getByRole('menuitem', { name: 'Add Crew Day' }).waitFor();
  assert.equal(await menu.getByRole('menuitem').count(), 6);
  await menu.getByRole('menuitem', { name: 'Add Crew Day' }).click();
  await page.getByLabel('Crew hours').waitFor();
  await page.getByLabel('Crew hours').fill('7');
  await page.getByRole('button', { name: /^(?:Add|Update) crew day$/ }).click();
  await page.getByLabel('Crew hours').waitFor({ state: 'hidden' });
});

test('mobile schedule stays within the viewport and opens its job form', async () => {
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  try {
    await mobile.goto(
      `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
    );
    await mobile
      .getByRole('button', { name: 'Open Lantern Festival Setup' })
      .waitFor();
    assert.equal(
      await mobile.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await mobile.getByRole('button', { name: 'Add Job', exact: true }).click();
    await mobile
      .getByRole('dialog', { name: 'Add Job' })
      .getByText('Crew days are planned from the job type.')
      .waitFor();
  } finally {
    await mobile.close();
  }
});

test('new jobs retain edited contact and due date details', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page.getByRole('button', { name: 'Add Job', exact: true }).click();
  let form = page.getByRole('dialog', { name: 'Add Job' });
  await form.getByLabel('Event').fill('Unique Lighthouse Celebration');
  await form.getByLabel('Phone').fill('12345');
  await form.getByLabel('Venue').fill('Main Hall');
  await form.getByLabel('City').fill('Lisbon');
  await form
    .getByRole('textbox', { name: 'Due Date', exact: true })
    .fill('2026-11-20');
  await form.getByRole('button', { name: 'Add Job' }).click();
  await page.getByRole('searchbox').fill('Unique Lighthouse Celebration');
  await page.waitForFunction(() => {
    const rows = document.querySelector('revo-grid')?.source;
    return (
      rows?.length === 1 &&
      rows[0].label === 'Unique Lighthouse Celebration Lighting'
    );
  });
  const action = page.getByRole('button', {
    name: 'Actions for Unique Lighthouse Celebration Lighting',
  });
  await action.scrollIntoViewIfNeeded();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await action.click();
  await page
    .getByRole('menuitem', { name: 'Edit Job' })
    .click({ timeout: 5000 });
  form = page.getByRole('dialog', { name: 'Edit Job' });
  assert.equal(await form.getByLabel('Phone').inputValue(), '12345');
  assert.equal(await form.getByLabel('City').inputValue(), 'Lisbon');
  assert.equal(
    await form
      .getByRole('textbox', { name: 'Due Date', exact: true })
      .inputValue(),
    '2026-11-20',
  );
});

test('bulk deletion includes selected jobs on different pages and can be undone', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('checkbox', { name: 'Select Lantern Festival Setup' })
    .check();
  await page
    .locator('.rv-pagination-panel')
    .getByRole('button', { name: 'Page 2', exact: true })
    .click();
  await page
    .getByRole('checkbox', { name: 'Select Craft Fair Lighting' })
    .check();
  const bar = page.getByRole('toolbar', { name: 'Selected jobs' });
  await bar.getByText(/2 jobs selected/).waitFor();
  await bar.getByRole('button', { name: 'Delete' }).click();
  await page.locator('.rv-toast').getByText('2 jobs deleted.').waitFor();
  await page.getByRole('button', { name: 'Undo' }).click();
  await page
    .locator('.rv-pagination-panel')
    .getByRole('button', { name: 'Page 1', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .waitFor();
  await page
    .locator('.rv-pagination-panel')
    .getByRole('button', { name: 'Page 2', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Open Craft Fair Lighting' })
    .waitFor();
});

test('row menu supports keyboard navigation and Escape', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  const trigger = page.getByRole('button', {
    name: 'Actions for Lantern Festival Setup',
  });
  await trigger.click();
  const menu = page.getByRole('menu', {
    name: 'Actions for Lantern Festival Setup',
  });
  const first = menu.getByRole('menuitem', { name: 'Add Crew Day' });
  await first.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(
    await menu
      .getByRole('menuitem', { name: 'Slide Schedule' })
      .evaluate((node) => document.activeElement === node),
    true,
  );
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  assert.equal(
    await trigger.evaluate((node) => document.activeElement === node),
    true,
  );
});

test('shared type filter narrows the job rows', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page.getByRole('combobox', { name: 'Job type' }).click();
  await page.getByRole('option', { name: 'Lighting', exact: true }).click();
  await page
    .getByRole('button', { name: 'Open Craft Fair Lighting' })
    .waitFor();
  const rows = await page
    .locator('revo-grid')
    .first()
    .evaluate((grid) => grid.source);
  assert.ok(rows.length > 0);
  assert.ok(rows.every((row) => row.type === 'Lighting'));
});

test('shared date picker opens inside the job form and cancel discards the draft', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page.getByRole('button', { name: 'Add Job', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add Job' });
  await form.getByLabel('Event').fill('Unsaved rehearsal');
  await form.getByRole('button', { name: 'Choose Due Date' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose Due Date' });
  await picker.waitFor();
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'hidden' });
  await form.getByRole('button', { name: 'Cancel' }).click();
  await form.waitFor({ state: 'hidden' });
  await page.getByRole('searchbox').fill('Unsaved rehearsal');
  await page.waitForFunction(
    () => document.querySelector('revo-grid')?.source.length === 0,
  );
});

test('crew load and job details show current assignments and open editing', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page.getByRole('button', { name: 'Open Crew Load' }).click();
  const crew = page.getByRole('dialog', { name: 'Crew Load' });
  await crew.getByText('Maeve Chen', { exact: true }).waitFor();
  await crew.getByRole('button', { name: 'Close', exact: true }).last().click();
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .click();
  const detail = page.getByRole('dialog', { name: 'Lantern Festival Setup' });
  await detail.getByText('Job details', { exact: true }).waitFor();
  await detail.getByRole('button', { name: 'Edit Job' }).click();
  await page
    .getByRole('dialog', { name: 'Edit Job' })
    .getByLabel('Event')
    .waitFor();
});

test('editing crew hours preserves the delivery details', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('button', {
      name: /Film Weekend Lighting, Oct 28, delivery, Projection lighting/,
    })
    .click();
  await page.getByLabel('Crew hours').fill('3');
  await page
    .getByRole('button', { name: 'Update crew day', exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document
        .querySelector('revo-grid')
        ?.source.find((row) => row.label === 'Film Weekend Lighting')?.days[16]
        ?.hours === 3,
  );
  const job = await page
    .locator('revo-grid')
    .first()
    .evaluate((grid) =>
      grid.source.find((row) => row.label === 'Film Weekend Lighting'),
    );
  assert.deepEqual(job.days[16], {
    kind: 'delivery',
    note: 'Projection lighting',
    hours: 3,
  });
});

test('editing an existing job preserves its due date when untouched', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .click();
  const detail = page.getByRole('dialog', { name: 'Lantern Festival Setup' });
  assert.match(await detail.innerText(), /Due date\s+Nov 12/);
  await detail.getByRole('button', { name: 'Edit Job' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Job' });
  assert.equal(
    await edit
      .getByRole('textbox', { name: 'Due Date', exact: true })
      .inputValue(),
    '',
  );
  await edit.getByRole('button', { name: 'Save', exact: true }).click();
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .click();
  assert.match(await detail.innerText(), /Due date\s+Nov 12/);
});

test('unmount closes an open popover and the view can remount', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('button', { name: 'Actions for Lantern Festival Setup' })
    .click();
  const menu = page.getByRole('menu', {
    name: 'Actions for Lantern Festival Setup',
  });
  await menu.waitFor();
  await page.evaluate(() => window.unmountJobSchedule());
  await menu.waitFor({ state: 'detached' });
  assert.equal(await page.locator('revo-grid').count(), 0);
  await page.evaluate(() => window.remountJobSchedule());
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .waitFor();
});

test('column controls follow host theme changes', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page
    .getByRole('button', { name: 'Open Lantern Festival Setup' })
    .waitFor();
  await page.evaluate(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.dataset.theme = 'dark';
  });
  await page.waitForFunction(
    () => document.querySelector('revo-grid')?.columnDialog?.theme === 'dark',
  );
  await page.getByRole('button', { name: 'Columns', exact: true }).click();
  await page.getByRole('dialog', { name: 'Visible columns' }).waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.dataset.theme = 'light';
  });
  await page.waitForFunction(
    () => document.querySelector('revo-grid')?.columnDialog?.theme === 'light',
  );
});

test('lead picker shows shared portraits and assigns the selected crew member', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page.getByRole('button', { name: 'Add Job', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add Job' });
  await form.getByLabel('Event').fill('Unique Observatory Event');
  await form.getByLabel('Venue').fill('North Hall');
  await form.getByLabel('City').fill('Lisbon');
  const lead = form.getByRole('combobox', { name: 'Lead' });
  assert.match(await lead.locator('img').getAttribute('src'), /portrait-/);
  await lead.click();
  const option = page.getByRole('option', {
    name: 'Idris Bennett',
    exact: true,
  });
  assert.match(await option.locator('img').getAttribute('src'), /portrait-/);
  await option.click();
  await form.getByRole('button', { name: 'Add Job' }).click();
  await page.getByRole('searchbox').fill('Unique Observatory Event');
  await page.waitForFunction(() =>
    document
      .querySelector('revo-grid')
      ?.source.some((row) => row.label === 'Unique Observatory Event Lighting'),
  );
  const row = await page
    .locator('revo-grid')
    .evaluate((grid) =>
      grid.source.find(
        (item) => item.label === 'Unique Observatory Event Lighting',
      ),
    );
  assert.equal(row.lead, 'Idris Bennett');
});

test('column chooser hides and restores the Finish column', async () => {
  await page.goto(
    `${server.resolvedUrls.local[0]}tests/job-schedule-angular.html`,
  );
  await page.getByRole('button', { name: 'Columns', exact: true }).click();
  const chooser = page.getByRole('dialog', { name: 'Visible columns' });
  await chooser.getByRole('searchbox').fill('Finish');
  const finish = chooser.getByRole('checkbox', {
    name: 'Show Finish',
    exact: true,
  });
  await finish.uncheck();
  await page.waitForFunction(() =>
    document.querySelector('revo-grid')?.hideColumns?.includes('finish'),
  );
  await finish.check();
  await page.waitForFunction(
    () => !document.querySelector('revo-grid')?.hideColumns?.includes('finish'),
  );
});
