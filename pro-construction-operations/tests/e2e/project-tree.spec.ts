import { expect, test } from '@playwright/test';

test('hides descendants of collapsed groups after opening a project', async ({
  page,
}) => {
  await page.goto('/');
  const project = page.getByTitle('Open Riverbank Apartments schedule', {
    exact: true,
  });
  await project.click();
  const grid = page.locator('revo-grid');
  const fabrication = grid
    .locator('.gantt-task-name-cell')
    .filter({ hasText: /^Fabrication$/ });
  const toggle = fabrication.locator('.tree-toggle');
  const visibleWbs = () =>
    grid.evaluate(async (element: HTMLRevoGridElement) =>
      (await element.getVisibleSource()).map((row) => row.wbs),
    );
  await expect(toggle).toBeVisible();
  await expect.poll(visibleWbs).not.toContain('1.4.2');
  await expect.poll(visibleWbs).not.toContain('1.5.2.1');
  await toggle.click();
  await expect.poll(visibleWbs).toContain('1.4.2');
  await toggle.click();
  await expect.poll(visibleWbs).not.toContain('1.4.2');
});

test('aligns expandable and leaf activities at the same depth', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .click();
  const siblings = page
    .locator('.construction-fabrication__activity-name')
    .filter({
      hasText:
        /^(Site access - levels 1-3|Install balustrades L1-L3|Install balustrades L4-L6|Install privacy screens L1-L9)$/,
    });
  await expect(siblings).toHaveCount(4);
  const offsets = await siblings.evaluateAll((labels) =>
    labels.map((label) => {
      const cell = label.closest('.gantt-task-name-cell')!;
      return label.getBoundingClientRect().left - cell.getBoundingClientRect().left;
    }),
  );
  expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThan(0.1);
});
