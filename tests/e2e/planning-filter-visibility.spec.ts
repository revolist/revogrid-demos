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
