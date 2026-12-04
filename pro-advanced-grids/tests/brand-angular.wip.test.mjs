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
    configFile: 'tests/brand-angular.config.ts',
    mode: 'angular',
    build: {
      outDir: 'dist/brand-angular',
    },
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  url = `${server.resolvedUrls.local[0]}tests/brand-angular.html#brand-scorecard`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server)
    await new Promise((resolve, reject) =>
      server.httpServer.close((error) => (error ? reject(error) : resolve())),
    );
});

test('brand review queue combines trim and exit calls and follows search', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    const queue = page.getByRole('button', {
      name: /Review trim and exit calls/,
    });
    assert.match(await queue.getAttribute('aria-label'), /2 brands/);
    await queue.click();
    assert.equal(await queue.getAttribute('aria-pressed'), 'true');
    await page.getByText(/2 brands • 12 styles/).waitFor();
    await page.getByRole('searchbox').fill('Sora');
    await page.getByText(/1 brand •/).waitFor();
    assert.match(await queue.getAttribute('aria-label'), /1 brand$/);
  } finally {
    await page.close();
  }
});

test('brand portfolio benchmark stays pinned while scrolling brands', async () => {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    const grid = page.locator('revo-grid.workbench-grid');
    const header = page
      .locator('.brand-column-summary')
      .filter({ hasText: 'Portfolio' });
    await header.waitFor();
    const columns = await grid.evaluate((element) => element.columns);
    assert.equal(
      columns.find((column) => column.prop === 'portfolio').pin,
      'colPinStart',
    );
    assert.equal(
      columns.findIndex((column) => column.prop === 'portfolio'),
      columns.findIndex((column) => column.prop === 'label') + 1,
    );
    const before = await header.boundingBox();
    await grid.evaluate((element) => element.scrollToColumnProp('spread'));
    const after = await header.boundingBox();
    assert.ok(Math.abs(before.x - after.x) < 1);
  } finally {
    await page.close();
  }
});

test('brand style chart plots individual contributions and responds to mode and filters', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    await page.getByRole('button', { name: 'Styles', exact: true }).click();
    assert.equal(
      await selectValue(page.getByLabel('Charted metric')),
      'Profit per Style',
    );
    const fieldline = page.getByRole('group', {
      name: 'Wildhaven profit by style',
    });
    await fieldline.waitFor();
    assert.equal(await fieldline.locator('i').count(), 8);
    assert.equal(await page.locator('.brand-style-chart i.loss').count(), 4);
    assert.match(
      await page.locator('.brand-month-summary').innerText(),
      /Styles\s*44\s*At a loss\s*4\s*Best style/s,
    );
    await page.getByRole('searchbox').fill('Wildhaven');
    await page.waitForFunction(() =>
      document
        .querySelector('.brand-month-summary')
        ?.textContent.includes('8At a loss1'),
    );
    await page.getByRole('button', { name: 'Months', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Charted metric"]')?.getAttribute('data-value') === 'Net Sales');
    assert.equal(
      await selectValue(page.getByLabel('Charted metric')),
      'Net Sales',
    );
    await page
      .getByRole('img', { name: 'Wildhaven monthly range for Net Sales' })
      .waitFor();
    await chooseSelect(page.getByLabel('Charted metric'), 'Profit per Style');
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(button => button.textContent.trim() === 'Styles' && button.getAttribute('aria-pressed') === 'true'));
    assert.equal(
      await page
        .getByRole('button', { name: 'Styles', exact: true })
        .getAttribute('aria-pressed'),
      'true',
    );
  } finally {
    await page.close();
  }
});

test('brand profile exposes style and monthly data, buy call, navigation and export', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    acceptDownloads: true,
  });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    await page.getByRole('button', { name: 'Open Wildhaven' }).click();
    const dialog = page.getByRole('dialog');
    assert.match(await dialog.innerText(), /portfolio-001/);
    assert.match(
      await dialog
        .getByRole('region', { name: 'Against the Portfolio' })
        .innerText(),
      /Net Sales.*\$1\.64M.*\$11\.37M/s,
    );
    await dialog.getByRole('button', { name: 'Next brand' }).click();
    assert.match(await dialog.innerText(), /Morrow Trail/);
    await dialog.getByRole('button', { name: 'Previous brand' }).click();
    await dialog
      .getByRole('group', { name: 'Next season call' })
      .getByRole('button', { name: 'Hold' })
      .click();
    assert.equal(
      await dialog
        .getByRole('group', { name: 'Next season call' })
        .getByRole('button', { name: 'Hold' })
        .getAttribute('aria-pressed'),
      'true',
    );
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page.getByRole('button', { name: 'Open Wildhaven' }).click();
    assert.equal(
      await dialog
        .getByRole('group', { name: 'Next season call' })
        .getByRole('button', { name: 'Grow' })
        .getAttribute('aria-pressed'),
      'true',
    );
    await dialog.getByRole('tab', { name: 'Styles' }).click();
    const table = dialog.getByRole('table', { name: 'Wildhaven styles' });
    assert.match(await table.innerText(), /Orbit Trail Jacket/s);
    assert.match(
      await table.getByRole('row', { name: /Mistral Trek Boot/ }).innerText(),
      /Footwear/,
    );
    assert.match(
      await table.getByRole('row', { name: /Tide Travel Pack/ }).innerText(),
      /Packs/,
    );
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
    await dialog.getByRole('tab', { name: 'Months' }).click();
    assert.match(
      await dialog
        .getByRole('table', { name: 'Wildhaven by month' })
        .innerText(),
      /Oct 2025.*\$/s,
    );
    await dialog.getByRole('tab', { name: 'Details' }).click();
    assert.match(await dialog.innerText(), /Rafael Costa/);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: 'Export CSV' }).click(),
    ]);
    assert.equal(download.suggestedFilename(), 'wildhaven-scorecard.csv');
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    assert.equal(await selectValue(dialog.getByLabel('Tier')), 'Own Label');
    await chooseSelect(dialog.getByLabel('Tier'), 'Partner');
    await dialog.getByRole('button', { name: 'Save Changes' }).click();
    await dialog.getByRole('tab', { name: 'Details' }).click();
    assert.match(await dialog.innerText(), /Partner/);
    assert.match(await dialog.innerText(), /8 styles/);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Open Sora Outdoor' }).click();
    await dialog.getByRole('tab', { name: 'Styles' }).click();
    const lossPoint = dialog
      .locator('.brand-profile__category-track i.loss')
      .first();
    assert.match(await lossPoint.getAttribute('title'), /−\$/);
    const position = await lossPoint.evaluate((element) => ({
      point: parseFloat(element.style.left),
      zero: parseFloat(element.parentElement.style.getPropertyValue('--zero')),
    }));
    assert.ok(position.point < position.zero);
  } finally {
    await page.close();
  }
});

test('brand drawer creates an onboarding brand with no invented sales', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    page.setDefaultTimeout(10000);
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    await page.getByRole('button', { name: 'Add Brand' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Brand name').fill('New Example');
    await dialog.getByRole('button', { name: 'Create Brand' }).click();
    await dialog.getByRole('tab', { name: 'Overview' }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(
      await dialog
        .getByRole('tab', { name: 'Styles' })
        .getAttribute('aria-selected'),
      'true',
    );
    assert.match(await dialog.innerText(), /No styles yet/);
    await dialog.getByRole('tab', { name: 'Months' }).click();
    assert.match(await dialog.innerText(), /No sales yet/);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('searchbox').fill('New Example');
    await page.getByRole('button', { name: 'Open New Example' }).waitFor();
  } finally {
    await page.close();
  }
});

test('brand scorecard keeps overall rate rankings pinned and updates them with filters', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    const footer = page.locator(
      'revo-grid.workbench-grid revogr-data[type="rowPinEnd"]',
    );
    await footer.getByText('Overall rank', { exact: true }).waitFor();
    for (const selector of [
      '.rv-visual-summary',
      '.rv-visual-section',
      '.rv-visual-cell__text',
      '.rv-visual-decision',
      '.rv-strip-plot',
    ]) {
      await page.locator(selector).first().waitFor();
    }
    const collapse = page.getByRole('button', { name: 'Collapse Sales' });
    assert.equal(await collapse.getAttribute('aria-expanded'), 'true');
    assert.equal(await collapse.locator('.rv-expand-icon').count(), 1);
    await collapse.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Expand Sales' }).waitFor();
    await page.getByRole('button', { name: 'Expand Sales' }).click();
    await page.getByRole('button', { name: 'Collapse Sales' }).waitFor();
    const ranks = () => footer.locator('.brand-overall-rank').allTextContents();
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          'revogr-data[type="rowPinEnd"] .brand-overall-rank',
        ).length === 7,
    );
    assert.deepEqual(await ranks(), [
      '1st',
      '2nd',
      '3rd',
      '4th',
      '5th',
      '6th',
      '7th',
    ]);
    await page.getByRole('searchbox').fill('Wildhaven');
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          'revogr-data[type="rowPinEnd"] .brand-overall-rank',
        ).length === 1,
    );
    assert.deepEqual(await ranks(), ['1st']);
  } finally {
    await page.close();
  }
});

test('brand spread charts put better values to the right and omit missing comparisons', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    const fieldline = page.locator(
      '.rv-strip-plot__point[title^="Wildhaven · 8.5%"]',
    );
    const tarnwick = page.locator(
      '.rv-strip-plot__point[title^="Morrow Trail · 9.4%"]',
    );
    await fieldline.waitFor();
    assert.ok(
      parseFloat(await fieldline.evaluate((el) => el.style.left)) >
        parseFloat(await tarnwick.evaluate((el) => el.style.left)),
    );
    assert.equal(
      await page
        .locator('.rv-strip-plot__point[title^="Morrow Trail · 0.0%"]')
        .count(),
      0,
    );
    assert.ok((await page.locator('.rv-strip-plot__reference').count()) > 0);
    const dot = page.locator('.rv-strip-plot__point').first();
    assert.ok(await dot.getAttribute('title'));
    await dot.hover();
    await dot.evaluate((el) =>
      el.getAnimations().forEach((animation) => animation.finish()),
    );
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
  } finally {
    await page.close();
  }
});

test('brand section and overall labels remain visible', async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    const rail = page.locator('.brand-section').first();
    await rail.waitFor();
    const overall = page.locator('.brand-overall-label');
    await overall.waitFor();
    assert.ok(
      await overall.evaluate((node) => {
        const content = node.getBoundingClientRect(),
          cell = node.parentElement.getBoundingClientRect();
        return content.left >= cell.left - 1 && content.right <= cell.right + 1;
      }),
    );
    if (process.env.DEMO_SCREENSHOT_PATH)
      await page.screenshot({ path: process.env.DEMO_SCREENSHOT_PATH });
  } finally {
    await page.close();
  }
});

test('brand scorecard compact section control exposes its expanded state', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    const collapse = page.getByRole('button', { name: 'Collapse Sales' });
    await collapse.waitFor();
    assert.equal(await collapse.getAttribute('aria-expanded'), 'true');
    await collapse.click();
    const expand = page.getByRole('button', { name: 'Expand Sales' });
    await expand.waitFor();
    assert.equal(await expand.getAttribute('aria-expanded'), 'false');
  } finally {
    await page.close();
  }
});

test('brand scorecard search shortcut focuses search without intercepting typing', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    await page.getByRole('button', { name: 'Open Wildhaven' }).waitFor();
    await page.keyboard.press('/');
    assert.equal(
      await page
        .getByRole('searchbox')
        .evaluate((el) => el === document.activeElement),
      true,
    );
    await page.keyboard.type('a/b');
    assert.equal(await page.getByRole('searchbox').inputValue(), 'a/b');
  } finally {
    await page.close();
  }
});

test('collapsed brand sections fit their rank and expand control in one row', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    for (const name of ['Sales', 'Margin', 'Customers', 'Stock']) {
      await page.getByRole('button', { name: `Collapse ${name}` }).click();
      const action = page.getByRole('button', { name: `Expand ${name}` });
      await action.waitFor();
      const section = page
        .locator('.brand-section-compact')
        .filter({ has: action });
      assert.equal(
        await section.locator('.rv-visual-section__title').innerText(),
        name,
      );
      assert.match(
        await section.locator('.rv-visual-section__value').innerText(),
        /^\d+ of \d+$/,
      );
      const bounds = await section.boundingBox();
      for (const element of [
        action,
        section.locator('.rv-visual-section__title'),
        section.locator('.rv-visual-section__value'),
      ]) {
        const child = await element.boundingBox();
        assert.ok(
          child.y >= bounds.y - 1 &&
            child.y + child.height <= bounds.y + bounds.height + 1,
          `${name} content fits within the collapsed row`,
        );
      }
      assert.equal(await section.locator('.brand-leaders').count(), 0);
    }
    await page.getByRole('button', { name: 'Expand Sales' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Collapse Sales' }).waitFor();
    assert.ok(
      (await page.locator('.brand-section.sales .brand-leaders').count()) > 0,
    );
  } finally {
    await page.close();
  }
});

test('brand range and style charts expose their real data in tooltips', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url.replace('#campaign-performance', '#brand-scorecard'));
    await chooseSelect(page.getByLabel('Charted metric'), 'Markdown');
    const range = page.getByRole('img', {
      name: 'Aster Peak monthly range for Markdown',
    });
    await range.waitFor();
    await range.hover();
    const tooltip = page.getByRole('tooltip');
    await tooltip.waitFor();
    assert.match(
      await tooltip.innerText(),
      /Aster Peak[\s\S]*Markdown by month[\s\S]*Highest, .*\s+[\d.]+%[\s\S]*Median month\s+[\d.]+%[\s\S]*Lowest, .*\s+[\d.]+%/,
    );
    assert.equal(
      await tooltip.locator('.rv-metric-history__marker').count(),
      3,
    );
    await page.mouse.move(1, 1);
    await tooltip.waitFor({ state: 'hidden' });
    await range.focus();
    await tooltip.waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await tooltip.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Styles', exact: true }).click();
    const plot = page.getByRole('group', { name: 'Wildhaven profit by style' });
    const point = plot.locator('i[role="button"]').first();
    await point.hover();
    await point.evaluate((el) =>
      el.getAnimations().forEach((animation) => animation.finish()),
    );
    await tooltip.waitFor({ state: 'visible' });
    assert.match(
      await tooltip.innerText(),
      /Wildhaven[\s\S]*Profit[\s\S]*Orders/,
    );
  } finally {
    await page.close();
  }
});

