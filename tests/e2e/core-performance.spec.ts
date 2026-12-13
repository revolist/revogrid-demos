import { expect, test, type Page } from '@playwright/test';

test('core demo separates preparation, grid paint, and scroll measurements', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(process.env.CORE_DEMO_PATH ?? '/core/demo/');

  const metrics = page.getByRole('region', {
    name: 'Browser performance metrics',
  });
  await expect(metrics).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Reset view' }).click();
  const rowCountSelect = page.locator('.hr-select').first();
  await expect(rowCountSelect).toHaveValue('100000');
  await expect(rowCountSelect.locator('option')).toHaveText([
    '1,000 rows × 100 columns',
    '10,000 rows × 100 columns',
    '100,000 rows × 100 columns',
    '1,000,000 rows × 100 columns',
  ]);
  await expect(
    metrics
      .locator('.hr-performance-metric', { hasText: 'Data preparation' })
      .locator('strong'),
  ).not.toHaveText('N/A');
  await expect(
    metrics
      .locator('.hr-performance-metric', { hasText: 'Grid apply to paint' })
      .locator('strong'),
  ).not.toHaveText('N/A');
  await expect(
    metrics
      .locator('.hr-performance-metric', { hasText: 'Dataset' })
      .locator('strong'),
  ).toHaveText('100,000 × 100');
  const scrollMetric = metrics
    .locator('.hr-performance-metric', { hasText: 'Scroll' })
    .locator('strong');
  await expect(scrollMetric).toHaveText('Scroll to measure');

  const metricHelp = metrics.getByRole('button', { name: /^About / });
  await expect(metricHelp).toHaveCount(5);
  await metricHelp.first().focus();
  await expect(metrics.getByRole('tooltip').first()).toBeVisible();

  await page.locator('.hr-select').first().selectOption('1000');
  await expect(
    metrics
      .locator('.hr-performance-metric', { hasText: 'Dataset' })
      .locator('strong'),
  ).toHaveText('1,000 × 100');

  await page.getByRole('button', { name: 'Save view' }).click();
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.reload();
  await expect(page.locator('.hr-select').first()).toHaveValue('1000');
  await expect(page.getByText('Saved locally')).toBeVisible();

  const grid = page.locator('revo-grid').first();
  await grid.hover();
  for (let i = 0; i < 6; i += 1) {
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(50);
  }
  await expect(scrollMetric).toContainText('FPS');
  const measuredScrollFps = await scrollMetric.textContent();
  await page.waitForTimeout(300);
  await expect(scrollMetric).toHaveText(measuredScrollFps ?? '');

  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect(page.locator('.hr-select').first()).toHaveValue('100000');
  await expect(page.getByText('View reset')).toBeVisible();
  expect(errors).toEqual([]);
});

test('core demo keeps the grid usable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 620 });
  await page.goto(process.env.CORE_DEMO_PATH ?? '/core/demo/');

  const grid = page.locator('revo-grid').first();
  const gridWrapper = page.locator('.hr-grid-wrapper').first();
  const performance = page.getByRole('region', {
    name: 'Browser performance metrics',
  });
  await expect(grid).toBeVisible({ timeout: 15_000 });
  await expect(performance).toBeAttached();

  const gridBox = await gridWrapper.boundingBox();
  const performanceBox = await performance.boundingBox();

  expect(gridBox?.height).toBeGreaterThanOrEqual(300);
  expect(performanceBox?.y).toBeGreaterThanOrEqual(
    (gridBox?.y ?? 0) + (gridBox?.height ?? 0),
  );
});

test('saving a sorted view remains saved after sorting settles', async ({
  page,
}) => {
  await page.goto(process.env.CORE_DEMO_PATH ?? '/core/demo/');
  const grid = page.locator('revo-grid').first();
  await expect(grid).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.hr-loading-overlay')).toHaveCount(0, {
    timeout: 30_000,
  });
  await grid.getByRole('columnheader', { name: /^Name/ }).first().click();
  await page.getByRole('button', { name: 'Save view' }).click();
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Saved locally')).toBeVisible();
  const nameHeader = grid.getByRole('columnheader', { name: /^Name/ }).first();
  await expect(nameHeader).toHaveClass(/asc/);
  await nameHeader.click();
  await expect(page.getByText('Unsaved changes')).toBeVisible();
});

async function selectDataSource(page: Page, rowCount: string) {
  const grid = page.locator('revo-grid').first();
  await expect(
    grid.getByRole('columnheader', { name: /^Name/ }).first(),
  ).toBeVisible();
  await expect(page.locator('.hr-loading-overlay')).toHaveCount(0, {
    timeout: 30_000,
  });
  await page
    .getByRole('combobox', { name: 'Data Source', exact: true })
    .click();
  await page
    .getByRole('option', {
      name: `${rowCount} rows × 100 columns`,
      exact: true,
    })
    .click();
  await expect(page.locator('.hr-loading-overlay')).toHaveCount(0, {
    timeout: 30_000,
  });
}

async function changeColumnLayout(page: Page) {
  const grid = page.locator('revo-grid').first();
  const name = grid.getByRole('columnheader', { name: /^Name/ }).first();
  const company = grid.getByRole('columnheader', { name: /^Company/ }).first();
  const resizeHandle = name.locator('.resizable-r');
  await resizeHandle.waitFor();
  const handle = (await resizeHandle.boundingBox())!;
  const handleX = handle.x + handle.width / 2;
  const handleY = handle.y + handle.height / 2;
  await page.mouse.move(handleX, handleY);
  await page.mouse.down();
  await page.mouse.move(handleX + 60, handleY, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await name.boundingBox())?.width ?? 0))
    .toBe(270);

  const first = (await name.boundingBox())!;
  const second = (await company.boundingBox())!;
  await page.mouse.move(
    second.x + second.width / 2,
    second.y + second.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(first.x + 30, first.y + first.height / 2, {
    steps: 10,
  });
  await page.mouse.up();
  return async () => {
    const [nameBox, companyBox] = await Promise.all([
      name.boundingBox(),
      company.boundingBox(),
    ]);
    return {
      companyFirst: !!(companyBox && nameBox && companyBox.x < nameBox.x),
      nameWidth: Math.round(nameBox?.width ?? 0),
    };
  };
}

test('saved view keeps the resized and reordered columns after reload', async ({
  page,
}) => {
  await page.goto(process.env.CORE_DEMO_PATH ?? '/core/demo/');
  await selectDataSource(page, '1,000');
  const readLayout = await changeColumnLayout(page);
  const expected = { companyFirst: true, nameWidth: 270 };
  await expect.poll(readLayout).toEqual(expected);
  await page.getByRole('button', { name: 'Save view' }).click();
  await expect(page.getByText('Saved locally')).toBeVisible();
  await expect.poll(readLayout).toEqual(expected);
  await page.reload();
  await expect(page.getByText('Saved locally')).toBeVisible();
  await expect.poll(readLayout).toEqual(expected);
});

test('saved view uses the displayed layout after changing Data Source', async ({
  page,
}) => {
  await page.goto(process.env.CORE_DEMO_PATH ?? '/core/demo/');
  await selectDataSource(page, '1,000');
  const readLayout = await changeColumnLayout(page);
  await expect.poll(readLayout).toEqual({ companyFirst: true, nameWidth: 270 });

  await selectDataSource(page, '10,000');
  const expected = { companyFirst: false, nameWidth: 210 };
  await expect.poll(readLayout).toEqual(expected);
  await page.getByRole('button', { name: 'Save view' }).click();
  await expect(page.getByText('Saved locally')).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('combobox', { name: 'Data Source', exact: true }),
  ).toContainText('10,000 rows');
  await expect.poll(readLayout).toEqual(expected);
});
