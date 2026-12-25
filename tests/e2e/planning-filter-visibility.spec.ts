import { expect, test } from '@playwright/test';

test('retained workspace filters remain visible and can be cleared in every view', async ({
  page,
}) => {
  await page.goto(process.env.PLANNING_DEMO_URL ?? '/planning/demo/');
  const workspace = page.locator('.planning-demo');
  const search = workspace.getByRole('searchbox', {
    name: 'Search tasks',
    exact: true,
  });
  await search.fill('Define requirements');
  await expect(
    workspace
      .locator('revogr-data .rgCell')
      .filter({ hasText: 'Define requirements' }),
  ).toBeVisible();
  await workspace.getByRole('tab', { name: /^kanban$/i }).click();
  await workspace
    .getByRole('button', { name: 'Active tasks', exact: true })
    .click();
  await search.fill('QA-NOMATCH');
  const status = workspace.getByRole('combobox', {
    name: 'Status',
    exact: true,
  });
  const priority = workspace.getByRole('combobox', {
    name: 'Priority',
    exact: true,
  });
  for (const view of ['Gantt', 'Scheduler', 'Calendar', 'Grid']) {
    await workspace
      .getByRole('tab', { name: new RegExp(`^${view}$`, 'i') })
      .click();
    await expect(status).toBeVisible();
    await expect(status).toHaveAttribute('data-value', 'active');
    await expect(priority).toBeVisible();
  }
  await search.fill('Define requirements');
  await expect(
    workspace
      .locator('revogr-data .rgCell')
      .filter({ hasText: 'Define requirements' }),
  ).toHaveCount(0);
  await status.click();
  await page.getByRole('option', { name: 'Status: All', exact: true }).click();
  await expect(
    workspace
      .locator('revogr-data .rgCell')
      .filter({ hasText: 'Define requirements' }),
  ).toBeVisible();
});

test('shares the saved Kanban priority with Grid and the workspace filter', async ({
  page,
}) => {
  await page.goto(process.env.PLANNING_DEMO_URL ?? '/planning/demo/');
  const workspace = page.locator('.planning-demo');
  const name = 'API integration';
  await workspace.getByRole('searchbox', { name: 'Search tasks' }).fill(name);
  await workspace.getByRole('tab', { name: /^kanban$/i }).click();
  await workspace
    .locator('.planning-card__title')
    .filter({ hasText: /^API integration$/ })
    .dblclick();

  const editor = page.getByRole('dialog');
  const priority = editor.getByRole('combobox', {
    name: 'Priority',
    exact: true,
  });
  await expect(priority).toHaveAttribute('data-value', '900');
  await priority.click();
  await page.getByRole('option', { name: 'High', exact: true }).click();
  await editor.getByRole('button', { name: /save/i }).click();

  await workspace.getByRole('tab', { name: /^grid$/i }).click();
  await workspace
    .getByRole('combobox', { name: 'Priority', exact: true })
    .click();
  await page.getByRole('option', { name: 'High', exact: true }).click();
  const taskCell = workspace
    .locator('.rgCell')
    .getByText(name, { exact: true });
  await expect(taskCell).toBeVisible();
  const grid = workspace.locator('revo-grid');
  await expect
    .poll(() =>
      grid.evaluate(
        async (element: HTMLRevoGridElement, name) =>
          (await element.getVisibleSource()).find((task) => task.name === name),
        name,
      ),
    )
    .toMatchObject({ priority: 700, budget: 2200, percentDone: 50 });
});

test('keeps independent Grid and Gantt preferences and shared edits through view switches', async ({
  page,
}) => {
  await page.goto(process.env.PLANNING_DEMO_URL ?? '/planning/demo/');
  const workspace = page.locator('.planning-demo');
  // Native filter/editor controls may themselves contain nested grids.
  const grid = workspace.locator('revo-grid').first();
  const search = workspace.getByRole('searchbox', { name: 'Search tasks' });
  const switchTo = async (view: string) => {
    await workspace
      .getByRole('tab', { name: new RegExp(`^${view}$`, 'i') })
      .click();
  };
  const visibleTaskIds = () =>
    grid.evaluate(async (element: HTMLRevoGridElement) =>
      (await element.getVisibleSource()).flatMap(({ id }) =>
        typeof id === 'string' && id.startsWith('task-') ? [id] : [],
      ),
    );
  const sourceTaskIds = () =>
    grid.evaluate((element: HTMLRevoGridElement) =>
      element.source.flatMap(({ id }) =>
        typeof id === 'string' && id.startsWith('task-') ? [id] : [],
      ),
    );
  const projectedEventIds = () =>
    grid.evaluate(async (element: HTMLRevoGridElement) => {
      // The test observes the Scheduler's public projection, not its virtual
      // resource rows (nor just the host's input source).
      const plugin = (await element.getPlugins()).find(
        (candidate) =>
          'getSelectedEventIds' in candidate && 'getProjection' in candidate,
      ) as
        | { getProjection(): { events: readonly { id: string }[] } | null }
        | undefined;
      return (
        plugin
          ?.getProjection()
          ?.events.map(({ id }) => id)
          .sort() ?? []
      );
    });
  const pickOne = async (button: string, value: RegExp) => {
    await workspace.getByRole('button', { name: button, exact: true }).click();
    await page.getByRole('checkbox', { name: 'Select all values' }).click();
    await page
      .locator('label')
      .filter({ hasText: value })
      .locator('input[type="checkbox"]')
      .click();
    await page.getByRole('button', { name: 'Close filter' }).click();
  };
  const allIds = Array.from(
    { length: 100 },
    (_, index) => `task-${String(index + 1).padStart(3, '0')}`,
  );
  const leoIds = ['task-003', 'task-023', 'task-043', 'task-063', 'task-083'];
  const sortedLeoIds = [
    'task-003',
    'task-043',
    'task-083',
    'task-023',
    'task-063',
  ];
  const taskHeader = workspace
    .locator('.filter-header-label')
    .getByText('Task', { exact: true });

  await expect.poll(visibleTaskIds).toEqual(allIds);
  await pickOne('Filter Owner. All', /^Leo$/);
  await expect.poll(visibleTaskIds).toEqual(leoIds);
  await taskHeader.click();
  await expect.poll(visibleTaskIds).toEqual(sortedLeoIds);

  // Grid's filter/order does not restrict Kanban. Use the shared toolbar to
  // locate and save a real card edit, keyed to its task identity.
  await switchTo('kanban');
  await expect.poll(sourceTaskIds).toEqual(allIds);
  await search.fill('API integration');
  await expect.poll(sourceTaskIds).toEqual(['task-003']);
  await workspace
    .locator('.planning-card__title')
    .getByText('API integration', { exact: true })
    .dblclick();
  const editor = page.getByRole('dialog');
  const priority = editor.getByRole('combobox', {
    name: 'Priority',
    exact: true,
  });
  await expect(priority).toHaveAttribute('data-value', '900');
  await priority.click();
  await page.getByRole('option', { name: 'High', exact: true }).click();
  await editor.getByRole('button', { name: /save/i }).click();

  // Gantt has an independent native filter. The canonical task store still
  // contains all records; summary rows are not business tasks.
  await search.fill('');
  await switchTo('gantt');
  await expect.poll(sourceTaskIds).toEqual(allIds);
  await pickOne('Filter Name', /Authentication/);
  await expect.poll(visibleTaskIds).toEqual(['task-004']);

  // Scheduler and Calendar use the application-wide search, not either
  // table's native filter or sort order. Source IDs must stay authored IDs.
  await switchTo('scheduler');
  await expect.poll(sourceTaskIds).toEqual(allIds);
  await expect.poll(projectedEventIds).toEqual(allIds);
  await search.fill('API integration');
  await expect.poll(sourceTaskIds).toEqual(['task-003']);
  await expect.poll(projectedEventIds).toEqual(['task-003']);
  await switchTo('calendar');
  await expect(search).toHaveValue('API integration');
  await expect.poll(sourceTaskIds).toEqual(['task-003']);
  await expect.poll(projectedEventIds).toEqual(['task-003']);

  await switchTo('grid');
  await expect.poll(visibleTaskIds).toEqual(['task-003']);
  await search.fill('');
  await expect.poll(visibleTaskIds).toEqual(sortedLeoIds);
  await expect
    .poll(() =>
      grid.evaluate(async (element: HTMLRevoGridElement) =>
        (await element.getVisibleSource()).find(({ id }) => id === 'task-003'),
      ),
    )
    .toMatchObject({
      name: 'API integration',
      owner: 'Leo',
      priority: 700,
      budget: 2200,
      percentDone: 50,
    });

  await switchTo('gantt');
  await expect.poll(visibleTaskIds).toEqual(['task-004']);
  await workspace
    .getByRole('button', { name: 'Filter Name', exact: true })
    .click();
  await page.getByRole('checkbox', { name: 'Select all values' }).click();
  await page.getByRole('button', { name: 'Close filter' }).click();
  await expect.poll(visibleTaskIds).toEqual(allIds);
  await switchTo('grid');
  await expect.poll(visibleTaskIds).toEqual(sortedLeoIds);

  // Clearing both preferences must persist, too. The full source returns in
  // original order with exactly the edited task changed.
  await workspace
    .getByRole('button', { name: /^Filter Owner\. 1 of 20 selected/ })
    .click();
  await page.getByRole('checkbox', { name: 'Select all values' }).click();
  await page.getByRole('button', { name: 'Close filter' }).click();
  await taskHeader.click();
  await taskHeader.click();
  await expect.poll(visibleTaskIds).toEqual(allIds);
  await switchTo('kanban');
  await switchTo('gantt');
  await expect.poll(visibleTaskIds).toEqual(allIds);
  await switchTo('grid');
  await expect.poll(visibleTaskIds).toEqual(allIds);
  await expect
    .poll(() =>
      grid.evaluate(async (element: HTMLRevoGridElement) => {
        const rows = await element.getVisibleSource();
        return [rows[2], rows[3]].map(
          ({ id, priority, budget, percentDone }) => ({
            id,
            priority,
            budget,
            percentDone,
          }),
        );
      }),
    )
    .toEqual([
      { id: 'task-003', priority: 700, budget: 2200, percentDone: 50 },
      { id: 'task-004', priority: 500, budget: 2400, percentDone: 65 },
    ]);
});
