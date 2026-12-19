import { expect, test } from '@playwright/test';

const featureSlugs = ['pivot', 'gantt', 'kanban', 'scheduler'];
const retainedSlugs = [
  'ai-agent',
  'advanced-grids',
  'category-forecast',
  'core-project-portfolio',
  'core',
  'excel',
  'ecommerce',
  'project-table',
  'filtering',
  'infinity-scroll',
  'column-collapse',
  'data-grid-context-menu',
  'row-master',
  'audit-history',
  'tree-data',
  'planning',
  'construction-operations',
  'production-planning',
  'erp-planning',
];

test('gallery is complete, keyboard navigable, and responsive', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'See what you can build',
  );
  for (const section of [
    'Analytics & business',
    'Planning & workflows',
    'Grid features',
  ]) {
    await expect(page.getByRole('heading', { name: section })).toBeVisible();
  }
  await expect(
    page.getByRole('heading', { name: 'Kanban Workflow Board' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Resource Scheduler/ }),
  ).toHaveAttribute('href', '/scheduler/demo/');
  await expect(
    page.getByRole('heading', { name: 'Pivot Table & Charts' }),
  ).toBeVisible();
  const scenarios = page.locator('.showcase-card a[href^="/examples/"]');
  await expect(scenarios).toHaveCount(13);
  const manifest = await (await page.request.get('/manifest.json')).json();
  await expect(page.locator('.showcase-card')).toHaveCount(
    manifest.showcases.length - 1 + (await scenarios.count()),
  );
  await expect(
    page
      .getByRole('region', { name: 'Analytics & business' })
      .getByRole('link', { name: /Excel Workbook/ }),
  ).toHaveAttribute('href', '/excel-workbook/demo/');
  const preview = scenarios.first().locator('img');
  await expect(preview).toHaveCSS('filter', 'grayscale(1)');
  await expect
    .poll(() =>
      preview.evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await scenarios.first().click();
  await expect(page.locator('revo-grid').first()).toBeVisible();
  await expect(page.locator('.workbench-nav')).toHaveCount(0);
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(page.locator('.header-bar')).toBeInViewport();
  await expect(page.locator('.header-bar')).toHaveCSS('position', 'sticky');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.showcase-card').first()).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect
    .poll(() =>
      page
        .locator('body')
        .evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe('rgb(9, 9, 9)');
  expect(errors).toEqual([]);
});

test('each advanced grid opens directly without the combined navigation', async ({
  page,
}) => {
  await page.goto('/');
  const links = await page
    .locator('.showcase-card a[href^="/examples/"]')
    .evaluateAll((elements) =>
      elements.map(
        (element) => (element as HTMLAnchorElement).getAttribute('href')!,
      ),
    );
  expect(links).toHaveLength(12);
  expect(new Set(links).size).toBe(12);
  for (const link of links) {
    await page.goto(link);
    await expect(page.locator('.workbench-content')).toHaveAttribute(
      'data-example-id',
      link.split('/')[2],
    );
    await expect(page.locator('revo-grid').first()).toBeVisible();
    await expect(page.locator('.workbench-nav')).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator('.workbench-content')).toHaveAttribute(
    'data-example-id',
    links.at(-1)!.split('/')[2],
  );
  await expect(page.locator('revo-grid').first()).toBeVisible();
  await page.goto('/advanced-grids/demo/#campaign-performance');
  await expect(page.locator('.workbench-content')).toHaveAttribute(
    'data-example-id',
    'campaign-performance',
  );
  await expect(page.locator('revo-grid').first()).toBeVisible();
});

test('standalone campaign and forecast demos fit within padded viewport', async ({
  page,
}) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [url, selector] of [
      ['/examples/campaign-performance/', '.workbench'],
      ['/category-forecast/demo/', '.forecast'],
    ]) {
      await page.goto(url);
      await expect(page.locator('revo-grid').first()).toBeVisible();
      const bounds = await page.locator(selector).first().boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeCloseTo(20, 0);
      expect(bounds!.width).toBeCloseTo(width - 40, 0);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(824);
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBeLessThanOrEqual(844);
    }
  }
});

test('catalog demo hosts fit within padded viewport without page overflow', async ({
  page,
}) => {
  test.setTimeout(120_000);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const slug of [...featureSlugs, ...retainedSlugs]) {
      await page.goto(`/${slug}/demo/`);
      const grid = page.locator('revo-grid').first();
      await expect(grid, slug).toBeVisible();
      const sharedFrame = page.locator('.standalone-demo-shell');
      if (await sharedFrame.count()) {
        await expect(
          sharedFrame.locator('.standalone-demo-shell__heading h1'),
          slug,
        ).toBeVisible();
        const heading = await sharedFrame
          .locator('.standalone-demo-shell__heading')
          .boundingBox();
        const frame = await sharedFrame
          .locator('.standalone-demo-shell__body')
          .boundingBox();
        expect(heading!.y + heading!.height - frame!.y, slug).toBeCloseTo(
          16,
          0,
        );
      } else {
        await expect(
          page.locator('.demo-shell__heading').first(),
          slug,
        ).toBeVisible();
      }
      const container = page
        .locator('.standalone-demo-shell__body, #app > :is(section, div)')
        .first();
      const bounds = await container.boundingBox();
      expect(bounds, slug).not.toBeNull();
      expect(bounds!.x, slug).toBeCloseTo(20, 0);
      expect(bounds!.width, slug).toBeCloseTo(width - 40, 0);
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
        slug,
      ).toBeLessThanOrEqual(844);
    }
  }
});

test('ecommerce workspace uses a compact shared frame and retains controls', async ({
  page,
}) => {
  await page.goto('/ecommerce/demo/');
  await expect(
    page.getByRole('heading', { name: 'E-commerce Analytics' }),
  ).toBeVisible();
  await expect(page.locator('.ecommerce-heading')).toBeHidden();
  await expect(page.locator('.ecommerce-toolbar')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Export', exact: true }).locator('img'),
  ).toHaveAttribute('src', /(?:download|data:image\/svg\+xml)/);
  await expect(page.locator('.ecommerce-grid > .group-panel')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await expect(page.locator('.ecommerce-grid > .group-panel')).toHaveCSS(
    'border-top-width',
    '0px',
  );
  await expect(page.locator('.ecommerce-grid revogr-header').first()).toHaveCSS(
    'border-bottom-width',
    '1px',
  );
  await expect(page.locator('.ecommerce-table revo-grid')).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search customers' });
  await search.fill('no-such-customer-xyz');
  await expect(page.locator('.ecommerce-empty')).toBeVisible();
  await search.fill('');
  await expect(page.locator('.ecommerce-empty')).toBeHidden();
  await page.getByRole('combobox', { name: 'Column view' }).click();
  await page.getByRole('option', { name: 'All fields', exact: true }).click();
  await expect(page.locator('.ecommerce-shell')).toHaveAttribute(
    'data-view',
    'all',
  );
  const header = page.locator('revogr-header .rgHeaderCell[data-rgcol="3"]');
  await expect(header).toBeVisible();
  const divider = await header.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return {
      content: style.content,
      width: style.width,
      color: style.backgroundColor,
      pointerEvents: style.pointerEvents,
    };
  });
  expect(divider).toEqual({
    content: '""',
    width: '1px',
    color: 'rgb(229, 231, 235)',
    pointerEvents: 'none',
  });
  const spacing = await header.locator('.summary-container').evaluate((el) => {
    const container = el.getBoundingClientRect();
    const cell = el.closest('.rgHeaderCell')!.getBoundingClientRect();
    const label = el
      .parentElement!.querySelector('.summary-header-content')!
      .getBoundingClientRect();
    return {
      left: container.left - cell.left,
      right: cell.right - container.right,
      labelTop: label.top - cell.top,
    };
  });
  expect(spacing.left).toBeGreaterThanOrEqual(10);
  expect(spacing.right).toBeGreaterThanOrEqual(10);
  expect(spacing.labelTop).toBeGreaterThanOrEqual(0);
  const sizing = await page
    .locator('revo-grid.ecommerce-grid')
    .evaluate((grid) => {
      const id = grid
        .querySelector('.summary-header-box[data-value="Customer ID"]')!
        .closest('.rgHeaderCell')!;
      const customer = grid
        .querySelector('.summary-header-box[data-value="Customer"]')!
        .closest('.rgHeaderCell')!;
      const city = grid.querySelector(
        '.summary-header-box[data-value="City"] .summary-percentage-content',
      )!;
      const summary = city.closest('.summary-container')!;
      return {
        idWidth: id.getBoundingClientRect().width,
        customerWidth: customer.getBoundingClientRect().width,
        cityScroll: city.scrollHeight - city.clientHeight,
        summaryBottom:
          summary.getBoundingClientRect().bottom -
          city.getBoundingClientRect().bottom,
      };
    });
  expect(sizing.idWidth).toBeGreaterThanOrEqual(150);
  expect(sizing.customerWidth).toBeGreaterThanOrEqual(220);
  expect(sizing.cityScroll).toBeLessThanOrEqual(1);
  expect(sizing.summaryBottom).toBeGreaterThanOrEqual(8);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await expect(search).toBeVisible();
});

test('ecommerce alternates rows in light and dark themes after filtering', async ({
  page,
}) => {
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/ecommerce/demo/');
    const grid = page.locator('revo-grid.ecommerce-grid');
    await expect(grid).toHaveClass(/rg-row-odd-plugin/);
    const striped = grid
      .locator('revogr-data[type="rgRow"] .rgRow[row-stripe] .rgCell')
      .first();
    const plain = grid
      .locator('revogr-data[type="rgRow"] .rgRow:not([row-stripe]) .rgCell')
      .first();
    await expect(striped).toBeVisible();
    const stripeColor = await striped.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    const plainColor = await plain.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    expect(stripeColor).not.toBe(plainColor);
    await page
      .getByRole('searchbox', { name: 'Search customers' })
      .fill('Fiona');
    await expect(striped).toBeVisible();
    expect(
      await striped.evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe(stripeColor);
  }
});

test('pivot demo uses a rounded header and workspace', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/pivot/demo/');
    await expect(
      page.getByRole('heading', { name: 'Pivot Table & Charts' }),
    ).toBeVisible();
    await expect(page.locator('.pivot-demo-shell__heading')).toHaveCSS(
      'background-color',
      'rgb(248, 248, 248)',
    );
    await expect(page.locator('.pivot-demo-shell__heading')).toHaveCSS(
      'border-top-left-radius',
      '16px',
    );
    const panel = page.locator('.pivot-demo-shell__body');
    const headingBounds = await page
      .locator('.pivot-demo-shell__heading')
      .boundingBox();
    const panelBounds = await panel.boundingBox();
    expect(
      headingBounds!.y + headingBounds!.height - panelBounds!.y,
    ).toBeCloseTo(16, 0);
    await expect(panel.locator('revo-grid').first()).toBeVisible();
    const bounds = await panel.boundingBox();
    expect(bounds!.width).toBeCloseTo(width - 40, 0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(824);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(844);
    await page.getByRole('button', { name: 'Expand workspace' }).click();
    await expect(page.locator('.financial-pivot-showcase')).toHaveAttribute(
      'data-expanded',
      'true',
    );
    await page.getByRole('button', { name: 'Exit expanded workspace' }).click();
  }
});

test('AI assistant uses the shared demo shell', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/ai-agent/demo/');
    await expect(
      page.getByRole('heading', { name: 'AI Grid Assistant' }),
    ).toBeVisible();
    await expect(page.locator('.ai-demo-shell')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    );
    await expect(page.locator('.ai-demo-shell__heading')).toHaveCSS(
      'background-color',
      'rgb(248, 248, 248)',
    );
    await expect(page.locator('.ai-demo-shell__heading')).toHaveCSS(
      'border-top-left-radius',
      '16px',
    );
    const panel = page.locator('.ai-demo-shell > .standalone-demo-shell__body');
    const headingBounds = await page
      .locator('.ai-demo-shell__heading')
      .boundingBox();
    const panelBounds = await panel.boundingBox();
    expect(
      headingBounds!.y + headingBounds!.height - panelBounds!.y,
    ).toBeCloseTo(16, 0);
    await expect(panel.locator('revo-grid')).toBeVisible();
    await expect(
      panel.getByRole('complementary', { name: 'AI assistant' }),
    ).toBeVisible();
    const bounds = await panel.boundingBox();
    expect(bounds!.width).toBeCloseTo(width - 40, 0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(824);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(844);
  }
});

test('search and category filters work together and can be cleared', async ({
  page,
}) => {
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search examples' });
  const groups = page.getByRole('group', { name: 'Filter by category' });
  const results = page.getByRole('status');
  await expect(page.locator('.catalog-search .rv-search-input')).toHaveCount(1);
  await expect(groups).toHaveClass(/rv-segmented-switch/);
  await expect(results).toHaveText('33 examples');
  await expect(results).toHaveClass(/visually-hidden/);
  await expect(
    page.locator('.catalog-count, .showcase-group-heading > span'),
  ).toHaveCount(0);
  await groups.getByRole('button', { name: 'All examples' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    groups.getByRole('button', { name: 'Analytics & business' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(results).toHaveText('13 examples');
  await groups.getByRole('button', { name: 'Planning & workflows' }).click();
  await expect(
    groups.getByRole('button', { name: 'Planning & workflows' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(results).toHaveText('10 examples');
  await search.fill('kanban workflow');
  await expect(results).toHaveText('1 example');
  await expect(
    page.getByRole('heading', { name: 'Kanban Workflow Board' }),
  ).toBeVisible();
  await search.fill('no matching example 5738');
  await expect(results).toHaveText('0 examples');
  await expect(page.getByText('No examples match your search.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toBeFocused();
  await expect(results).toHaveText('33 examples');
  await expect(
    groups.getByRole('button', { name: 'All examples' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('a showcase card opens its demo and the old route redirects', async ({
  page,
}) => {
  await page.goto('/');
  const scheduler = page.getByRole('link', { name: /Resource Scheduler/ });
  await expect(scheduler).toHaveAttribute('href', '/scheduler/demo/');
  await scheduler.click();
  await expect(page).toHaveURL(/\/scheduler\/demo\/$/);
  await expect(page.locator('revo-grid').first()).toBeVisible({
    timeout: 15_000,
  });
  await page.goto('/scheduler/?example=calendar#week');
  await expect(page).toHaveURL(/\/scheduler\/demo\/\?example=calendar#week$/);
});

test('gallery follows the system theme and remembers a theme choice', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await expect(page.locator('.hero-frameworks img')).toHaveCount(4);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(9, 9, 9)',
  );
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Switch to light theme' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
});

for (const slug of [...featureSlugs, ...retainedSlugs, 'excel-workbook']) {
  test(`${slug} legacy route opens its demo`, async ({ page }) => {
    await page.goto(`/${slug}/`);
    await expect(page).toHaveURL(new RegExp(`/${slug}/demo/`));
    await expect(page.locator('revo-grid').first()).toBeVisible({
      timeout: 15_000,
    });
  });
}

test('tree keeps the active ancestor pinned as users scroll expanded branches', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 300 });
  await page.goto('/tree-data/demo/');

  const toolbar = page.getByRole('group', { name: 'Tree actions' });
  const grid = page.locator('revo-grid');
  const pinnedRows = grid.locator('revogr-data[type="rowPinStart"]');
  const bodyScroller = grid.locator(
    'revogr-viewport-scroll.rgCol:not([row-header]) .vertical-inner',
  );
  const expand = toolbar.getByRole('button', { name: 'Expand all' });
  const collapse = toolbar.getByRole('button', { name: 'Collapse all' });
  const exportButton = toolbar.getByRole('button', { name: 'Export to Excel' });
  const member = grid.getByText('Eva Green', { exact: true });

  await collapse.click();
  await expect(member).toHaveCount(0);
  await expand.focus();
  await page.keyboard.press('Enter');
  await expect(member).toBeVisible();

  await bodyScroller.hover();
  await page.mouse.wheel(0, 130);
  await expect(
    pinnedRows.getByText('Maya Chen', { exact: true }),
  ).toBeVisible();
  await bodyScroller.hover();
  await page.mouse.wheel(0, 600);
  await expect(
    pinnedRows.getByText('Ava Martin', { exact: true }),
  ).toBeVisible();
  await expect(pinnedRows.getByText('Maya Chen', { exact: true })).toHaveCount(
    0,
  );
  await bodyScroller.hover();
  await page.mouse.wheel(0, -600);
  await expect(pinnedRows.getByText('Ava Martin', { exact: true })).toHaveCount(
    0,
  );

  await expect(
    pinnedRows.getByText('Maya Chen', { exact: true }),
  ).toBeVisible();
  await bodyScroller.hover();
  await page.mouse.wheel(0, -130);
  await expect(pinnedRows.getByText('Maya Chen', { exact: true })).toHaveCount(
    0,
  );

  const download = page.waitForEvent('download');
  await exportButton.click();
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
});

test('project table Hide columns labels remain legible in both themes', async ({
  page,
}) => {
  await page.goto('/project-table/demo/');
  const trigger = page.getByLabel('Hide columns');
  const menu = page.locator('.project-grid-menu__panel--columns');

  for (const dark of [false, true]) {
    await page.evaluate((dark) => {
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    }, dark);
    await trigger.click();
    await expect(menu.getByRole('checkbox')).toHaveCount(11);
    const contrast = await menu.evaluate((panel) => {
      const luminance = (color: string) => {
        const channels = color.match(/\d+(?:\.\d+)?/g)!.slice(0, 3);
        const rgb = channels.map((channel) => Number(channel) / 255);
        const [red, green, blue] = rgb.map((value) =>
          value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
        );
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const surface = luminance(getComputedStyle(panel).backgroundColor);
      return Array.from(
        panel.querySelectorAll('label span:last-child'),
        (label) => {
          const text = luminance(getComputedStyle(label).color);
          return (
            (Math.max(surface, text) + 0.05) / (Math.min(surface, text) + 0.05)
          );
        },
      );
    });
    expect(Math.min(...contrast)).toBeGreaterThanOrEqual(4.5);
    const budget = menu.getByRole('checkbox', { name: 'Budget', exact: true });
    await budget.uncheck();
    await expect(budget).not.toBeChecked();
    await budget.check();
    await expect(budget).toBeChecked();
    await trigger.click();
  }
});

test('construction gallery route keeps the canonical TypeScript build and current scoped styles', async ({
  page,
}) => {
  await page.goto('/construction-operations/demo/');

  const shell = page.locator('.construction-fabrication');
  const projectLink = shell
    .locator('.construction-fabrication__project-link')
    .first();
  await expect(shell).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('construction-operations-grid')).toHaveCount(0);
  await expect(projectLink).toHaveCSS('color', 'rgb(29, 78, 216)');
  await expect(
    shell.locator('.rowHeaders .revo-drag-icon').first(),
  ).toBeHidden();
});

test('audit history attributes a live edit and appends it to the ledger', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/audit-history/demo/');

  const grid = page.locator('revo-grid');
  const customerCell = grid
    .locator('.rgCell[data-rgcol="1"][data-rgrow="0"]')
    .first();
  await expect(page.locator('.rv-audit-history-panel')).toBeVisible({
    timeout: 15_000,
  });
  await customerCell.dblclick();
  await grid.locator('input').fill('Northwind Labs');
  await page.keyboard.press('Enter');

  await expect
    .poll(() =>
      grid.evaluate(async (element) => {
        const plugins = await (element as HTMLRevoGridElement).getPlugins();
        const audit = plugins.find(
          (plugin) =>
            typeof (plugin as { getRecords?: unknown }).getRecords ===
            'function',
        ) as
          | {
              getRecords: () => Array<{
                changes: Array<{ newValue?: unknown }>;
              }>;
            }
          | undefined;
        return audit?.getRecords().length;
      }),
    )
    .toBe(5);
  const latestValue = await grid.evaluate(async (element) => {
    const plugins = await (element as HTMLRevoGridElement).getPlugins();
    const audit = plugins.find(
      (plugin) =>
        typeof (plugin as { getRecords?: unknown }).getRecords === 'function',
    ) as {
      getRecords: () => Array<{ changes: Array<{ newValue?: unknown }> }>;
    };
    return audit.getRecords().at(-1)?.changes[0]?.newValue;
  });
  expect(latestValue).toBe('Northwind Labs');
  expect(errors).toEqual([]);
});

test('filtering showcase composes global search, filter badges, and Clear All responsively', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/filtering/demo/');

  const explorer = page.getByRole('region', {
    name: 'Advanced Filtering: Order Explorer',
  });
  const grid = explorer.locator('revo-grid');
  const count = explorer.locator('.order-explorer__count');
  await expect(grid).toBeVisible({ timeout: 15_000 });
  await expect(grid.locator('revogr-header .column-icon')).toHaveCount(9);

  const orderDate = grid
    .locator('revogr-header .rgHeaderCell', { hasText: 'Order date' })
    .first();
  expect((await orderDate.boundingBox())?.width).toBeGreaterThanOrEqual(179);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(explorer).toBeVisible();
  await expect(explorer.getByRole('listitem')).toHaveCount(2);

  await explorer.getByRole('button', { name: 'Try example' }).click();
  await expect(
    explorer.getByRole('searchbox', { name: 'Search all visible columns' }),
  ).toHaveValue('Lisbon pending');
  await expect
    .poll(async () => count.textContent())
    .not.toBe('1,000 of 1,000 orders');

  await explorer.getByRole('button', { name: 'Clear All' }).click();
  await expect(explorer.getByRole('listitem')).toHaveCount(0);
  await expect(count).toHaveText('1,000 of 1,000 orders');
  expect(errors).toEqual([]);
});
