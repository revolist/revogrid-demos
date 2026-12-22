import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const defaultUrl = '/excel-workbook/demo/';
const workbookUrl = process.env.EXCEL_WORKBOOK_DEMO_URL ?? defaultUrl;
const { Workbook } = createRequire(resolve('pro-excel-workbook/package.json'))(
  'exceljs',
);

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map((error) => error.stack)).toEqual([]);
});

const sheet = (page: Page, name: string) =>
  page
    .getByRole('button', { name, exact: true })
    .and(
      page.getByRole('navigation', { name: 'Worksheets' }).getByRole('button'),
    );
const grid = (page: Page) => page.locator('revo-grid.northstar-grid');
const address = (page: Page) =>
  page.getByRole('textbox', { name: 'Cell address' });
const formula = (page: Page) =>
  page.locator('.northstar-formula-host:not([inert]) input');
const cell = (page: Page, column: number, row: number) =>
  grid(page)
    .locator(
      `revogr-data[type="rgRow"] .rgCell[data-rgcol="${column}"][data-rgrow="${row - 1}"]`,
    )
    .last();

async function open(page: Page) {
  await page.goto(workbookUrl);
  await expect(grid(page)).toHaveAttribute('aria-label', 'Budget');
}

async function goTo(page: Page, destination: string) {
  const box = address(page);
  await box.fill(destination);
  await box.press('Enter');
}

async function previewWorksheetMove(page: Page, source: Locator, target: Locator) {
  const start = (await source.boundingBox())!;
  const end = (await target.boundingBox())!;
  const y = end.y + end.height / 2;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + 8, y, { steps: 8 });
  await page.mouse.move(end.x + 9, y);
}

async function ownedValues(page: Page, row: number, props: string[]) {
  return grid(page).evaluate(
    async (element, { row, props }) => {
      const source = await (element as HTMLRevoGridElement).getSource();
      return props.map((prop) => source[row - 1][prop]);
    },
    { row, props },
  );
}

async function paste(page: Page, text: string) {
  await page.evaluate((text) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    document.activeElement?.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, text);
}

test('adding and renaming a worksheet keeps the workbook description visible', async ({
  page,
}) => {
  await open(page);
  const description = page.getByText(
    'Edit a cell. Four linked sheets recalculate instantly.',
  );
  await expect(description).toBeVisible();
  const headerActions = page.locator(
    '.northstar-heading > .workbench-header-host-actions',
  );
  await expect(headerActions).toBeEmpty();
  await headerActions.evaluate((slot) => {
    const button = slot.ownerDocument.createElement('button');
    button.textContent = 'Host action';
    slot.append(button);
  });
  const add = page.getByRole('button', { name: 'Add worksheet' });
  const iconOffset = await add.evaluate((button) => {
    const icon = button.querySelector('svg')!.getBoundingClientRect();
    const label = button.lastElementChild!.getBoundingClientRect();
    return icon.top + icon.height / 2 - label.top - label.height / 2;
  });
  expect(Math.abs(iconOffset)).toBeLessThan(1);
  await add.click();
  const addedSheet = sheet(page, 'Sheet1');
  await expect(addedSheet).toHaveAttribute('aria-pressed', 'true');
  await expect(grid(page)).toHaveAttribute('aria-label', 'Sheet1');
  await expect(description).toBeVisible();
  await expect(
    headerActions.getByRole('button', { name: 'Host action' }),
  ).toBeVisible();

  await addedSheet.dblclick();
  const rename = page.getByRole('textbox', { name: 'Worksheet name' });
  const bounds = await addedSheet.boundingBox();
  await rename.fill('FY2027 Operating Scenario');
  const editor = await rename.boundingBox();
  expect(await addedSheet.boundingBox()).toEqual(bounds);
  expect(editor!.x).toBeGreaterThanOrEqual(bounds!.x);
  expect(editor!.x + editor!.width).toBeLessThanOrEqual(
    bounds!.x + bounds!.width,
  );
  await rename.press('Enter');
  await expect(sheet(page, 'FY2027 Operating Scenario')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(grid(page)).toHaveAttribute(
    'aria-label',
    'FY2027 Operating Scenario',
  );
  await expect(description).toBeVisible();
});

test('the worksheet list stays accessible when tabs scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const browse = page.getByRole('combobox', { name: 'All worksheets' });
  const menu = page.getByRole('listbox', { name: 'All worksheets' });
  const icon = browse.locator('.rv-worksheet-tabs__browse-icon svg');
  const tooltip = page.getByRole('tooltip').filter({ hasText: 'All worksheets' });
  await expect(icon).toBeVisible();
  await browse.hover();
  await expect(tooltip).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
  await browse.focus();
  await expect(tooltip).toBeVisible();
  await browse.press('Enter');
  await expect(tooltip).toBeHidden();
  await expect(icon).toBeVisible();
  const { alignment, fitsSlot } = await browse.evaluate((trigger) => {
    const button = trigger.getBoundingClientRect();
    const slot = trigger
      .closest('.rv-worksheet-tabs__browse')!
      .getBoundingClientRect();
    const icon = trigger
      .querySelector('.rv-worksheet-tabs__browse-icon svg')!
      .getBoundingClientRect();
    return {
      alignment: [
        icon.x + icon.width / 2 - button.x - button.width / 2,
        icon.y + icon.height / 2 - button.y - button.height / 2,
      ],
      fitsSlot:
        button.left >= slot.left &&
        button.top >= slot.top &&
        button.right <= slot.right &&
        button.bottom <= slot.bottom,
    };
  });
  expect(fitsSlot).toBe(true);
  expect(alignment.map(Math.abs).every((offset) => offset < 1)).toBe(true);
  await expect(
    menu.getByRole('option', { name: 'Budget', selected: true }),
  ).toBeVisible();
  const columns = await menu.getByRole('option').evaluateAll((options) =>
    options.map((option) => {
      const swatch = option.querySelector('.rv-worksheet-tab-picker__swatch')!;
      return [
        swatch.getBoundingClientRect().x,
        swatch.nextElementSibling!.getBoundingClientRect().x,
      ];
    }),
  );
  expect(
    columns.every(
      ([swatch, label]) => swatch === columns[0][0] && label === columns[0][1],
    ),
  ).toBe(true);
  await menu.getByRole('option', { name: 'Forecast' }).click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Forecast');
  await expect(sheet(page, 'Forecast')).toBeInViewport();
  await browse.click();
  await expect(
    menu.getByRole('option', { name: 'Forecast', selected: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(browse).toBeFocused();
});

test('dragging a tab updates the worksheet list order and preserves its color', async ({
  page,
}) => {
  await open(page);
  await expect(sheet(page, 'Budget')).toHaveAccessibleDescription('1 note');
  await expect(sheet(page, 'Revenue')).not.toHaveAttribute('aria-description');
  const budget = sheet(page, 'Budget');
  await previewWorksheetMove(page, sheet(page, 'Forecast'), budget);
  await page.mouse.up();
  const nav = page.getByRole('navigation', { name: 'Worksheets' });
  await expect(nav.getByRole('button', { pressed: true })).toHaveText(/Budget/);
  const browse = page.getByRole('combobox', { name: 'All worksheets' });
  await browse.click();
  const list = page.getByRole('listbox', { name: 'All worksheets' });
  await expect(list.getByRole('option')).toHaveText([
    'Forecast',
    '✓Budget',
    'Revenue',
    'Expenses',
  ]);
  const forecast = list.getByRole('option', { name: 'Forecast' });
  const budgetOption = list.getByRole('option', { name: 'Budget' });
  expect((await budgetOption.boundingBox())!.y).toBeGreaterThan(
    (await forecast.boundingBox())!.y,
  );
  await expect(forecast.locator('.rv-worksheet-tab-picker__swatch')).toHaveCSS(
    'background-color',
    'rgb(124, 58, 237)',
  );
  await page.keyboard.press('Escape');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const exported = new Workbook();
  await exported.xlsx.load(await readFile(await (await download).path()));
  expect(
    exported.worksheets.map((entry: { name: string }) => entry.name),
  ).toEqual(['Forecast', 'Budget', 'Revenue', 'Expenses']);
});

test('moving a worksheet from its context menu slides the affected tabs in both directions', async ({
  page,
}) => {
  await open(page);
  const nav = page.getByRole('navigation', { name: 'Worksheets' });
  // Give the browser test time to sample the real animation on a busy runner.
  await nav.evaluate((element) =>
    element.style.setProperty('--rv-ui-motion-normal', '10s'),
  );
  const positions = () =>
    nav.evaluate((element) =>
      Array.from(element.children, (tab) => ({
        name: tab.querySelector('button')!.firstChild!.textContent,
        x: tab.getBoundingClientRect().x,
      })),
    );
  const seek = (progress: number) =>
    nav.evaluate((element, progress) => {
      for (const animation of element.getAnimations({ subtree: true })) {
        const duration = animation.effect?.getComputedTiming().duration;
        if (typeof duration === 'number' && duration === 10_000) {
          animation.pause();
          animation.currentTime = duration * progress;
        }
      }
    }, progress);

  const forecast = sheet(page, 'Forecast');
  for (const direction of ['left', 'right']) {
    const before = await positions();
    await forecast.click({ button: 'right' });
    await page.getByRole('menuitem', { name: `Move ${direction}` }).click();
    await seek(0);
    const start = await positions();
    await seek(0.25);
    const during = await positions();
    await seek(1);
    const end = await positions();
    const expectedOrder =
      direction === 'left'
        ? ['Budget', 'Revenue', 'Forecast', 'Expenses']
        : ['Budget', 'Revenue', 'Expenses', 'Forecast'];
    expect(end.map(({ name }) => name)).toEqual(expectedOrder);
    for (const [index, tab] of end.entries()) {
      const previous = before.find(({ name }) => name === tab.name)!.x;
      expect(start[index].x).toBeCloseTo(previous, 0);
      if (Math.abs(previous - tab.x) > 0.5) {
        expect(during[index].x).toBeGreaterThan(Math.min(previous, tab.x));
        expect(during[index].x).toBeLessThan(Math.max(previous, tab.x));
      } else {
        expect(during[index].x).toBeCloseTo(tab.x, 0);
      }
    }
    await expect(sheet(page, 'Budget')).toHaveAttribute('aria-pressed', 'true');
  }
});

test('tabs make room before a drop and return to normal when the drag is canceled', async ({
  page,
}) => {
  await open(page);
  const nav = page.getByRole('navigation', { name: 'Worksheets' });
  const budget = sheet(page, 'Budget');
  const revenue = sheet(page, 'Revenue');
  const tabs = nav.locator('.rv-worksheet-tabs__tab');
  const originalOrder = await tabs.allTextContents();
  const animations = () =>
    nav.evaluate((element) =>
      element.getAnimations({ subtree: true }).filter(({ effect }) =>
        effect instanceof KeyframeEffect &&
        effect.getKeyframes().some(
          (keyframe) => keyframe.translate != null || keyframe.transform != null,
        ),
      ).length,
    );
  await nav.evaluate((element) =>
    element.style.setProperty('--rv-ui-motion-normal', '10s'),
  );
  const budgetBox = (await budget.boundingBox())!;
  const revenueBox = (await revenue.boundingBox())!;
  const x = revenueBox.x + 8;
  const y = revenueBox.y + 18;
  const forecast = sheet(page, 'Forecast');
  const originalForecastX = (await forecast.boundingBox())!.x;
  const preview = nav.locator('[data-insertion-preview]');
  const tabX = (tab: typeof budget) =>
    tab.evaluate((element) => Math.round(element.getBoundingClientRect().x));
  const forecastGap = async () => Math.abs((await tabX(forecast)) - Math.round(budgetBox.x));
  await page.addStyleTag({
    content: '[data-drag-motion] .rv-worksheet-tabs__tab { transition-duration: 650ms; }',
  });

  await previewWorksheetMove(page, forecast, budget);
  await expect(preview).toContainText('Forecast');
  await expect.poll(animations).toBeGreaterThan(0);
  await expect.poll(forecastGap).toBeLessThanOrEqual(1);
  await expect.poll(() => tabX(budget)).toBeGreaterThan(Math.round(budgetBox.x));
  await expect(tabs).toHaveText(originalOrder);
  await expect(budget).toHaveAttribute('aria-pressed', 'true');

  // Move within the same destination after the tabs slide to catch hit-test feedback loops.
  await page.mouse.move(budgetBox.x + 12, y);
  await expect(preview).toContainText('Forecast');
  await expect.poll(forecastGap).toBeLessThanOrEqual(1);

  await page.mouse.move(revenueBox.x + 8, y);
  await page.mouse.move(revenueBox.x + 9, y);
  await expect.poll(async () =>
    Math.abs((await tabX(forecast)) - Math.round(revenueBox.x)),
  ).toBeLessThanOrEqual(1);
  await expect(tabs).toHaveText(originalOrder);

  await page.mouse.move(x, y - 70);
  await expect(preview).toHaveCount(0);
  await expect.poll(() => tabX(budget)).toBe(Math.round(budgetBox.x));
  await page.mouse.up();
  await expect(nav.locator('[data-dragging]')).toHaveCount(0);
  await expect(tabs).toHaveText(originalOrder);
  await expect.poll(animations).toBe(0);
  expect(await tabX(forecast)).toBe(Math.round(originalForecastX));

  await previewWorksheetMove(page, budget, revenue);
  await page.mouse.up();
  await expect(tabs).toHaveText(originalOrder);
  expect(await animations()).toBe(0);

  // Keep the preview open until the tabs reach the gap, then drop there.
  await previewWorksheetMove(page, forecast, budget);
  await expect.poll(forecastGap).toBeLessThanOrEqual(1);
  await page.mouse.up();
  await expect(nav.locator('[data-insertion-preview], [data-dragging]')).toHaveCount(0);
  await expect(tabs).toHaveText([originalOrder[3], ...originalOrder.slice(0, 3)]);
  await expect.poll(forecastGap).toBeLessThanOrEqual(1);
});

test('worksheet reorder works without animation in a narrow layout with reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  const nav = page.getByRole('navigation', { name: 'Worksheets' });
  await nav.evaluate((element) =>
    element.style.setProperty('--rv-ui-motion-normal', '10s'),
  );
  await previewWorksheetMove(page, sheet(page, 'Revenue'), sheet(page, 'Budget'));
  await expect(nav.locator('[data-insertion-preview]')).toContainText('Revenue');
  expect(await nav.evaluate((element) =>
    element.getAnimations({ subtree: true }).length,
  )).toBe(0);
  await page.mouse.up();
  await expect(sheet(page, 'Budget')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('combobox', { name: 'All worksheets' }).click();
  const list = page.getByRole('listbox', { name: 'All worksheets' });
  await expect(list.getByRole('option')).toHaveText([
    'Revenue',
    '✓Budget',
    'Expenses',
    'Forecast',
  ]);
});

test('dragging a tab in a right-to-left strip previews and commits the same slot', async ({
  page,
}) => {
  await open(page);
  const nav = page.getByRole('navigation', { name: 'Worksheets' });
  await nav.evaluate((element) => { element.dir = 'rtl'; });
  const budget = sheet(page, 'Budget');
  const expenses = sheet(page, 'Expenses');
  const original = (await expenses.boundingBox())!.x;
  await previewWorksheetMove(page, budget, expenses);
  await expect(nav.locator('[data-insertion-preview]')).toContainText('Budget');
  await expect.poll(async () =>
    Math.abs((await budget.boundingBox())!.x - original),
  ).toBeLessThanOrEqual(1);
  await page.mouse.up();
  await expect(nav.locator('.rv-worksheet-tabs__tab')).toHaveText([
    'Revenue',
    'Expenses1',
    'Budget1',
    'Forecast1',
  ]);
  await expect(budget).toHaveAttribute('aria-pressed', 'true');
});

test('worksheet note counts update after a note is created and removed', async ({
  page,
}) => {
  await open(page);
  const budget = sheet(page, 'Budget');
  await expect(budget).toHaveAccessibleDescription('1 note');
  const badge = budget.locator('[data-worksheet-note-badge]');
  const tooltip = page.getByRole('tooltip').filter({ hasText: /notes?/ });
  await badge.hover();
  await expect(tooltip).toHaveText('1 note');
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
  const mutateNote = (remove: boolean) =>
    grid(page).evaluate(async (element, remove) => {
      const plugins = await (element as HTMLRevoGridElement).getPlugins();
      const notes = plugins.find(
        (plugin) => 'upsertNote' in plugin && 'removeNote' in plugin,
      ) as {
        upsertNote: (input: {
          target: { kind: string; rowKey: string; colProp: string };
          body: string;
        }) => Promise<unknown>;
        removeNote: (target: {
          kind: string;
          rowKey: string;
          colProp: string;
        }) => Promise<void>;
      };
      const target = { kind: 'cell', rowKey: 'Budget:4', colProp: 'B' };
      if (remove) await notes.removeNote(target);
      else
        await notes.upsertNote({ target, body: 'Review at the next meeting.' });
    }, remove);
  await mutateNote(false);
  await expect(budget).toHaveAccessibleDescription('2 notes');
  await badge.hover();
  await expect(tooltip).toHaveText('2 notes');
  await page.mouse.move(0, 0);
  await mutateNote(true);
  await expect(budget).toHaveAccessibleDescription('1 note');
});

test('deleting a worksheet requires confirmation and activates its neighbor', async ({
  page,
}) => {
  await open(page);
  await sheet(page, 'Revenue').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue');

  const remove = async () => {
    await sheet(page, 'Revenue').click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Delete worksheet' }).click();
    return page.getByRole('dialog', { name: 'Delete “Revenue”?' });
  };
  const first = await remove();
  await first.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(sheet(page, 'Revenue')).toHaveAttribute('aria-pressed', 'true');

  const second = await remove();
  await second.getByRole('button', { name: 'Delete worksheet' }).click();
  await expect(sheet(page, 'Revenue')).toHaveCount(0);
  await expect(sheet(page, 'Expenses')).toHaveAttribute('aria-pressed', 'true');
  await sheet(page, 'Budget').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Budget');
  expect(await ownedValues(page, 3, ['B'])).toEqual(['=#REF!']);
  await expect(cell(page, 1, 3)).toHaveText(/^#(?:REF!|ERROR)$/);

  for (const name of ['Expenses', 'Forecast']) {
    await sheet(page, name).press('Shift+F10');
    await page.getByRole('menuitem', { name: 'Delete worksheet' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete worksheet' })
      .click();
    await expect(sheet(page, name)).toHaveCount(0);
    await expect(grid(page)).toHaveAttribute('aria-label', 'Budget');
  }
  await sheet(page, 'Budget').click({ button: 'right' });
  await expect(
    page.getByRole('menuitem', { name: 'Delete worksheet' }),
  ).toBeDisabled();
});

for (const action of ['Hide', 'Delete']) {
  test(`${action} closes a formula draft whose worksheet becomes unavailable`, async ({
    page,
  }) => {
    await open(page);
    await goTo(page, 'B5');
    await formula(page).fill('=1+');
    await sheet(page, 'Revenue').click();
    await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue');
    const draft = page.locator('.northstar-reference-draft');
    await expect(draft).toHaveValue('=1+');

    await sheet(page, 'Budget').click({ button: 'right' });
    await page.getByRole('menuitem', { name: `${action} worksheet` }).click();
    if (action === 'Delete') {
      await page
        .getByRole('dialog', { name: 'Delete “Budget”?' })
        .getByRole('button', { name: 'Delete worksheet' })
        .click();
    }

    await expect(sheet(page, 'Budget')).toHaveCount(0);
    await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue');
    await expect(draft).toHaveCount(0);
    await goTo(page, 'B13');
    await expect(formula(page)).toHaveValue(/^=/);
  });
}

test('the tab menu duplicates, renames, colors, moves, hides, and restores a worksheet', async ({
  page,
}) => {
  await open(page);
  const action = async (name: string, label: string) => {
    await sheet(page, name).click({ button: 'right' });
    const item = page
      .getByRole('menu', { name: `Actions for ${name}` })
      .getByRole('menuitem', { name: label, exact: true });
    await expect(item.locator('[aria-hidden="true"] svg')).toBeVisible();
    await expect(item).toHaveCSS('font-weight', '400');
    await item.click();
  };

  await action('Revenue', 'Duplicate worksheet');
  await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue copy');
  expect(await ownedValues(page, 3, ['B'])).toEqual([9200]);

  await action('Revenue copy', 'Rename worksheet');
  const name = page.getByRole('textbox', { name: 'Worksheet name' });
  await name.fill('Scenario');
  await name.press('Enter');
  await expect(grid(page)).toHaveAttribute('aria-label', 'Scenario');

  await action('Scenario', 'Change color');
  const picker = page.getByRole('dialog', {
    name: 'Change Scenario tab color',
  });
  await picker.getByRole('radio', { name: 'Red', exact: true }).click();
  await expect(picker).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Change Scenario tab color: #E53935' }),
  ).toBeVisible();

  await action('Scenario', 'Move left');
  const tabs = page.getByRole('navigation', { name: 'Worksheets' });
  await expect(tabs.locator('.rv-worksheet-tabs__tab')).toHaveText([
    /Budget/,
    'Scenario',
    'Revenue',
    /Expenses/,
    /Forecast/,
  ]);
  await action('Scenario', 'Hide worksheet');
  await expect(sheet(page, 'Scenario')).toHaveCount(0);
  await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue');
  await action('Revenue', 'Show “Scenario”');
  await expect(grid(page)).toHaveAttribute('aria-label', 'Scenario');
  expect(await ownedValues(page, 3, ['B'])).toEqual([9200]);
});

test('the worksheet picker can restore a hidden sheet', async ({ page }) => {
  await open(page);
  await sheet(page, 'Revenue').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Hide worksheet' }).click();
  await expect(sheet(page, 'Revenue')).toHaveCount(0);

  await page.getByRole('combobox', { name: 'All worksheets' }).click();
  await page.getByRole('option', { name: 'Show “Revenue”' }).click();
  await expect(sheet(page, 'Revenue')).toHaveAttribute('aria-pressed', 'true');
  await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue');
});

test('worksheet changes preserve the edited cell, its calculation and its undo history', async ({
  page,
}) => {
  await open(page);
  await goTo(page, 'D18');
  await expect(formula(page)).toHaveValue(/8,?000/);
  await formula(page).fill('12000');
  await formula(page).press('Enter');
  await expect(cell(page, 3, 24)).toContainText('17,065');

  await sheet(page, 'Forecast').press('Enter');
  await expect(sheet(page, 'Forecast')).toBeFocused();
  await expect(cell(page, 6, 13)).toContainText('164,624');

  await sheet(page, 'Budget').press('Enter');
  await expect(address(page)).toHaveValue('D18');
  await expect(cell(page, 3, 18)).toContainText('12,000');
  await page.getByRole('button', { name: /^Undo/ }).first().click();
  await expect(cell(page, 3, 24)).toContainText('13,065');
  await page.getByRole('button', { name: /^Redo/ }).first().click();
  await expect(cell(page, 3, 24)).toContainText('17,065');
});

test('editing a duplicated expense keeps its monthly total and XLSX numeric', async ({
  page,
}) => {
  await open(page);
  const expenses = sheet(page, 'Expenses');
  await expenses.click();
  await expenses.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Duplicate worksheet' }).click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses copy');

  await cell(page, 3, 2).dblclick();
  const editor = grid(page).locator('revogr-edit input:visible');
  await editor.fill('4321');
  await editor.press('Enter');
  await expect.poll(() => ownedValues(page, 2, ['D'])).toEqual([4321]);
  await expect(cell(page, 3, 2)).toHaveText('€4,321');
  await expect(cell(page, 3, 15)).toHaveText('€16,471');

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const download = await pending;
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await download.path()));
  expect(saved.getWorksheet('Expenses copy').getCell('D2').value).toBe(4321);
  expect(saved.getWorksheet('Expenses copy').getCell('D15').result).toBe(16471);
  expect(saved.getWorksheet('Expenses').getCell('D2').value).toBe(4200);
});

test('the source pill follows the current formula after export and edit', async ({
  page,
}) => {
  await open(page);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  await (await pending).path();

  await goTo(page, 'B3');
  await expect(formula(page)).toHaveValue(/^=Revenue!/);
  await formula(page).fill('=Forecast!B8');
  await formula(page).press('Enter');
  await expect
    .poll(() => ownedValues(page, 3, ['B']))
    .toEqual(['=Forecast!B8']);
  await cell(page, 0, 3)
    .getByRole('button', { name: 'Open source on Forecast for Subscriptions' })
    .click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Forecast');
  await expect(address(page)).toHaveValue('B8');
});

test('a hidden source shows its status and becomes a link again when restored', async ({
  page,
}) => {
  await open(page);
  const budget = sheet(page, 'Budget');
  const expenses = sheet(page, 'Expenses');
  const source = page.getByRole('button', {
    name: 'Open source on Expenses for Vendor costs',
  });
  await expenses.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Hide worksheet' }).click();
  await expect(page.getByText('Expenses hidden', { exact: true })).toBeVisible();
  const costLabel = cell(page, 0, 22).getByText('Vendor costs', { exact: true });
  await expect.poll(() =>
    costLabel.evaluate((label) => label.scrollWidth <= label.clientWidth),
  ).toBe(true);
  await expect(source).toHaveCount(0);
  await expect(cell(page, 3, 22)).toContainText('16,350');

  await budget.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Show “Expenses”' }).click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses');
  await budget.click();
  await source.click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses');
  await expect(address(page)).toHaveValue('D15');
});

test('new formulas reference cells and ranges in other worksheets', async ({
  page,
}) => {
  await open(page);
  const enterFormula = async (value: string) => {
    await page
      .getByRole('button', { name: 'Edit formula', exact: true })
      .click();
    await formula(page).fill(value);
    await formula(page).press('Enter');
  };
  const enterNumber = async (row: number, value: number) => {
    await cell(page, 0, row).dblclick();
    const editor = grid(page).locator('revogr-edit input:visible');
    await editor.fill(String(value));
    await editor.press('Enter');
    await expect.poll(() => ownedValues(page, row, ['A'])).toEqual([value]);
  };
  await page.getByRole('button', { name: 'Add worksheet' }).click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Sheet1');
  for (const [row, value] of [[1, 24], [2, 18]]) {
    await cell(page, 0, row).click();
    await page.getByRole('combobox', { name: 'Category', exact: true }).click();
    await page.getByRole('option', { name: 'Number', exact: true }).click();
    await enterNumber(row, value);
  }

  await page.getByRole('button', { name: 'Add worksheet' }).click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Sheet2');
  await goTo(page, 'A1');
  await enterFormula('=Sheet1!A1');
  await expect(cell(page, 0, 1)).toHaveText('24');
  await goTo(page, 'A2');
  await enterFormula('=SUM(Sheet1!A1:A2)');
  await expect(cell(page, 0, 2)).toHaveText('42');

  await sheet(page, 'Sheet1').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Sheet1');
  await sheet(page, 'Sheet1').dblclick();
  const rename = page.getByRole('textbox', { name: 'Worksheet name' });
  await rename.fill('Vendor Plan');
  await rename.press('Enter');
  await sheet(page, 'Vendor Plan').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Vendor Plan');
  await enterNumber(1, 30);

  await sheet(page, 'Sheet2').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Sheet2');
  await expect(cell(page, 0, 1)).toHaveText('30');
  await expect(cell(page, 0, 2)).toHaveText('48');
  await goTo(page, 'A2');
  await expect(formula(page)).toHaveValue("=SUM('Vendor Plan'!A1:A2)");

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const downloaded = new Workbook();
  await downloaded.xlsx.load(await readFile(await (await pending).path()));
  expect(downloaded.getWorksheet('Sheet2').getCell('A2').value).toEqual({
    formula: "SUM('Vendor Plan'!A1:A2)",
    result: 48,
  });
});

test('paste, undo and range formatting preserve financial values and formulas', async ({
  page,
}) => {
  await open(page);
  await cell(page, 3, 18).click();
  await paste(page, '€12,000\t13,000\n1,500\t2,750');

  await expect
    .poll(() => ownedValues(page, 18, ['D', 'E']))
    .toEqual([12000, 13000]);
  await expect
    .poll(() => ownedValues(page, 19, ['D', 'E']))
    .toEqual([1500, 2750]);
  await expect(cell(page, 3, 24)).toContainText('15,765');
  await page.getByRole('button', { name: /^Undo/ }).first().click();
  await expect
    .poll(() => ownedValues(page, 18, ['D', 'E']))
    .toEqual([8000, 9500]);

  const first = (await cell(page, 3, 18).boundingBox())!;
  const last = (await cell(page, 3, 19).boundingBox())!;
  await page.mouse.move(first.x + 8, first.y + 8);
  await page.mouse.down();
  await page.mouse.move(last.x + 8, last.y + 8, { steps: 8 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Percent format' }).click();
  await expect(cell(page, 3, 18)).toContainText('%');
  await expect(cell(page, 3, 19)).toContainText('%');
});

test('Find moves the formula bar edit to the matched worksheet cell', async ({
  page,
}) => {
  await open(page);
  await goTo(page, 'D18');
  await expect(formula(page)).toHaveValue(/8,?000/);
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  const search = page.getByRole('searchbox', {
    name: 'Find in this sheet',
    exact: true,
  });
  await search.fill('Payroll');
  await page.getByRole('button', { name: 'Next match' }).click();
  await expect(address(page)).toHaveValue('A15');
  await search.press('Enter');
  await expect(address(page)).toHaveValue('A16');
  await search.press('Escape');
  await expect(formula(page)).toHaveValue('Payroll · Sales & success');

  await formula(page).fill('Updated sales payroll');
  await formula(page).press('Enter');
  await expect.poll(() => ownedValues(page, 16, ['A'])).toEqual([
    'Updated sales payroll',
  ]);
  expect(await ownedValues(page, 18, ['D'])).toEqual([8000]);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await (await pending).path()));
  const budget = saved.getWorksheet('Budget');
  expect(budget.getCell('A16').value).toBe('Updated sales payroll');
  expect(budget.getCell('D18').value).toBe(8000);

  await page.getByRole('button', { name: /^Undo/ }).first().click();
  await expect.poll(() => ownedValues(page, 16, ['A'])).toEqual([
    'Payroll · Sales & success',
  ]);
  expect(await ownedValues(page, 18, ['D'])).toEqual([8000]);
});

test('percent formatting changes how the current financial editor parses bare numbers', async ({
  page,
}) => {
  await open(page);
  await goTo(page, 'D18');
  await expect(formula(page)).toHaveValue(/8,?000/);
  await page.getByRole('button', { name: 'Percent format' }).click();
  await expect(formula(page)).toHaveValue(/800,?000%/);
  await formula(page).fill('12');
  await formula(page).press('Enter');
  await expect.poll(() => ownedValues(page, 18, ['D'])).toEqual([0.12]);
  await expect(formula(page)).toHaveValue('12%');
  await expect(cell(page, 3, 18)).toHaveText(/^12(?:[.,]0+)?%$/);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await (await pending).path()));
  const marketing = saved.getWorksheet('Budget').getCell('D18');
  expect(marketing.value).toBe(0.12);
  expect(marketing.numFmt).toContain('%');
});

test('negative vendor costs are rejected and a correction refreshes the same editor', async ({
  page,
}) => {
  await open(page);
  await sheet(page, 'Expenses').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses');
  await goTo(page, 'D2');
  await expect(formula(page)).toHaveValue(/4,?200/);
  const previous = await ownedValues(page, 2, ['D']);
  await formula(page).fill('-42');
  await formula(page).press('Enter');
  await expect(
    page.locator('.northstar-formula-host [aria-invalid=true]').first(),
  ).toBeVisible();
  expect(await ownedValues(page, 2, ['D'])).toEqual(previous);

  await formula(page).fill('4300');
  await formula(page).press('Enter');
  await expect.poll(() => ownedValues(page, 2, ['D'])).toEqual([4300]);
  await expect(formula(page)).toHaveValue(/4,?300/);
  await expect(formula(page)).not.toHaveAttribute('aria-invalid', 'true');
  await formula(page).press('Enter');
  await expect(formula(page)).toHaveValue(/4,?300/);
  await expect(formula(page)).not.toHaveAttribute('aria-invalid', 'true');
  await sheet(page, 'Budget').click();
  await expect(cell(page, 3, 22)).toContainText('16,450');
});

test('an invalid address keeps the current target and a corrected address selects the cell on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await open(page);
  await goTo(page, 'D24');
  await expect(formula(page)).toHaveValue('=D12-D23');
  await goTo(page, 'AAA9999');
  await expect(address(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(formula(page)).toHaveValue('=D12-D23');

  await goTo(page, 'D18');
  await expect(address(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(address(page)).toHaveValue('D18');
  await expect(formula(page)).toHaveValue(/8,?000/);
  await page.keyboard.press('ArrowRight');
  await expect(address(page)).toHaveValue('E18');
});

test('going to an already visible cell keeps the worksheet in place', async ({
  page,
}) => {
  await open(page);
  await expect(cell(page, 0, 1)).toBeInViewport();
  await goTo(page, 'C12');
  await expect(formula(page)).toHaveValue('=C6-C11');
  await expect(cell(page, 0, 1)).toBeInViewport();
});

test('percentage assumptions use the same units in the cell editor and formula bar', async ({
  page,
}) => {
  await open(page);
  await sheet(page, 'Forecast').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Forecast');
  await cell(page, 1, 4).dblclick();
  const editor = grid(page).locator('revogr-edit input');
  await editor.fill('18');
  await editor.press('Enter');
  await expect.poll(() => ownedValues(page, 4, ['B'])).toEqual([0.18]);
  await expect(cell(page, 1, 4)).toHaveText('18.0%');

  await goTo(page, 'B4');
  await expect(formula(page)).toHaveValue(/18(?:\.0)?%/);
  await formula(page).fill('20%');
  await formula(page).press('Enter');
  await expect.poll(() => ownedValues(page, 4, ['B'])).toEqual([0.2]);
  await expect(cell(page, 1, 4)).toHaveText('20.0%');

  await formula(page).fill('=1/5');
  await formula(page).press('Enter');
  await expect.poll(() => ownedValues(page, 4, ['B'])).toEqual(['=1/5']);
  await goTo(page, 'B4');
  await expect(formula(page)).toHaveValue('=1/5');
  await expect(page.locator('.northstar-badge')).toHaveText('Formula');
});

test('expense filter popups use field names and list only data values', async ({
  page,
}) => {
  await open(page);
  await sheet(page, 'Expenses').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses');
  for (const [letter, label, value] of [
    ['A', 'Vendor', '1Password Teams'],
    ['B', 'Category', 'Facilities'],
    ['C', 'Billing', 'Annual'],
    ['G', 'Status', 'Active'],
  ]) {
    await expect(grid(page).getByRole('columnheader', { name: letter, exact: true })).toBeVisible();
    await page.getByRole('button', { name: `Filter ${label}`, exact: true }).click();
    await expect(page.locator('.filter-popup-header-column')).toHaveText(label);
    await expect(
      page.getByRole('checkbox', { name: value, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('checkbox', { name: label, exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('checkbox', { name: 'Total recurring', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Close filter', exact: true }).click();
  }
});

test('vendor sorting and filtering keep the heading and total anchored across worksheets', async ({
  page,
}) => {
  await open(page);
  await sheet(page, 'Expenses').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses');
  const category = grid(page)
    .locator('.rgHeaderCell')
    .filter({ hasText: /^B$/ })
    .first();
  const vendorOrder = () =>
    grid(page).evaluate(async (element) => {
      const rows = await (element as HTMLRevoGridElement).getVisibleSource();
      return rows.slice(0, 15).map(({ rowId }) => rowId);
    });
  const original = await vendorOrder();
  await category.locator('.sort-indicator').click();
  await expect.poll(vendorOrder).not.toEqual(original);
  const sorted = await vendorOrder();
  expect(sorted[0]).toBe(0);
  expect(sorted[14]).toBe(14);

  await sheet(page, 'Budget').click();
  await expect(cell(page, 3, 22)).toContainText('16,350');
  await sheet(page, 'Expenses').click();
  await expect.poll(vendorOrder).toEqual(sorted);
  expect((await ownedValues(page, 2, ['A']))[0]).toBe('Office lease · Lisbon');

  const filter = page.getByRole('button', {
    name: 'Filter Category',
    exact: true,
  });
  const selectAll = page.getByRole('checkbox', {
    name: '(Select All)',
    exact: true,
  });
  const facilities = page.getByRole('checkbox', {
    name: 'Facilities',
    exact: true,
  });
  await filter.click();
  await selectAll.uncheck();
  await expect(facilities).not.toBeChecked();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(await vendorOrder()).toEqual(sorted);

  await filter.click();
  await expect(facilities).toBeChecked();
  await selectAll.uncheck();
  await expect(facilities).not.toBeChecked();
  await facilities.check();
  expect(await vendorOrder()).toEqual(sorted);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect.poll(vendorOrder).toEqual([0, 1, 9, 14]);
  await sheet(page, 'Budget').click();
  await expect(cell(page, 3, 22)).toContainText('16,350');
  await sheet(page, 'Expenses').click();
  await expect.poll(vendorOrder).toEqual([0, 1, 9, 14]);
});

test.describe('phone filters', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('an open Expenses filter keeps its draft and actions after phone rotation', async ({
    page,
  }) => {
    const portrait = { width: 320, height: 480 };
    const landscape = { width: 480, height: 320 };
    await page.setViewportSize(portrait);
    await open(page);
    await sheet(page, 'Expenses').tap();
    const filter = page.getByRole('button', {
      name: 'Filter Category',
      exact: true,
    });
    const all = page.getByRole('checkbox', { name: '(Select All)', exact: true });
    const facilities = page.getByRole('checkbox', {
      name: 'Facilities',
      exact: true,
    });
    const apply = page.getByRole('button', { name: 'Apply', exact: true });
    const cancel = page.getByRole('button', { name: 'Cancel', exact: true });
    const close = page.getByRole('button', { name: 'Close filter', exact: true });
    const visibleRowIds = () =>
      grid(page).evaluate(async (element: HTMLRevoGridElement) =>
        (await element.getVisibleSource()).slice(0, 15).map(({ rowId }) => rowId),
      );

    async function selectFacilities() {
      await filter.tap();
      await all.tap();
      await expect(facilities).not.toBeChecked();
      await facilities.tap();
      await page.setViewportSize(landscape);
      await expect(facilities).toBeChecked();
      await expect(apply).toBeInViewport({ ratio: 1 });
      await expect(cancel).toBeInViewport({ ratio: 1 });
      await expect(close).toBeInViewport({ ratio: 1 });
    }

    await selectFacilities();
    await cancel.tap();
    await expect(apply).toHaveCount(0);
    await expect
      .poll(visibleRowIds)
      .toEqual(Array.from({ length: 15 }, (_, index) => index));

    await page.setViewportSize(portrait);
    await selectFacilities();
    await apply.tap();
    await expect.poll(visibleRowIds).toEqual([0, 1, 9, 14]);
  });
});

test('reference sheet labels, values, and formatting tools stay aligned', async ({
  page,
}) => {
  await open(page);
  await expect(cell(page, 2, 3)).toHaveText('€82,360');
  await expect(cell(page, 3, 24)).toHaveText('−€13,065');
  await expect(cell(page, 13, 24)).toHaveText('€39,357');
  await expect(cell(page, 1, 1)).toHaveCSS('text-align', 'right');
  await expect(cell(page, 0, 3)).toHaveCSS('text-align', 'left');
  await expect(
    page.getByRole('toolbar', { name: 'Formatting toolbar' }),
  ).toBeVisible();
  const fontSize = page.locator('.rv-format-panel__size');
  const fontSizeInput = fontSize.getByRole('spinbutton');
  await fontSizeInput.focus();
  await expect(fontSize).toHaveCSS('outline-style', 'solid');
  await expect(fontSizeInput).toHaveCSS('outline-style', 'none');

  await page
    .getByRole('button', { name: 'Open source on Revenue for Subscriptions' })
    .click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Revenue');
  await expect(address(page)).toHaveValue('B8');
  await sheet(page, 'Budget').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Budget');
  await goTo(page, 'D18');
  await expect(address(page)).toHaveValue('D18');

  await sheet(page, 'Forecast').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Forecast');
  const changeBadge = (row: number) =>
    cell(page, 7, row).locator('.northstar-change');
  const percentBadge = await changeBadge(8).boundingBox();
  const currencyBadge = await changeBadge(13).boundingBox();
  expect(percentBadge).not.toBeNull();
  expect(currencyBadge).not.toBeNull();
  expect(percentBadge!.x + percentBadge!.width).toBeCloseTo(
    currencyBadge!.x + currencyBadge!.width,
    0,
  );
});

test('XLSX exports the four linked Northstar worksheets and edits', async ({
  page,
}) => {
  await open(page);
  await expect(page.getByRole('button', { name: 'Import XLSX' })).toHaveCount(0);
  await expect(page.locator('input[type=file]')).toHaveCount(0);

  await goTo(page, 'D18');
  await formula(page).fill('12000');
  await formula(page).press('Enter');
  await expect(cell(page, 3, 18)).toContainText('12,000');

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const downloaded = await pending;
  expect(downloaded.suggestedFilename()).toBe('Northstar-FY2027.xlsx');
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await downloaded.path()));
  expect(saved.worksheets.map((sheet) => sheet.name)).toEqual([
    'Budget',
    'Revenue',
    'Expenses',
    'Forecast',
  ]);

  const budget = saved.getWorksheet('Budget');
  expect(budget.getCell('D18').value).toBe(12000);
  expect(budget.getCell('D18').numFmt).toContain('€');
  expect(budget.getCell('D22').value).toEqual({
    formula: 'Expenses!$D$15',
    result: 16350,
  });
  expect(budget.getCell('D24').value).toEqual({
    formula: 'D12-D23',
    result: budget.getCell('D12').result - budget.getCell('D23').result,
  });
  expect(saved.getWorksheet('Forecast').getCell('B8').value).toEqual({
    formula: 'Budget!N6',
    result: budget.getCell('N6').result,
  });
});

test('XLSX export retries a transient library load failure without losing edits', async ({
  page,
}) => {
  let requests = 0;
  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await page.route(/\/[^/?]*exceljs[^/?]*\.js(?:\?|$)/i, (route) => {
    if (new URL(route.request().url()).searchParams.has('url')) {
      return route.continue();
    }
    if (++requests === 1) return route.fulfill({ status: 503 });
    return route.continue();
  });

  await open(page);
  await goTo(page, 'D18');
  await formula(page).fill('12000');
  await formula(page).press('Enter');
  await expect.poll(() => ownedValues(page, 18, ['D'])).toEqual([12000]);
  expect(requests).toBe(0);

  const exportButton = page.getByRole('button', { name: 'Export XLSX' });
  const status = page.locator('.northstar-status');
  await exportButton.click();
  await expect(status).toHaveAttribute('data-error', 'true');
  await expect(exportButton).toBeEnabled();
  expect(requests).toBe(1);
  expect(downloads).toEqual([]);
  expect(await ownedValues(page, 18, ['D'])).toEqual([12000]);

  const pending = page.waitForEvent('download', { timeout: 7_000 });
  await exportButton.click();
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await (await pending).path()));
  expect(requests).toBe(2);
  expect(saved.getWorksheet('Budget').getCell('D18').value).toBe(12000);
  expect(saved.getWorksheet('Budget').getCell('D24').result).toBeCloseTo(
    -17064.72,
    8,
  );
  await expect(status).toHaveAttribute('data-error', 'false');
  expect(await ownedValues(page, 18, ['D'])).toEqual([12000]);
});

test('the address and committed vendor agree after changing a filter and sorting', async ({
  page,
}) => {
  await open(page);
  await sheet(page, 'Expenses').click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Expenses');

  async function filterCategory(category: string, previous = '(Select All)') {
    await page
      .getByRole('button', { name: 'Filter Category', exact: true })
      .click();
    const selected = page.getByRole('checkbox', {
      name: category,
      exact: true,
    });
    const deselected = page.getByRole('checkbox', {
      name: previous,
      exact: true,
    });
    await deselected.uncheck();
    await expect(selected).toHaveAttribute('aria-checked', 'false');
    await expect(deselected).toHaveAttribute('aria-checked', 'false');
    await selected.check();
    await expect(selected).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect
      .poll(() =>
        grid(page).evaluate(async (element: HTMLRevoGridElement) => {
          const source = await element.getVisibleSource();
          return [...new Set(source.slice(1, -1).map((row) => row.B))];
        }),
      )
      .toEqual([category]);
  }

  await filterCategory('Facilities');
  await goTo(page, 'D10');
  await expect(formula(page)).toHaveValue(/620/);
  await filterCategory('Software', 'Facilities');
  const sort = grid(page).getByRole('columnheader', { name: 'A', exact: true });
  await sort.locator('.sort-indicator').click();

  const focusedVendor = () =>
    grid(page).evaluate(async (element: HTMLRevoGridElement) => {
      const focus = await element.getFocused();
      return (
        focus?.model && {
          address: `${focus.column?.prop}${focus.model.rowId + 1}`,
          row: focus.model.rowId + 1,
          name: focus.model.A,
        }
      );
    });
  await expect
    .poll(async () => (await focusedVendor())?.name)
    .toBe('Figma Organization');
  const vendor = (await focusedVendor())!;
  expect(vendor.address).toBe('D5');
  await expect(address(page)).toHaveValue(vendor.address);
  await expect(formula(page)).toHaveValue(/540/);

  await goTo(page, 'D10');
  await expect(address(page)).toHaveAttribute('aria-invalid', 'true');
  await address(page).press('Escape');
  await expect(address(page)).toHaveValue(vendor.address);
  await formula(page).fill('641');
  await formula(page).press('Enter');
  await expect
    .poll(() => ownedValues(page, vendor.row, ['A', 'D']))
    .toEqual(['Figma Organization', 641]);
  expect(await ownedValues(page, 10, ['D'])).toEqual([620]);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await (await pending).path()));
  const expenses = saved.getWorksheet('Expenses');
  expect(expenses.getCell(vendor.address).value).toBe(641);
  expect(expenses.getCell('D10').value).toBe(620);
});

test('formatting undo and redo refresh a previously exported number format', async ({
  page,
}) => {
  await open(page);
  await goTo(page, 'D18');
  await expect(formula(page)).toHaveValue(/8,?000/);

  async function exportNumber() {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export XLSX' }).click();
    const saved = new Workbook();
    await saved.xlsx.load(await readFile(await (await pending).path()));
    return saved.getWorksheet('Budget').getCell('D18');
  }

  await page.getByRole('button', { name: 'Percent format' }).click();
  await expect(cell(page, 3, 18)).toContainText('%');
  const first = await exportNumber();
  expect(first.value).toBe(8000);
  expect(first.numFmt).toContain('%');

  await page.getByRole('button', { name: /^Undo/ }).first().click();
  await expect(cell(page, 3, 18)).toHaveText('€8,000');
  const undone = await exportNumber();
  expect(undone.value).toBe(8000);
  expect(undone.numFmt).toContain('€');

  await page.getByRole('button', { name: /^Redo/ }).first().click();
  await expect(cell(page, 3, 18)).toContainText('%');
  const redone = await exportNumber();
  expect(redone.value).toBe(8000);
  expect(redone.numFmt).toBe(first.numFmt);
});

test('duplicating an XLSX-length worksheet name preserves Unicode through export', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Add worksheet' }).click();
  await expect(grid(page)).toHaveAttribute('aria-label', 'Sheet1');
  await sheet(page, 'Sheet1').dblclick();
  const rename = page.getByRole('textbox', { name: 'Worksheet name' });
  const prefix = 'x'.repeat(25);
  const name = `${prefix}😀Plan`;
  await rename.fill(name);
  await rename.press('Enter');
  await expect(sheet(page, name)).toBeVisible();
  await sheet(page, name).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Duplicate worksheet' }).click();
  const copy = `${prefix} copy`;
  await expect(grid(page)).toHaveAttribute('aria-label', copy);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await (await pending).path()));
  expect(saved.worksheets.map((entry: { name: string }) => entry.name)).toEqual(
    ['Budget', 'Revenue', 'Expenses', 'Forecast', name, copy],
  );
});

test('export explains that a pending formula-bar draft is excluded', async ({
  page,
}) => {
  await open(page);
  await goTo(page, 'D18');
  await expect(formula(page)).toHaveValue(/8,?000/);
  await formula(page).fill('12000');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export XLSX' }).click();
  const saved = new Workbook();
  await saved.xlsx.load(await readFile(await (await pending).path()));
  expect(saved.getWorksheet('Budget').getCell('D18').value).toBe(8000);
  await expect(formula(page)).toHaveValue('12000');
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Exported Northstar-FY2027.xlsx' }),
  ).toContainText('Press Enter in the formula bar');
});

test('the Northstar workbook and export fit on a phone viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await open(page);
  await expect(
    page.getByRole('heading', { name: 'Northstar — FY2027 Operating Budget' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export XLSX' })).toBeVisible();
  const preset = page
    .getByRole('combobox', { name: 'Category', exact: true })
    .getByText('Automatic', { exact: true });
  await expect(preset).toBeVisible();
  await expect
    .poll(() =>
      preset.evaluate((label) => {
        const text = document.createRange();
        text.selectNodeContents(label);
        return (
          text.getBoundingClientRect().width - label.getBoundingClientRect().width
        );
      }),
    )
    .toBeLessThanOrEqual(1);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight))
    .toBeLessThanOrEqual(480);
});

for (const { width, height, control } of [
  { width: 850, height: 720, control: 'More formatting options' },
  { width: 844, height: 390, control: 'Wrap text' },
  { width: 880, height: 720, control: 'Clear formatting' },
]) {
  test(`workbook toolbar keeps ${control} clickable at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await goTo(page, 'D18');
    const tool = page
      .getByRole('toolbar', { name: 'Formatting toolbar' })
      .getByRole('button', { name: control, exact: true });
    await expect(tool).toBeEnabled();
    // Trial clicks verify the real pointer target without changing workbook state.
    await tool.click({ trial: true, timeout: 2500 });
  });
}

test('worksheet tab color buttons provide a 24 pixel pointer target', async ({ page }) => {
  await open(page);
  const buttons = page.getByRole('button', { name: /^Change .* tab color/ });
  await expect(buttons).toHaveCount(4);
  for (const button of await buttons.all()) {
    const bounds = await button.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(24);
    expect(bounds?.height).toBeGreaterThanOrEqual(24);
  }
});
