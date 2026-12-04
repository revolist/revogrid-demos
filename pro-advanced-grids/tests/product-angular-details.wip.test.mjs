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
    configFile: 'tests/product-angular.config.ts',
    mode: 'angular',
    build: {
      outDir: 'dist/product-angular',
    },
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  url = `${server.resolvedUrls.local[0]}tests/product-angular.html#campaign-performance`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server)
    await new Promise((resolve, reject) =>
      server.httpServer.close((error) => (error ? reject(error) : resolve())),
    );
});

test('product stock cover uses on-hand inventory and recent demand', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    page.setDefaultTimeout(6000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    const grid = page.locator('revo-grid.workbench-grid');
    await page
      .getByRole('button', { name: 'Open Alder Summit Boot' })
      .waitFor();
    const result = await grid.evaluate(async (element) => ({
      columns: await element.getColumns(),
      rows: await element.getVisibleSource(),
    }));
    const column = result.columns.find((item) => item.prop === 'stockCover');
    assert.equal(column.columnType, 'number');
    assert.equal(column.sortable, true);
    const row = result.rows.find((item) => item.label === 'Alder Summit Boot');
    const demand =
      row.product.weeks
        .slice(-4)
        .reduce((sum, week) => sum + week[1] / row.product.listPrice, 0) / 4;
    assert.equal(row.stockCover, row.product.onHand / demand);
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
  } finally {
    await page.close();
  }
});

test('product KPI periods use the sample weekly sales and health', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    await page
      .getByRole('button', { name: 'Open Alder Summit Boot' })
      .waitFor();
    assert.ok(
      (
        await page.request.get(
          new URL('/product-photos/catalog-generated.png', page.url()).href,
        )
      ).ok(),
    );
    for (const selector of [
      '.rv-identity-cell',
      '.rv-metric-stack',
      '.rv-comparison-sparkline',
      '.rv-action-strip',
      '.rv-status-segments',
      '.rv-cell-action',
    ]) {
      assert.ok(
        (await page.locator(selector).count()) > 0,
        `Missing shared cell type: ${selector}`,
      );
    }
    await page.getByRole('img', { name: 'Revenue: met' }).first().waitFor();
    await page
      .getByRole('button', { name: 'Actions for Alder Summit Boot' })
      .focus();
    await page.keyboard.press('Enter');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .click();
    const rows = () =>
      page.locator('revo-grid').evaluate((grid) => grid.getVisibleSource());
    const product = async (name) =>
      (await rows()).find((row) => row.label === name);
    let ridge = await product('Alder Summit Boot');
    assert.equal(Math.round(ridge.revenue), 467954);
    assert.equal(ridge.status, 'On Track');
    assert.deepEqual(ridge.marks, ['met', 'met', 'met']);
    assert.equal(
      (await product('Harbor Loop Running Shoe')).status,
      'Off Track',
    );
    assert.equal((await product('Copper Peak Rain Jacket')).status, 'On Track');
    await page.getByRole('button', { name: 'Open Alder Summit Boot' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .click();
    assert.equal(
      Math.round((await product('Alder Summit Boot')).revenue),
      467954,
    );
    assert.deepEqual(
      await page.locator('.rv-time-range-header small').allTextContents(),
      ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'],
    );
    assert.equal(
      await page
        .locator('revo-grid.workbench-grid')
        .evaluate(
          (grid) =>
            grid.columns.find((column) => column.prop === 'promo')?.columnType,
        ),
      'promotionCalendar',
    );
    const timeline = page.getByRole('group', {
      name: 'Promotion calendar for Alder Summit Boot',
    });
    assert.equal(await timeline.getByRole('button').count(), 26);
    const firstWeek = timeline.getByRole('button').first();
    assert.match(
      await firstWeek.getAttribute('aria-label'),
      /Week ending Apr 19/,
    );
    assert.match(
      await timeline.getByRole('button').last().getAttribute('aria-label'),
      /Week ending Oct 11/,
    );
    await firstWeek.focus();
    await page.keyboard.press('Enter');
    await page
      .getByRole('dialog', { name: 'Week ending Apr 19' })
      .getByText('Profit', { exact: true })
      .waitFor();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Close', exact: true })
      .click();
    const { productFixtures } =
      await import('../src/examples/products/data/product-fixtures.ts');
    const fixture = productFixtures.find(
      (row) => row.label === 'Alder Summit Boot',
    );
    const salesFor = (weeks) =>
      Math.round(
        fixture.weeks.slice(-weeks).reduce((total, week) => total + week[0], 0),
      );
    await page.getByRole('button', { name: '4W, last 4 weeks' }).click();
    await page.waitForFunction(
      async (expected) =>
        Math.round(
          (await document.querySelector('revo-grid').getVisibleSource())[0]
            ?.revenue,
        ) === expected,
      salesFor(4),
    );
    await page.waitForFunction(async (expected) => {
      const rows = await document.querySelector('revo-grid').getVisibleSource();
      const row = rows.find(item => item.label === 'Alder Summit Boot');
      return Math.round(row?.revenue) === expected;
    }, salesFor(4));
    await page.waitForTimeout(300);
    ridge = await product('Alder Summit Boot');
    assert.equal(Math.round(ridge.revenue), salesFor(4));
    assert.ok(['On Track', 'At Risk', 'Off Track'].includes(ridge.status));
    await page.getByRole('button', { name: '26W, last 26 weeks' }).click();
    await page.waitForFunction(
      async (expected) =>
        Math.round(
          (await document.querySelector('revo-grid').getVisibleSource())[0]
            ?.revenue,
        ) === expected,
      salesFor(26),
    );
    await page.waitForTimeout(300);
    ridge = await product('Alder Summit Boot');
    assert.equal(Math.round(ridge.revenue), salesFor(26));
    assert.equal(ridge.status, 'On Track');
    assert.equal((await product('Tidal Camp Sandal')).status, 'On Track');
    assert.ok((await product('Tidal Camp Sandal')).score >= 0);
    assert.equal(
      await page.getByRole('button', { name: 'Settings', exact: true }).count(),
      0,
    );
    await page.getByRole('button', { name: '13W, last 13 weeks' }).click();
    await page.waitForFunction(
      async () =>
        Math.round(
          (await document.querySelector('revo-grid').getVisibleSource())[0]
            ?.revenue,
        ) === 467954,
    );
    const revenue = page
      .locator('.rgHeaderCell')
      .filter({ hasText: 'Revenue' })
      .first();
    await revenue.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Sort ascending', exact: true })
      .click();
    await page.waitForFunction(
      async () =>
        (await document.querySelector('revo-grid').getVisibleSource())[0]
          ?.revenue === 0,
    );
    await revenue.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Sort descending', exact: true })
      .click();
    await page.waitForFunction(async () => {
      const rows = await document.querySelector('revo-grid').getVisibleSource();
      return (
        rows.length > 2 &&
        rows[0].revenue >= rows[1].revenue &&
        rows[1].revenue >= rows[2].revenue
      );
    });
    await page
      .locator('.rv-pagination-panel')
      .getByRole('button', { name: 'Page 2', exact: true })
      .click();
    await page.waitForFunction(
      async () =>
        (await document.querySelector('revo-grid').getVisibleSource()).length >
        0,
    );
    await revenue.click();
    await page
      .locator('.rv-context-menu:visible')
      .getByRole('menuitem', { name: 'Clear sort', exact: true })
      .click();
    await page.waitForFunction(
      async () =>
        (await document.querySelector('revo-grid').getVisibleSource())[1]
          ?.label === 'Fernbank Walking Boot',
    );
    await page.getByRole('searchbox').fill('Alder Summit Boot');
    await page.waitForFunction(
      async () =>
        (await document.querySelector('revo-grid').getVisibleSource())
          .length === 1,
    );
    assert.equal((await rows())[0].label, 'Alder Summit Boot');
  } finally {
    await page.close();
  }
});

test('product paging and page size work on mobile', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    await page
      .locator('.product-page-info')
      .getByText('1 - 10 of 29 products')
      .waitFor();
    await page
      .locator('.rv-pagination-panel')
      .getByRole('button', { name: 'Page 2', exact: true })
      .click();
    await page
      .locator('.product-page-info')
      .getByText('11 - 20 of 29 products')
      .waitFor();
    await chooseSelect(page.getByLabel('Rows per page'), '25');
    await page
      .locator('.product-page-info')
      .getByText('1 - 25 of 29 products')
      .waitFor();
    await page.waitForFunction(
      async () =>
        (await document.querySelector('revo-grid').getVisibleSource())
          .length === 25,
    );
    await page.getByRole('searchbox').fill('Alder Summit Boot');
    await page
      .locator('.product-page-info')
      .getByText('1 - 1 of 1 products')
      .waitFor();
    await page
      .getByRole('button', { name: 'Open Alder Summit Boot' })
      .waitFor();
    await page.getByRole('searchbox').clear();
    await page
      .locator('.product-page-info')
      .getByText('1 - 25 of 29 products')
      .waitFor();
    assert.equal(await page.getByRole('searchbox').inputValue(), '');
  } finally {
    await page.close();
  }
});

test('product status line displays shared legends without reset', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(6000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    const footer = page.locator('.rv-grid-status-line');
    assert.equal(
      await footer.locator('.rv-grid-status-line__sort').innerText(),
      '',
    );
    assert.equal(
      await footer.getByRole('button', { name: 'Reset View' }).count(),
      0,
    );
    assert.equal(
      await footer
        .getByRole('list', { name: 'Promo Calendar legend' })
        .locator('.rv-legend__item')
        .count(),
      3,
    );
    assert.equal(
      await footer
        .getByRole('list', { name: 'Revenue Trend legend' })
        .locator('[data-marker="line"]')
        .count(),
      2,
    );
    await page.waitForFunction(() => {
      const root = document.querySelector('.workbench--product-kpis');
      const lines = [
        ...root.querySelectorAll('.rv-comparison-sparkline__line'),
      ].map((line) => line.getAttribute('stroke'));
      return (
        lines.includes(
          root.style.getPropertyValue('--demo-chart-primary').trim(),
        ) &&
        lines.includes(
          root.style.getPropertyValue('--demo-chart-secondary').trim(),
        )
      );
    });
    const colors = await page
      .locator('.workbench--product-kpis')
      .evaluate((root) => {
        const primary = root.style
          .getPropertyValue('--demo-chart-primary')
          .trim();
        const secondary = root.style
          .getPropertyValue('--demo-chart-secondary')
          .trim();
        const legend = root.querySelector(
          '[aria-label="Revenue Trend legend"]',
        );
        const promoLegend = root.querySelector(
          '[aria-label="Promo Calendar legend"]',
        );
        const lines = [
          ...root.querySelectorAll('.rv-comparison-sparkline__line'),
        ].map((line) => line.getAttribute('stroke'));
        return {
          primary,
          secondary,
          lines,
          current: legend.children[0].style.getPropertyValue(
            '--rv-legend-marker-color',
          ),
          prior: legend.children[1].style.getPropertyValue(
            '--rv-legend-marker-color',
          ),
          promo: promoLegend.children[0].style.getPropertyValue(
            '--rv-legend-marker-color',
          ),
        };
      });
    assert.equal(colors.current, colors.primary);
    assert.equal(colors.prior, colors.secondary);
    assert.equal(colors.promo, colors.secondary);
    assert.ok(
      colors.lines.includes(colors.primary) &&
        colors.lines.includes(colors.secondary),
    );
    const footerBox = await footer.boundingBox();
    const paginationBox = await page
      .locator('.rv-pagination-panel')
      .boundingBox();
    assert.ok(Math.abs(footerBox.y + footerBox.height - paginationBox.y) <= 1);
  } finally {
    await page.close();
  }
});

test('product columns remain resizable without appearance settings', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(6000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    await page
      .getByRole('button', { name: 'Open Alder Summit Boot' })
      .waitFor();
    assert.equal(
      await page.getByRole('button', { name: 'Settings', exact: true }).count(),
      0,
    );
    const header = page
      .locator('.rgHeaderCell')
      .filter({ hasText: /^Revenue Trend$/ })
      .first();
    const handle = await header.locator('.resizable-r').boundingBox();
    await page.mouse.move(handle.x + 3, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + 33, handle.y + handle.height / 2, {
      steps: 8,
    });
    await page.mouse.up();
    await page.waitForFunction(
      () =>
        Math.round(
          [...document.querySelectorAll('.rgHeaderCell')]
            .find((el) => el.textContent.trim() === 'Revenue Trend')
            ?.getBoundingClientRect().width ?? 0,
        ) === 269,
    );
  } finally {
    await page.close();
  }
});

test('product profile shows promotions, records decisions and recomputes edited costs', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    await page.getByRole('button', { name: 'Open Alder Summit Boot' }).click();
    const dialog = page.getByRole('dialog');
    assert.match(
      await dialog.getByRole('region', { name: 'Performance' }).innerText(),
      /\$468\.0K.*\$238\.6K.*5\.3%.*15\.5%/s,
    );
    await dialog.getByRole('tab', { name: 'Promotions' }).click();
    const promotions = dialog.getByRole('table', {
      name: 'Alder Summit Boot promotions',
    });
    assert.match(
      await promotions.innerText(),
      /Community Weekend.*\$72\.8K.*−\$3\.4K/s,
    );
    assert.match(
      await promotions.innerText(),
      /Lift margin \+\$5\.1K, subsidy −\$8\.5K/,
    );
    const decisionTrigger = dialog.getByText('Set Decision', { exact: true });
    await decisionTrigger.click();
    await dialog
      .getByRole('menuitem', { name: 'Stop Promos', exact: true })
      .focus();
    await page.keyboard.press('Escape');
    assert.equal(
      await decisionTrigger.evaluate((node) => node.parentElement.open),
      false,
    );
    assert.equal(
      await decisionTrigger.evaluate((node) => node === document.activeElement),
      true,
    );
    await decisionTrigger.click();
    await dialog
      .getByRole('menuitem', { name: 'Stop Promos', exact: true })
      .click();
    await dialog.getByRole('tab', { name: 'Activity' }).click();
    assert.match(await dialog.innerText(), /Decision set to Stop Promos/);
    const decisionToast = dialog
      .locator('.rv-toast')
      .filter({ hasText: 'Decision updated.' });
    await decisionToast
      .getByRole('button', { name: 'Undo', exact: true })
      .click();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Open Alder Summit Boot' }).click();
    assert.match(
      await dialog.getByRole('region', { name: 'Details' }).innerText(),
      /No Change/,
    );
    await dialog.getByText('Set Decision', { exact: true }).click();
    const capTrigger = dialog.getByText('Cap Discount', { exact: true });
    await capTrigger.click();
    await dialog.getByRole('menuitem', { name: '25%', exact: true }).focus();
    await page.keyboard.press('Escape');
    assert.equal(
      await capTrigger.evaluate((node) => node.parentElement.open),
      false,
    );
    assert.equal(
      await capTrigger.evaluate((node) => node === document.activeElement),
      true,
    );
    await capTrigger.click();
    await dialog.getByRole('menuitem', { name: '25%', exact: true }).click();
    assert.match(
      await dialog.getByRole('region', { name: 'Details' }).innerText(),
      /Cap at 25%/,
    );
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page.getByRole('button', { name: 'Open Alder Summit Boot' }).click();
    await dialog.getByRole('button', { name: 'Edit Product' }).click();
    const landed = dialog.getByRole('spinbutton', {
      name: 'Landed Cost',
      exact: true,
    });
    const initialLanded = Number(await landed.inputValue());
    await dialog.getByRole('button', { name: 'Increase Landed Cost' }).click();
    assert.equal(Number(await landed.inputValue()), initialLanded + 1);
    await landed.fill('50');
    await dialog.getByRole('button', { name: 'Save Changes' }).click();
    const savedToast = dialog
      .locator('.rv-toast')
      .filter({ hasText: 'Product saved.' });
    await savedToast.waitFor();
    assert.equal((await savedToast.locator('svg').count()) >= 1, true);
    assert.equal(
      await savedToast
        .locator('..')
        .locator('..')
        .getAttribute('data-position'),
      'top-center',
    );
    assert.equal(await page.locator('.workbench-notice').count(), 0);
    assert.match(
      await dialog.getByRole('region', { name: 'Performance' }).innerText(),
      /\$169\.5K/,
    );
    await dialog.getByRole('tab', { name: 'Activity' }).click();
    assert.match(await dialog.innerText(), /Landed cost set to 50% of list/);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    const ridge = (
      await page
        .locator('revo-grid')
        .evaluate((grid) => grid.getVisibleSource())
    ).find((item) => item.label === 'Alder Summit Boot');
    assert.equal(Math.round(ridge.profit), 238626);
    await page
      .getByRole('button', { name: 'Open Harbor Loop Running Shoe' })
      .click();
    await dialog.getByRole('tab', { name: 'Activity' }).click();
    assert.match(await dialog.innerText(), /Inventory plan reviewed.*Oct 4/s);
  } finally {
    await page.close();
  }
});

test('new product starts without sales and supports keyboard tabs', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    await page.getByRole('button', { name: 'Add Product' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Product name').fill('New Sample Product');
    await dialog.getByLabel('List Price').fill('100');
    await dialog
      .getByRole('button', { name: 'Add Product', exact: true })
      .click();
    assert.match(await dialog.innerText(), /No sales/i);
    await dialog.getByRole('tab', { name: 'Overview' }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(
      await dialog
        .getByRole('tab', { name: 'Promotions' })
        .getAttribute('aria-selected'),
      'true',
    );
    assert.match(await dialog.innerText(), /0 events, 0 weeks on promo/);
  } finally {
    await page.close();
  }
});

test('product reporting periods use the shared segmented switch', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(6000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    const group = page.getByRole('group', { name: 'Reporting period' });
    const current = group.getByRole('button', { name: '13W, last 13 weeks' });
    await current.waitFor();
    assert.equal(await current.getAttribute('aria-pressed'), 'true');
    await current.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      () =>
        document
          .querySelector(
            '[aria-label="Reporting period"] [aria-label="26W, last 26 weeks"]',
          )
          ?.getAttribute('aria-pressed') === 'true',
    );
    await page.getByText(/26 weeks to Oct 11/).waitFor();
    await group.getByRole('button', { name: '4W, last 4 weeks' }).click();
    await page.getByText(/4 weeks to Oct 11/).waitFor();
  } finally {
    await page.close();
  }
});

test('product action menu uses the shared menu and supports delete undo', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(6000);
    await page.goto(url.replace('#campaign-performance', '#product-kpis'));
    await page.getByRole('button', { name: 'Open Alder Summit Boot' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('summary[aria-label="Product actions"]').click();
    const menu = dialog.getByRole('menu', { name: 'Product actions' });
    await menu.getByRole('menuitem', { name: 'Delete product' }).focus();
    await page.keyboard.press('Escape');
    assert.equal(
      await dialog
        .locator('summary[aria-label="Product actions"]')
        .evaluate((node) => node.parentElement.open),
      false,
    );
    await dialog.locator('summary[aria-label="Product actions"]').click();
    await menu.getByRole('menuitem', { name: 'Delete product' }).click();
    await page
      .getByRole('dialog', { name: 'Delete record?' })
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page
      .getByRole('button', { name: 'Open Alder Summit Boot' })
      .waitFor();
  } finally {
    await page.close();
  }
});
