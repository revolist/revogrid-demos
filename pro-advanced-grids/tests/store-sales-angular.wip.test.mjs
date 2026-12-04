import { chooseSelect, selectValue } from './select-helper.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/store-sales-angular.config.ts',
    mode: 'angular',
    build: {
      outDir: 'dist/store-sales-angular',
    },
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  url = `${server.resolvedUrls.local[0]}tests/store-sales-angular.html#sales-to-target`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server)
    await new Promise((resolve, reject) =>
      server.httpServer.close((error) => (error ? reject(error) : resolve())),
    );
});

test('sales regional navigation reports filtered attainment and expands the chosen region', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    const navigation = page.getByRole('combobox', { name: 'Jump to region' });
    await navigation.waitFor();
    await navigation.click();
    await page.getByRole('option', { name: /EMEA · \d+% of target/ }).click();
    assert.equal(await selectValue(navigation), 'EMEA');
    const rows = await page
      .locator('revo-grid')
      .evaluate((grid) => grid.getVisibleSource());
    assert.ok(rows.some((row) => row.regionLabel === 'EMEA' && !row.group));
    const firstStore = rows.find(
      (row) => row.regionLabel === 'EMEA' && row.store,
    );
    assert.ok(firstStore);
    const store = page.getByRole('button', {
      name: `Open ${firstStore.label}`,
    });
    await store.waitFor({ state: 'visible', timeout: 5000 });
    const withinGrid = await store.evaluate((element) => {
      const row = element.getBoundingClientRect();
      const grid = element.closest('revo-grid').getBoundingClientRect();
      return row.top >= grid.top && row.bottom <= grid.bottom;
    });
    assert.equal(
      withinGrid,
      true,
      'Selected region should be visible in the grid viewport',
    );
    await page.getByRole('button', { name: /^Behind/ }).click();
    await navigation.click();
    await page.getByRole('option', { name: /APAC · \d+% of target/ }).click();
    await page.waitForFunction(el => el.getAttribute('data-value') === 'APAC', await navigation.elementHandle());
    assert.equal(await selectValue(navigation), 'APAC');
    const allRows = await page
      .locator('revo-grid')
      .evaluate((grid) => grid.getVisibleSource());
    const apac = allRows.find((row) => row.regionLabel === 'APAC' && row.store);
    assert.ok(apac);
    const target = page.getByRole('button', { name: `Open ${apac.label}` });
    await target.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(
      await target.evaluate((element) => {
        const row = element.getBoundingClientRect();
        const grid = element.closest('revo-grid').getBoundingClientRect();
        return row.top >= grid.top && row.bottom <= grid.bottom;
      }),
      true,
      'The selected region should be visible after scrolling',
    );
    await page.getByRole('button', { name: 'Toggle all regions' }).click();
    await navigation.click();
    await page.getByRole('option', { name: /APAC · \d+% of target/ }).click();
    await target.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(
      await target.evaluate((element) => {
        const row = element.getBoundingClientRect();
        const grid = element.closest('revo-grid').getBoundingClientRect();
        return row.top >= grid.top && row.bottom <= grid.bottom;
      }),
      true,
      'A collapsed region should expand and scroll into view',
    );
  } finally {
    await page.close();
  }
});

test('sales insight follows the status switch', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    const tools = page.locator('.sales-status-tools');
    const switcher = tools.locator('.rv-segmented-switch');
    const insight = tools.locator(':scope > span');
    await switcher.waitFor();
    const box = await switcher.boundingBox();
    assert.ok(box.x + box.width <= (await insight.boundingBox()).x);
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
  } finally {
    await page.close();
  }
});

test('sales comparison filter identifies stores without current sales or plans', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: /No comparison 2/ }).click();
    await page.getByText('• Refit · No sales').waitFor();
    await page.getByText('• Pre-opening · No sales').waitFor();
    const stores = await page
      .locator('revo-grid.workbench-grid')
      .evaluate((grid) => grid.getVisibleSource());
    assert.deepEqual(
      stores
        .filter((row) => row.store)
        .map((row) => row.label)
        .sort(),
      ['Adelaide Norwood', 'Nantes Bouffay'],
    );
    assert.ok(
      stores.filter((row) => row.store).every((row) => row.ratio0 === null),
    );
    const preOpening = stores.find((row) => row.label === 'Adelaide Norwood');
    assert.equal(preOpening.hasActual0, false);
    assert.ok(preOpening.history.every((value) => value === null));
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
  } finally {
    await page.close();
  }
});

async function revealCompany(page, name) {
  await page.waitForFunction(async (label) => {
    const grid = document.querySelector('revo-grid.workbench-grid');
    return (
      grid?.getVisibleSource &&
      (await grid.getVisibleSource()).some((row) => row.label === label)
    );
  }, name);
  await page
    .locator('revo-grid.workbench-grid')
    .evaluate(async (grid, label) => {
      const rows = await grid.getVisibleSource();
      await grid.scrollToRow(rows.findIndex((row) => row.label === label));
    }, name);
}

test('sales to target uses reference monthly store results across reporting periods', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: /^Behind/ }).click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .waitFor();
    for (const selector of [
      '.rv-visual-cell__rail',
      '.rv-identity-cell',
      '.rv-visual-cell__heat',
      '.rv-diverging-bars',
      '.rv-cell-action',
    ]) {
      assert.ok(
        (await page.locator(selector).count()) > 0,
        `Missing shared cell type: ${selector}`,
      );
    }
    const rail = page
      .locator('.rv-visual-cell__rail')
      .getByRole('button', { name: 'Collapse Americas' })
      .first();
    assert.equal(await rail.getAttribute('aria-expanded'), 'true');
    assert.equal(await rail.locator('.rv-expand-icon').count(), 1);
    await rail.focus();
    await page.keyboard.press('Enter');
    const expand = page
      .getByRole('button', { name: 'Expand Americas' })
      .first();
    await expand.waitFor();
    assert.equal(await expand.getAttribute('aria-expanded'), 'false');
    assert.equal(await expand.locator('.rv-expand-icon').count(), 1);
    await expand.click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .waitFor();
    const history = page
      .getByRole('img', { name: 'Monthly variance across the fiscal year' })
      .first();
    await history.waitFor();
    assert.ok((await history.locator('.rv-diverging-bars__bar').count()) > 0);
    assert.equal(
      await history.locator('.rv-diverging-bars__bar.is-highlighted').count(),
      1,
    );
    const read = () =>
      page
        .locator('revo-grid.workbench-grid')
        .evaluate((grid) => grid.getVisibleSource());
    let portland = (await read()).find(
      (row) => row.label === 'Denver Union Station',
    );
    assert.equal(portland.actual0, 371600);
    assert.equal(portland.variance0, -11600);
    assert.equal(portland.actual1, 1194900);
    assert.equal(portland.variance2, -121900);
    await chooseSelect(page.getByLabel('Reporting month'), 'Aug 2026');
    await page.waitForFunction(
      async () =>
        (
          await document
            .querySelector('revo-grid.workbench-grid')
            .getVisibleSource()
        ).find((row) => row.label === 'Denver Union Station')?.actual0 ===
        456400,
    );
    await page.waitForFunction(async () => (await document.querySelector('revo-grid.workbench-grid').getVisibleSource()).find(row => row.label === 'Denver Union Station')?.variance0 === 200);
    await page.waitForTimeout(300);
    portland = (await read()).find(
      (row) => row.label === 'Denver Union Station',
    );
    assert.equal(portland.variance0, 200);
    await chooseSelect(page.getByLabel('Reporting month'), 'Oct 2026');
    await page.waitForFunction(
      async () =>
        (
          await document
            .querySelector('revo-grid.workbench-grid')
            .getVisibleSource()
        ).find((row) => row.label === 'Denver Union Station')?.ratio0 === null,
    );
    await page.getByRole('searchbox').fill('Adelaide Norwood');
    const empty = (await read()).find(
      (row) => row.label === 'Adelaide Norwood',
    );
    assert.equal(empty.ratio0, null);
  } finally {
    await page.close();
  }
});

test('sales store profile exposes monthly data, navigation, export and editing', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    acceptDownloads: true,
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: /^Behind/ }).click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .click();
    const dialog = page.getByRole('dialog');
    assert.match(await dialog.innerText(), /store-001/);
    assert.match(
      await dialog.getByRole('region', { name: 'Against Target' }).innerText(),
      /97%.*\$372k comparable sales \/ \$383k target/s,
    );
    await dialog.getByRole('button', { name: 'Next store' }).click();
    assert.match(await dialog.innerText(), /Minneapolis North Loop/);
    await dialog.getByRole('button', { name: 'Previous store' }).click();
    await dialog.getByRole('tab', { name: 'Months' }).click();
    const table = dialog.getByRole('table', { name: /Denver Union Station/ });
    assert.match(await table.innerText(), /Sep 2026.*\$372k.*\$383k/s);
    assert.match(await table.innerText(), /Oct 2026.*None/s);
    await dialog.getByRole('tab', { name: 'Details' }).click();
    assert.match(await dialog.innerText(), /May 17, 2014/);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: 'Export CSV' }).click(),
    ]);
    assert.equal(
      download.suggestedFilename(),
      'denver-union-station-sales.csv',
    );
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    assert.equal(
      await dialog.getByLabel('FY26 Sales Target').inputValue(),
      '4549900',
    );
    await dialog.getByLabel('FY26 Sales Target').fill('12000000');
    await dialog.getByRole('button', { name: 'Save Changes' }).click();
    await dialog.getByRole('tab', { name: 'Details' }).click();
    assert.match(await dialog.innerText(), /\$12,000,000/);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    const row = (
      await page
        .locator('revo-grid.workbench-grid')
        .evaluate((grid) => grid.getVisibleSource())
    ).find((item) => item.label === 'Denver Union Station');
    assert.equal(row.actual0, 371600);
    assert.notEqual(row.variance0, -11600);
  } finally {
    await page.close();
  }
});

test('sales details show only comparable sales in a mixed period', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: /^Behind/ }).click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .waitFor();
    await page.locator('revo-grid.workbench-grid').evaluate(async (grid) => {
      const row = (await grid.getVisibleSource()).find(
        (item) => item.label === 'Denver Union Station',
      );
      row.store.monthlyTargets[9] = 0;
    });
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .click();
    const details = page.getByRole('region', { name: 'Against Target' });
    assert.match(
      await details.innerText(),
      /Last 3 Months[\s\S]*\$739k comparable sales \/ \$782k target/,
    );
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
  } finally {
    await page.close();
  }
});

test('co-operative member counts roll up with the visible stores', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: /^Behind/ }).click();
    const grid = page.locator('revo-grid.workbench-grid');
    const result = await grid.evaluate(async (grid) => ({
      columns: grid.columns,
      rows: await grid.getVisibleSource(),
    }));
    assert.equal(
      result.columns.find((column) => column.prop === 'members').columnType,
      'number',
    );
    assert.equal(
      result.columns.find((column) => column.prop === 'members').name,
      'Memberships',
    );
    const americas = result.rows.filter(
      (row) => row.store && row.regionLabel === 'Americas',
    );
    assert.equal(
      result.rows.find((row) => row.group && row.regionLabel === 'Americas')
        .members,
      americas.reduce((sum, row) => sum + row.store.members, 0),
    );
    assert.equal(
      americas.find((row) => row.label === 'Denver Union Station').members,
      6840,
    );
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    await dialog
      .getByText(
        'Totals add memberships across stores; people may belong to more than one store.',
      )
      .waitFor();
    await dialog.getByLabel('Active memberships').fill('7000');
    await dialog.getByRole('button', { name: 'Save Changes' }).click();
    await dialog.getByRole('tab', { name: 'Details' }).click();
    assert.match(await dialog.innerText(), /Active memberships\s+7,000/);
  } finally {
    await page.close();
  }
});

test('sales store drawer supports keyboard tabs and creates a store without sales', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: /^Behind/ }).click();
    await page
      .getByRole('button', { name: 'Open Denver Union Station' })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Overview' }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(
      await dialog
        .getByRole('tab', { name: 'Months' })
        .getAttribute('aria-selected'),
      'true',
    );
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    await dialog.getByRole('button', { name: 'Back', exact: true }).click();
    assert.equal(
      await dialog
        .getByRole('tab', { name: 'Overview' })
        .getAttribute('aria-selected'),
      'true',
    );
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Add Store' }).click();
    await dialog.getByLabel('Store name').fill('Lisbon Chiado');
    await chooseSelect(dialog.getByLabel('Country'), 'Spain');
    await dialog.getByLabel('FY26 Sales Target').fill('3200000');
    await dialog.getByRole('button', { name: 'Create Store' }).click();
    await dialog.getByRole('tab', { name: 'Months' }).click();
    assert.match(
      await dialog.getByRole('table').innerText(),
      /Nov 2025.*None/s,
    );
    await dialog.getByRole('tab', { name: 'Details' }).click();
    assert.match(await dialog.innerText(), /EMEA/);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('searchbox').fill('Lisbon Chiado');
    await page.getByRole('button', { name: 'Open Lisbon Chiado' }).waitFor();
    const row = (
      await page
        .locator('revo-grid.workbench-grid')
        .evaluate((grid) => grid.getVisibleSource())
    ).find((item) => item.label === 'Lisbon Chiado');
    assert.equal(row.ratio0, null);
  } finally {
    await page.close();
  }
});

test('sales column chooser points expanded groups up', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    await page.getByRole('button', { name: 'Columns', exact: true }).click();
    const toggle = page
      .locator('.rv-column-dialog__grid .rgRow')
      .filter({ hasText: 'Stores' })
      .locator('.tree-toggle')
      .first();
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await toggle.click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.rv-column-dialog__grid .rgRow')].some(
        (row) =>
          row.textContent.includes('Stores') &&
          row.querySelector('.tree-toggle')?.getAttribute('aria-expanded') ===
            'false',
      ),
    );
  } finally {
    await page.close();
  }
});

test('sales group headers and region controls fit their grid cells', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#sales-to-target'));
    page.setDefaultTimeout(5000);
    const subtitle = page
      .locator('.sales-group-heading small')
      .filter({ hasText: 'Sep 2026' })
      .first();
    await subtitle.waitFor();
    const header = await subtitle.evaluate((element) => {
      const text = element.getBoundingClientRect();
      const group = element.closest('.group-rgRow').getBoundingClientRect();
      const row = element.closest('.header-rgRow').getBoundingClientRect();
      return {
        textTop: text.top,
        textBottom: text.bottom,
        groupTop: group.top,
        groupBottom: group.bottom,
        rowBottom: row.bottom,
      };
    });
    assert.ok(
      header.textTop >= header.groupTop &&
        header.textBottom <= header.groupBottom &&
        header.textBottom <= header.rowBottom,
      `header subtitle clipped: ${JSON.stringify(header)}`,
    );
    const rail = page
      .locator('.sales-region-rail')
      .getByRole('button', { name: 'Collapse Americas' });
    await rail.waitFor();
    const bounds = await rail.evaluate((element) => {
      const button = element.getBoundingClientRect();
      const cell = element.closest('.rgCell').getBoundingClientRect();
      return {
        left: button.left,
        right: button.right,
        cellLeft: cell.left,
        cellRight: cell.right,
        railWidth: element.parentElement.getBoundingClientRect().width,
      };
    });
    assert.ok(
      Math.abs(bounds.railWidth - (bounds.cellRight - bounds.cellLeft)) <= 1,
      `region rail should fill its column: ${JSON.stringify(bounds)}`,
    );
    assert.ok(
      bounds.left >= bounds.cellLeft - 1 &&
        bounds.right <= bounds.cellRight + 1,
      `region control clipped: ${JSON.stringify(bounds)}`,
    );
    const icon = await rail.locator('svg').boundingBox();
    const label = await rail.locator('span').boundingBox();
    assert.ok(
      icon.y + icon.height <= label.y + 1,
      `region icon should sit above text: ${JSON.stringify({ icon, label })}`,
    );
  } finally {
    await page.close();
  }
});

