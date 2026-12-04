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
    configFile: 'tests/campaign-angular.config.ts',
    mode: 'angular',
    build: {
      outDir: 'dist/campaign-angular',
    },
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  url = `${server.resolvedUrls.local[0]}tests/campaign-angular.html#campaign-performance`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server)
    await new Promise((resolve, reject) =>
      server.httpServer.close((error) => (error ? reject(error) : resolve())),
    );
});

test('campaign subscription metrics use numeric columns and a consistent funnel', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const result = await page
      .locator('revo-grid.workbench-grid')
      .evaluate(async (grid) => ({
        types: grid.columns
          .filter((column) => ['trialStarts', 'paidRate'].includes(column.prop))
          .map((column) => column.columnType),
        row: (await grid.getVisibleSource())[0],
      }));
    assert.deepEqual(result.types, ['number', 'number']);
    assert.ok(result.row.trialStarts >= result.row.conversions);
    assert.equal(
      result.row.paidRate,
      (result.row.conversions / result.row.trialStarts) * 100,
    );
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    await page
      .getByRole('region', { name: 'Subscription funnel' })
      .getByText('Trial starts')
      .waitFor();
  } finally {
    await page.close();
  }
});

test('budget-used filter composes with the below-target queue', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url);
    const pacing = page.getByRole('combobox', { name: 'Budget used' });
    await chooseSelect(pacing, '90% or more');
    const grid = page.locator('revo-grid.workbench-grid');
    await page.waitForFunction(async () => {
      const rows = await document
        .querySelector('revo-grid.workbench-grid')
        .getVisibleSource();
      return (
        rows.length > 0 &&
        rows.every(
          (row) =>
            row.campaign?.budget > 0 &&
            row.campaign.spend / row.campaign.budget >= 0.9,
        )
      );
    });
    await page.getByRole('button', { name: /Below target/ }).click();
    await page.waitForFunction(async () => {
      const grid = document.querySelector('revo-grid.workbench-grid');
      const valid = (rows) =>
        rows.length > 0 &&
        rows.every(
          ({ campaign }) =>
            campaign.spend / campaign.budget >= 0.9 &&
            campaign.spend > 0 &&
            campaign.revenue / campaign.spend < campaign.target,
        );
      const first = await grid.getVisibleSource();
      await new Promise((resolve) => setTimeout(resolve, 100));
      const second = await grid.getVisibleSource();
      return (
        valid(first) &&
        valid(second) &&
        JSON.stringify(first.map((row) => row.id)) ===
          JSON.stringify(second.map((row) => row.id))
      );
    });
    const rows = await grid.evaluate((grid) => grid.getVisibleSource());
    assert.ok(rows.length > 0);
    assert.ok(
      rows.every(
        (row) =>
          row.campaign.spend / row.campaign.budget >= 0.9 &&
          row.campaign.spend > 0 &&
          row.campaign.revenue / row.campaign.spend < row.campaign.target,
      ),
    );
  } finally {
    await page.close();
  }
});

test('campaign sorting, paging and filtering use the current data', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page
      .locator('.rv-pagination-panel')
      .getByText('1-10 of 30 items')
      .waitFor();
    const configurator = page.getByRole('region', {
      name: 'Grid configurator',
    });
    assert.equal(
      await configurator.getByRole('button', { name: /^Row Groups/ }).count(),
      0,
    );
    assert.equal(
      await configurator.getByRole('button', { name: /^Values/ }).count(),
      0,
    );
    const names = () =>
      page.locator('.cell-label .cell-action').allTextContents();
    const spend = page
      .locator('.rgHeaderCell')
      .filter({ hasText: 'Spend' })
      .first();
    const status = page
      .locator('.rgHeaderCell')
      .filter({ hasText: 'Status' })
      .first();
    assert.equal(
      await status
        .locator('.sort-off')
        .evaluate((element) => getComputedStyle(element).display),
      'block',
    );
    assert.equal(
      await spend.evaluate((element) => element.classList.contains('desc')),
      true,
    );
    await spend.click();
    assert.equal(
      await spend.evaluate((el) => el.classList.contains('desc')),
      true,
    );
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Sort ascending', exact: true })
      .click();
    await page.waitForFunction(() =>
      document.querySelector('.rgHeaderCell.asc'),
    );
    assert.notEqual((await names())[0], 'Community Plan Member Event');
    await spend.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Sort descending', exact: true })
      .click();
    await page.waitForFunction(() =>
      document.querySelector('.rgHeaderCell.desc'),
    );
    assert.equal((await names())[0], 'Community Plan Member Event');
    await page.getByRole('button', { name: 'Page 2', exact: true }).click();
    await page
      .locator('.rv-pagination-panel')
      .getByText('11-20 of 30 items')
      .waitFor();
    await page
      .getByRole('button', { name: 'Open Family Plan Member Event' })
      .waitFor();
    await page
      .getByPlaceholder('Search campaigns')
      .fill('Community Plan Member Event');
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    assert.equal((await names()).length, 1);
    await page.getByPlaceholder('Search campaigns').clear();
  } finally {
    await page.close();
  }
});

test('campaign sort indicators follow the selected column through source changes', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const header = (name) =>
      page.locator('.rgHeaderCell').filter({ hasText: name }).first();
    const spend = header('Spend');
    const status = header('Status');
    assert.equal(
      await spend.evaluate((el) => el.classList.contains('desc')),
      true,
    );
    await status.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Sort ascending', exact: true })
      .click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.rgHeaderCell')].some(
        (el) =>
          el.textContent.includes('Status') && el.classList.contains('asc'),
      ),
    );
    assert.equal(
      await spend.evaluate((el) => el.classList.contains('desc')),
      false,
    );
    await page.getByPlaceholder('Search campaigns').fill('Community');
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    assert.equal(
      await status.evaluate((el) => el.classList.contains('asc')),
      true,
    );
    await status.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Sort descending', exact: true })
      .click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.rgHeaderCell')].some(
        (el) =>
          el.textContent.includes('Status') && el.classList.contains('desc'),
      ),
    );
  } finally {
    await page.close();
  }
});

test('campaign drawer shows exact weekly results, audience metrics, pause and editing', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    const dialog = page.getByRole('dialog');
    assert.match(await dialog.innerText(), /campaign-008/);
    assert.match(
      await dialog.getByRole('region', { name: 'Last 30 Days' }).innerText(),
      /2,360.*\$20\.49/s,
    );
    await dialog.getByRole('button', { name: 'Pause', exact: true }).click();
    await dialog.getByRole('button', { name: 'Resume', exact: true }).waitFor();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    await dialog.getByRole('button', { name: 'Pause', exact: true }).waitFor();
    await dialog.getByRole('tab', { name: 'Performance' }).click();
    const table = dialog.getByRole('table', {
      name: 'Community Plan Member Event weekly performance',
    });
    assert.match(
      await table.innerText(),
      /Sep 6 to Sep 12.*\$11,102.*446.*\$24\.89/s,
    );
    assert.match(await table.innerText(), /30 days.*\$48,360.*2,360/s);
    const conversions = dialog.getByRole('group', {
      name: 'Community Plan Member Event daily conversions',
    });
    const conversionLine = await conversions
      .locator('path')
      .evaluateAll((paths) =>
        paths.map((path) => path.getAttribute('d')).join(''),
      );
    await dialog.getByRole('button', { name: 'Spend', exact: true }).click();
    const chart = dialog.getByRole('group', {
      name: 'Community Plan Member Event daily spend',
    });
    assert.notEqual(
      await chart
        .locator('path')
        .evaluateAll((paths) =>
          paths.map((path) => path.getAttribute('d')).join(''),
        ),
      conversionLine,
    );
    const point = chart.locator('[data-part="item"][tabindex="0"]');
    await point.waitFor();
    assert.match(await point.getAttribute('aria-label'), /^Day 1: \$/);
    await point.focus();
    const tooltip = page.getByRole('tooltip');
    await tooltip.getByText(/Day 1: \$/).waitFor();
    await page.keyboard.press('ArrowRight');
    await tooltip.getByText(/Day 2: \$/).waitFor();
    await dialog.getByRole('tab', { name: 'Audience' }).click();
    assert.match(
      await dialog.getByRole('region', { name: 'Member Mix' }).innerText(),
      /1,605.*68%.*755.*32%/s,
    );
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    assert.equal(
      await dialog.getByLabel('30-Day Budget').inputValue(),
      '63000',
    );
    await dialog.getByRole('button', { name: 'Back', exact: true }).click();
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    await dialog.getByLabel('30-Day Budget').fill('80000');
    await dialog.getByRole('button', { name: 'Save Changes' }).click();
    assert.match(
      await dialog.getByRole('region', { name: 'Budget' }).innerText(),
      /\$80,000/,
    );
    assert.match(
      await dialog.getByRole('region', { name: 'Budget' }).innerText(),
      /\$48,360/,
    );
  } finally {
    await page.close();
  }
});

test('campaign editor creates an undelivered campaign and supports keyboard tabs', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url);
    await page.getByRole('button', { name: 'New Campaign' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Campaign name').fill('New Sample Campaign');
    await dialog.getByLabel('30-Day Budget').fill('12000');
    await dialog.getByRole('button', { name: 'Create Campaign' }).click();
    assert.match(await dialog.innerText(), /No delivery yet/);
    await dialog.getByRole('tab', { name: 'Overview' }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(
      await dialog
        .getByRole('tab', { name: 'Performance' })
        .getAttribute('aria-selected'),
      'true',
    );
    assert.match(
      await dialog.getByRole('table').innerText(),
      /30 days.*\$0.*0/s,
    );
    await dialog.getByRole('tab', { name: 'Audience' }).click();
    assert.match(
      await dialog.getByRole('region', { name: 'Unit Costs' }).innerText(),
      /CPM.*–.*CPC.*–/s,
    );
  } finally {
    await page.close();
  }
});

test('campaign metrics and buyer share use shared cell renderers', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const metrics = page.locator('.rv-metric-stack');
    await metrics.first().waitFor();
    assert.ok((await metrics.count()) >= 3);
    assert.match(await metrics.first().innerText(), /\$.*% of/s);
    const share = page
      .getByRole('progressbar', { name: 'Share of new members' })
      .first();
    await share.waitFor();
    assert.equal(
      Math.round(Number(await share.getAttribute('aria-valuenow'))),
      68,
    );
    assert.equal(await share.getAttribute('aria-valuemax'), '100');
    const geometry = await share.evaluate((el) => {
      const track = el.getBoundingClientRect();
      const cell = el.closest('.rgCell').getBoundingClientRect();
      const label = el.parentElement
        .querySelector('.progress-line-label')
        .getBoundingClientRect();
      return {
        trackWidth: track.width,
        trackLeft: track.left,
        cellLeft: cell.left,
        trackRight: track.right,
        labelLeft: label.left,
        cellRight: cell.right,
      };
    });
    assert.ok(geometry.trackWidth >= 50, JSON.stringify(geometry));
    assert.ok(
      geometry.trackLeft >= geometry.cellLeft &&
        geometry.trackRight <= geometry.labelLeft &&
        geometry.labelLeft < geometry.cellRight,
      JSON.stringify(geometry),
    );
  } finally {
    await page.close();
  }
});

test('campaign compact grid configurator controls column visibility', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    assert.equal(
      await page.getByRole('button', { name: 'Settings', exact: true }).count(),
      0,
    );
    assert.equal(
      await page.getByRole('button', { name: 'Columns', exact: true }).count(),
      0,
    );
    const panel = page.getByRole('region', { name: 'Grid configurator' });
    const columns = panel.getByRole('button', { name: /Columns/ });
    await columns.waitFor();
    const gridHeight = await page
      .locator('.campaign-grid-shell > revo-grid')
      .evaluate((el) => el.getBoundingClientRect().height);
    assert.ok(Math.abs((await panel.boundingBox()).height - gridHeight) <= 1);
    const search = panel.getByRole('searchbox', { name: 'Search columns' });
    assert.equal(await search.isVisible(), false);
    await columns.click();
    const gridBox = await page
      .locator('.campaign-grid-shell > revo-grid')
      .boundingBox();
    const expandedBox = await panel.boundingBox();
    assert.ok(
      expandedBox.y >= gridBox.y &&
        expandedBox.y + expandedBox.height <= gridBox.y + gridBox.height,
    );
    assert.equal(
      await panel
        .getByRole('button', { name: 'Collapse configurator' })
        .count(),
      0,
    );
    assert.equal(await columns.isVisible(), true);
    await columns.click();
    assert.equal(await search.isVisible(), false);
    await columns.click();
    await search.fill('Trend');
    const icon = panel
      .locator('.rv-configurator-action-button [data-icon]')
      .first();
    await icon.waitFor();
    const toggle = panel.getByRole('checkbox', { name: 'Show Trend' });
    await toggle.uncheck();
    await page.waitForFunction(() =>
      document.querySelector('revo-grid')?.hideColumns?.includes('trend'),
    );
    await toggle.check();
    await page.waitForFunction(
      () =>
        !document.querySelector('revo-grid')?.hideColumns?.includes('trend'),
    );
    await search.fill('selected');
    assert.equal(
      await panel.getByRole('checkbox', { name: 'Show selected' }).count(),
      0,
    );
    await search.fill('actions');
    assert.equal(
      await panel.getByRole('checkbox', { name: 'Show actions' }).count(),
      0,
    );
  } finally {
    await page.close();
  }
});

test('campaign editor uses shared dropdowns and releases open menus', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(url);
    await page.getByRole('button', { name: 'New Campaign' }).click();
    const dialog = page.getByRole('dialog');
    assert.equal(await dialog.locator('select').count(), 0);
    const channel = dialog.getByRole('combobox', { name: 'Channel' });
    await channel.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('option', { name: 'Twitch', exact: true }).waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.match(await channel.innerText(), /Twitch/);
    await channel.click();
    await page.getByRole('option', { name: 'TikTok', exact: true }).click();
    assert.match(await channel.innerText(), /TikTok/);
    await dialog.getByRole('combobox', { name: 'Type' }).click();
    await page
      .getByRole('option', { name: 'Retargeting', exact: true })
      .waitFor();
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await page.getByRole('listbox').count(), 0);
  } finally {
    await page.close();
  }
});

test('campaign trend chart cleans up when metrics and tabs change', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(
      url.replace('#campaign-performance', '#campaign-performance'),
    );
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Performance' }).click();
    const metricSwitch = dialog.getByRole('group', {
      name: 'Daily trend metric',
    });
    const dimensions = await metricSwitch.evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      itemHeight: element.querySelector('button').getBoundingClientRect()
        .height,
    }));
    assert.ok(
      dimensions.height >= 31 && dimensions.itemHeight <= dimensions.height,
      `metric switch should not be clipped: ${JSON.stringify(dimensions)}`,
    );
    await dialog.getByRole('button', { name: 'Spend', exact: true }).click();
    await dialog
      .getByRole('button', { name: 'Conversions', exact: true })
      .click();
    await dialog.getByRole('button', { name: 'Spend', exact: true }).click();
    const chart = dialog.getByRole('group', {
      name: 'Community Plan Member Event daily spend',
    });
    const target = chart.locator('[data-part="item"][tabindex="0"]');
    await target.focus();
    assert.match(await target.getAttribute('aria-label'), /^Day 1: \$/);
    await dialog.getByRole('tab', { name: 'Audience' }).click();
    await chart.waitFor({ state: 'detached' });
    assert.equal(
      await dialog.locator('[data-chart-renderer-policy]').count(),
      0,
    );
    await dialog.getByRole('tab', { name: 'Performance' }).click();
    await dialog
      .getByRole('group', {
        name: 'Community Plan Member Event daily conversions',
      })
      .locator('[data-part="item"][tabindex="0"]')
      .waitFor();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await dialog
      .locator('[data-chart-renderer-policy]')
      .waitFor({ state: 'detached' });
  } finally {
    await page.close();
  }
});

test('campaign AST filter applies to all campaign pages and clears', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Campaign filters' });
    await dialog.getByRole('button', { name: 'Add condition' }).click();
    await dialog
      .getByRole('combobox', { name: 'Status filter operator' })
      .click();
    await page.getByRole('option', { name: 'is any of', exact: true }).click();
    await dialog
      .getByRole('combobox', { name: 'Add Status filter value' })
      .fill('Limited');
    await page.getByRole('option', { name: 'Limited', exact: true }).click();
    await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Filter (active)' }).waitFor();
    await page
      .getByText('3 campaigns • 0 live in view • Sep 6 to Oct 5')
      .waitFor();
    await page.waitForFunction(
      () => document.querySelectorAll('.cell-label .cell-action').length === 3,
    );
    await page.getByRole('button', { name: 'Filter (active)' }).click();
    await dialog.getByRole('button', { name: 'Reset', exact: true }).click();
    await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
    await page
      .getByText('30 campaigns • 16 live in view • Sep 6 to Oct 5')
      .waitFor();
  } finally {
    await page.close();
  }
});

test('campaign trend chart fits mobile and supports keyboard inspection', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'Performance' }).click();
    const chart = dialog.getByRole('group', {
      name: 'Community Plan Member Event daily conversions',
    });
    const target = chart.locator('[data-part="item"][tabindex="0"]');
    await target.focus();
    const box = await chart.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    assert.match(await target.getAttribute('aria-label'), /^Day 1:/);
    await page.keyboard.press('ArrowRight');
    await page
      .getByRole('tooltip')
      .getByText(/Day 2:/)
      .waitFor();
  } finally {
    await page.close();
  }
});

test('campaign owner portrait loads locally and remains consistent when editing', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    const dialog = page.getByRole('dialog');
    const image = dialog.locator(
      '.campaign-profile__definitions img.campaign-owner-photo',
    );
    await image.waitFor();
    const source = await image.getAttribute('src');
    assert.match(source, /portrait-\d/);
    await image.evaluate((element) => element.decode());
    assert.ok(await image.evaluate((element) => element.naturalWidth > 0));
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    assert.equal(
      await dialog
        .getByRole('combobox', { name: 'Owner' })
        .locator('img')
        .getAttribute('src'),
      source,
    );
  } finally {
    await page.close();
  }
});

test('campaign bulk actions export selected rows, pause, and clear', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page
      .getByRole('checkbox', { name: 'Select row 1', exact: true })
      .check();
    await page
      .getByRole('checkbox', { name: 'Select row 2', exact: true })
      .check();
    const bar = page.getByRole('toolbar', { name: 'Selected campaigns' });
    await bar.getByText(/2 selected.*spend/).waitFor();
    for (const action of ['Pause', 'Export', 'Delete']) {
      assert.equal(
        await bar.getByRole('button', { name: action }).locator('svg').count(),
        1,
      );
    }
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      bar.getByRole('button', { name: 'Export' }).click(),
    ]);
    const csv = await readFile(await download.path(), 'utf8');
    assert.match(csv, /Community Plan Member Event/);
    assert.match(csv, /Creator Plan Community Stories/);
    assert.doesNotMatch(csv, /Enterprise Plan Always On/);
    await bar.getByRole('button', { name: 'Pause' }).click();
    await bar.waitFor({ state: 'hidden' });
    await page
      .locator('.rv-toast')
      .getByText('2 campaigns paused.', { exact: true })
      .waitFor();
    assert.equal(await page.locator('.workbench-notice').isVisible(), false);
    const firstRow = page.getByRole('checkbox', {
      name: 'Select row 1',
      exact: true,
    });
    await page.waitForFunction(
      () =>
        document.querySelector('revo-grid input[aria-label="Select row 1"]')
          ?.checked === false,
    );
    await firstRow.check();
    await bar.getByRole('button', { name: 'Clear' }).click();
    await bar.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () =>
        !document.querySelector(
          'revo-grid .row-select-checkbox[aria-label=\"Select row 1\"]',
        )?.checked,
    );
  } finally {
    await page.close();
  }
});

test('campaign bulk delete keeps selection across pages', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page
      .getByRole('checkbox', { name: 'Select row 1', exact: true })
      .check();
    await page.getByRole('button', { name: 'Page 2', exact: true }).click();
    await page
      .getByRole('button', { name: 'Open Family Plan Member Event' })
      .waitFor();
    await page
      .getByRole('checkbox', { name: 'Select row 1', exact: true })
      .check();
    const bar = page.getByRole('toolbar', { name: 'Selected campaigns' });
    await bar.getByText(/2 selected/).waitFor();
    await bar.getByRole('button', { name: 'Delete' }).click();
    await page.getByText('2 campaigns removed.', { exact: true }).waitFor();
    assert.equal(
      await page
        .locator('.workbench-toast-host')
        .evaluate((host) => host.parentElement === document.body),
      true,
    );
    assert.equal(
      await page
        .locator('.rv-toast')
        .first()
        .evaluate((toast) => {
          const rect = toast.getBoundingClientRect();
          return (
            document
              .elementFromPoint(rect.left + rect.width / 2, rect.top + 8)
              ?.closest('.rv-toast') === toast
          );
        }),
      true,
    );
    await bar.waitFor({ state: 'hidden' });
    await page
      .getByText('28 campaigns • 14 live in view • Sep 6 to Oct 5')
      .waitFor();
  } finally {
    await page.close();
  }
});
test('campaign delete toasts stack and undo independently', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    for (const name of [
      'Community Plan Member Event',
      'Creator Plan Community Stories',
    ]) {
      await page.getByRole('button', { name: `Open ${name}` }).click();
      await page.getByRole('button', { name: 'Delete campaign' }).click();
      const confirmation = page.getByRole('dialog', { name: 'Delete record?' });
      await confirmation.getByText(name, { exact: true }).waitFor();
      const confirmDelete = confirmation.getByRole('button', {
        name: 'Delete',
        exact: true,
      });
      await confirmDelete.click();
      await page.locator('.rv-toast').filter({ hasText: name }).waitFor();
      await page
        .getByRole('button', { name: `Open ${name}` })
        .waitFor({ state: 'detached' });
    }
    const toasts = page.locator('.rv-toast');
    assert.equal(await toasts.count(), 2);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    const collapsed = await Promise.all([
      toasts.nth(0).boundingBox(),
      toasts.nth(1).boundingBox(),
    ]);
    assert.ok(collapsed[1].y - collapsed[0].y < collapsed[0].height / 2);
    await toasts.first().hover();
    await page.waitForTimeout(300);
    const expanded = await Promise.all([
      toasts.nth(0).boundingBox(),
      toasts.nth(1).boundingBox(),
    ]);
    assert.ok(expanded[1].y >= expanded[0].y + expanded[0].height - 1);
    await page
      .locator('.rv-toast')
      .filter({ hasText: 'Community Plan Member Event' })
      .getByRole('button', { name: 'Undo' })
      .click();
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    assert.equal(await page.locator('.rv-toast').count(), 1);
    await page
      .locator('.rv-toast')
      .filter({ hasText: 'Creator Plan Community Stories' })
      .getByRole('button', { name: 'Undo' })
      .click();
    await page
      .getByRole('button', { name: 'Open Creator Plan Community Stories' })
      .waitFor();
  } finally {
    await page.close();
  }
});

test('campaign columns expose advanced filters and full-dataset slider bounds', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const grid = page.locator('.campaign-grid-shell > revo-grid');
    const config = await grid.evaluate((grid) => ({
      predefined: grid.filter.predefinedFilters,
      types: Object.fromEntries(
        grid.columns.map((column) => [column.prop, column.filter]),
      ),
    }));
    assert.equal(config.predefined, true);
    assert.deepEqual(config.types.label, ['selection']);
    assert.deepEqual(config.types.status, ['selection']);
    for (const prop of ['spend', 'conversions', 'cpa', 'roas', 'buyers'])
      assert.deepEqual(config.types[prop], ['number', 'slider']);
    assert.equal(config.types.trend, false);
    const panel = page.getByRole('region', { name: 'Grid configurator' });
    await panel.getByRole('button', { name: /Columns/ }).click();
    const plus = panel.getByRole('button', { name: 'Add Spend to' });
    const gear = panel.getByRole('button', {
      name: 'Actions for Spend column',
    });
    await plus.hover();
    await page
      .getByRole('tooltip')
      .filter({ hasText: 'Add Spend to' })
      .waitFor();
    await page.waitForTimeout(250);
    await gear.hover();
    await page
      .getByRole('tooltip')
      .filter({ hasText: 'Actions for Spend column' })
      .waitFor();
    await page.waitForTimeout(250);
    assert.equal(await gear.getAttribute('title'), null);
    await plus.click();
    await page
      .locator('.pivot-field-action-popover')
      .getByRole('button', { name: 'Filters' })
      .click();
    const popup = page.locator('.filter-panel-dialog');
    await popup.getByLabel('Minimum value').waitFor();
    const actual = await popup.getByLabel('Minimum value').inputValue();
    const expected = await grid.evaluate(
      (grid) =>
        grid.filter.slider.getBounds({
          columnProp: 'spend',
          column: grid.columns.find((c) => c.prop === 'spend'),
        }).min,
    );
    assert.equal(Number(actual), expected);
    assert.equal(await popup.locator('select').first().inputValue(), 'eqN');
  } finally {
    await page.close();
  }
});

test('campaign AST selection search stays above its filter popup', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    await page.getByRole('button', { name: 'Add condition' }).click();
    const condition = page.locator('.grouped-filter-sentence').first();
    await page.getByRole('combobox', { name: 'Status filter field' }).click();
    assert.equal(
      await page.getByRole('option', { name: 'selected', exact: true }).count(),
      0,
    );
    assert.equal(
      await page.getByRole('option', { name: 'actions', exact: true }).count(),
      0,
    );
    await page.keyboard.press('Escape');
    const search = page.getByRole('combobox', {
      name: 'Add Status filter value',
    });
    await search.fill('Li');
    const list = page.getByRole('listbox', { name: /Status/ });
    await list.getByRole('option', { name: 'Live', exact: true }).waitFor();
    assert.equal(
      await list.evaluate((el) =>
        el.closest('[popover]')?.matches(':popover-open'),
      ),
      true,
    );
    await list.getByRole('option', { name: 'Live', exact: true }).click();
    assert.ok(
      (await condition.locator('.grouped-filter-tag').first().boundingBox())
        .height <= 25,
    );
    await search.fill('Lear');
    await page.getByRole('option', { name: 'Learning', exact: true }).click();
    assert.equal(await condition.locator('.grouped-filter-tag').count(), 2);
    assert.ok(
      (await condition.locator('.grouped-filter-tag').last().boundingBox())
        .height <= 25,
    );
    await condition.getByRole('button', { name: 'Remove Learning' }).click();
    assert.equal(await condition.locator('.grouped-filter-tag').count(), 1);
    const dropdownHeights = await condition
      .locator('.dropdown-trigger')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().height),
      );
    assert.deepEqual(dropdownHeights, [32, 32]);
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
  } finally {
    await page.close();
  }
});

test('campaign AST numeric fields use their configured slider', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    await page.getByRole('button', { name: 'Add condition' }).click();
    await page.getByRole('combobox', { name: 'Status filter field' }).click();
    await page.getByRole('option', { name: 'Spend', exact: true }).click();
    const slider = page.locator('.grouped-filter-sentence input[type=range]');
    await slider.waitFor();
    assert.ok(Number(await slider.getAttribute('max')) > 0);
    const before = await slider.boundingBox();
    await page.mouse.move(
      before.x + before.width / 2,
      before.y + before.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      before.x + before.width * 0.85,
      before.y + before.height / 2,
      { steps: 10 },
    );
    const during = await slider.boundingBox();
    assert.ok(
      Math.abs(during.width - before.width) < 1,
      `slider width changed from ${before.width} to ${during.width}`,
    );
    await page.mouse.up();
    const exact = page.getByRole('textbox', {
      name: 'Spend exact filter value',
    });
    const value = await slider.inputValue();
    assert.equal(
      await exact.inputValue(),
      new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(
        Number(value),
      ),
    );
    await exact.focus();
    await page.waitForFunction(
      () =>
        document.querySelector('.grouped-filter-slider-input')?.value ===
        document.querySelector('.grouped-filter-sentence input[type=range]')
          ?.value,
    );
    await exact.fill('1000');
    await exact.press('Tab');
    await page.waitForFunction(
      () =>
        Number(
          document.querySelector('.grouped-filter-sentence input[type=range]')
            ?.value,
        ) === 1000,
    );
    assert.equal(Number(await slider.inputValue()), 1000);
    await exact.fill('999999');
    assert.equal(await exact.getAttribute('aria-invalid'), 'true');
    await exact.press('Tab');
    assert.equal(Number(await slider.inputValue()), 1000);
    await exact.focus();
    await exact.press('Escape');
    assert.equal(await exact.getAttribute('aria-invalid'), null);
  } finally {
    await page.close();
  }
});

test('campaign AST long selected values stay inside the field', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    await page.getByRole('button', { name: 'Add condition' }).click();
    await page.getByRole('combobox', { name: 'Status filter field' }).click();
    await page.getByRole('option', { name: 'Campaign', exact: true }).click();
    const search = page.getByRole('combobox', {
      name: 'Add Campaign filter value',
    });
    await search.fill('a');
    const suggestions = page.getByRole('listbox', {
      name: /Campaign filter values/,
    });
    await suggestions.getByRole('option').first().waitFor();
    assert.ok((await suggestions.getByRole('option').count()) > 8);
    const menu = await suggestions.boundingBox();
    const trigger = await search.boundingBox();
    assert.ok(menu.width > trigger.width);
    assert.ok(menu.height > 176 && menu.y + menu.height <= 900);
    await search.fill('Enterprise Plan Always On');
    await page
      .getByRole('option', { name: 'Enterprise Plan Always On', exact: true })
      .click();
    const tag = await page.locator('.grouped-filter-tag').boundingBox();
    const control = await page
      .locator('.grouped-filter-tag-editor__control')
      .boundingBox();
    assert.ok(
      tag.x >= control.x && tag.x + tag.width <= control.x + control.width,
    );
    await page
      .getByRole('button', { name: 'Remove Enterprise Plan Always On' })
      .click();
    assert.equal(await page.locator('.grouped-filter-tag').count(), 0);
  } finally {
    await page.close();
  }
});

test('campaign column filter opens by its header', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const header = page
      .locator('.rgHeaderCell')
      .filter({ hasText: 'Spend' })
      .first();
    const rect = await header.boundingBox();
    await header.click();
    const menu = page.locator('.rv-context-menu:visible');
    await menu.getByRole('menuitem', { name: 'Filter', exact: true }).hover();
    await menu.getByRole('menuitem', { name: 'Open filter' }).click();
    const popup = page.locator('.filter-panel-dialog:visible');
    await popup.waitFor();
    const launcher = await popup
      .getByRole('button', { name: 'Groups' })
      .boundingBox();
    const title = await popup.locator('.filter-slider-title').boundingBox();
    const slider = await popup.locator('.range_container').boundingBox();
    assert.ok(title.y >= launcher.y + launcher.height);
    assert.ok(slider.y >= title.y + title.height);
    const box = await popup.boundingBox();
    assert.ok(box.x > 100 && Math.abs(box.x - rect.x) < 100);
    assert.ok(Math.abs(box.y - (rect.y + rect.height)) < 25);
    await popup.getByLabel('Maximum value').fill('7230');
    await popup.getByLabel('Maximum value').press('Tab');
    await page.waitForFunction(async () => {
      const grid = document.querySelector('.campaign-grid-shell > revo-grid');
      const source = await grid?.getVisibleSource();
      return source?.length > 0 && source.every((row) => row.spend <= 7230);
    });
    const total = await page
      .locator('.campaign-grid-shell > revo-grid')
      .evaluate(async (grid) => (await grid.getVisibleSource()).length);
    assert.ok(total > 0);
  } finally {
    await page.close();
  }
});

test('campaign header menu opens the anchored column chooser', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const header = page
      .locator('.rgHeaderCell')
      .filter({ hasText: 'Spend' })
      .first();
    await header.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Manage columns' })
      .click();
    const popup = page.locator('.rv-column-dialog--popover:visible');
    await popup.waitFor();
    assert.equal(
      await page.locator('dialog.rv-column-dialog[open]').count(),
      0,
    );
    assert.equal(await popup.getByText('selected', { exact: true }).count(), 0);
    assert.equal(await popup.getByText('actions', { exact: true }).count(), 0);
    await popup.getByPlaceholder('Search...').fill('Spend');
    await page.mouse.click(10, 10);
    await popup.waitFor({ state: 'hidden' });
  } finally {
    await page.close();
  }
});

test('campaign identity and action cells use shared Pro renderers', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url + '#campaign-performance');
    const identity = page.locator('.rv-identity-cell').first();
    await identity.waitFor();
    const open = identity.locator('button.rv-identity-cell__action');
    assert.ok((await open.getAttribute('aria-label')).startsWith('Open '));
    await open.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const campaignId = await dialog.locator('.scale-profile__id').innerText();
    const campaignName = await dialog
      .locator('.campaign-profile__title strong')
      .innerText();
    await page.keyboard.press('Escape');
    const rowAction = page.locator('button.rv-cell-action').first();
    assert.ok((await rowAction.count()) > 0);
    assert.equal(await rowAction.locator('svg path').count(), 1);
    assert.equal(
      await rowAction
        .locator('svg')
        .evaluate((node) =>
          node.closest('[aria-hidden]')?.getAttribute('aria-hidden'),
        ),
      'true',
    );
    await rowAction.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    assert.equal(
      await dialog.locator('.scale-profile__id').innerText(),
      campaignId,
    );
    assert.equal(
      await dialog.locator('.campaign-profile__title strong').innerText(),
      campaignName,
    );
    await dialog.getByRole('tab', { name: 'Performance' }).click();
    await dialog
      .getByRole('table', { name: `${campaignName} weekly performance` })
      .waitFor();
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    assert.equal(await dialog.getByLabel('Name').inputValue(), campaignName);
  } finally {
    await page.close();
  }
});

test('campaign search prompt fits on desktop and mobile', async () => {
  const page = await browser.newPage();
  try {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      const input = page.getByPlaceholder('Search campaigns');
      await input.waitFor();
      const measurement = await input.evaluate((el) => {
        const style = getComputedStyle(el);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        return {
          available:
            el.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight),
          needed: context.measureText(el.placeholder).width,
        };
      });
      assert.ok(
        measurement.available >= measurement.needed,
        `${width}px: ${JSON.stringify(measurement)}`,
      );
      await input.fill('Community');
      await page
        .getByRole('button', { name: 'Open Community Plan Member Event' })
        .waitFor();
    }
  } finally {
    await page.close();
  }
});

test('campaign column fills spare width and keeps its mobile minimum', async () => {
  const page = await browser.newPage({
    viewport: { width: 1800, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page.waitForFunction(
      async () =>
        [...document.querySelectorAll('revo-grid .rgHeaderCell')]
          .find((cell) => cell.textContent.trim().startsWith('Campaign'))
          ?.getBoundingClientRect().width > 285,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(
      async () =>
        [...document.querySelectorAll('revo-grid .rgHeaderCell')]
          .find((cell) => cell.textContent.trim().startsWith('Campaign'))
          ?.getBoundingClientRect().width === 160,
    );
  } finally {
    await page.close();
  }
});

test('campaign view releases its dialog, filter popup and toast on remount', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page.getByRole('button', { name: 'Filter', exact: true }).click();
    await page.getByRole('dialog', { name: 'Campaign filters' }).waitFor();
    await page.evaluate(() => window.unmountCampaign());
    assert.equal(
      await page.getByRole('dialog', { name: 'Campaign filters' }).count(),
      0,
    );
    assert.equal(await page.locator('.workbench-toast-host').count(), 0);
    await page.evaluate(() => window.remountCampaign());
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    await page.getByRole('dialog').waitFor();
    await page.evaluate(() => window.unmountCampaign());
    assert.equal(await page.getByRole('dialog').count(), 0);
  } finally {
    await page.close();
  }
});

test('pause notification and undo remain usable inside the open campaign dialog', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Community Plan Member Event',
    });
    await dialog.getByRole('button', { name: 'Pause', exact: true }).click();
    const toast = dialog.locator('.rv-toast').filter({ hasText: 'paused' });
    await toast.waitFor();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await dialog.getByRole('button', { name: 'Pause', exact: true }).waitFor();
  } finally {
    await page.close();
  }
});
