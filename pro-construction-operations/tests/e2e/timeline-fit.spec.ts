import { expect, test } from '@playwright/test';

test('the opening portfolio fits every project and the project can be fitted again', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1040, height: 780 });
  await page.goto('/');
  const grid = page.locator('revo-grid');

  const visibleProjectBars = () =>
    grid.evaluate((element) => {
      const separator = element.querySelector<HTMLElement>(
        '[role="separator"][aria-label="Resize timeline panel"]',
      );
      if (!separator) return [];
      const divider = separator.getBoundingClientRect();
      const left = divider.left + divider.width / 2;
      const right = element.getBoundingClientRect().right;
      return Array.from(element.querySelectorAll<HTMLElement>('.gantt-bar'))
        .filter((bar) => bar.dataset.ganttTaskId?.startsWith('project:'))
        .filter((bar) => {
          const rect = bar.getBoundingClientRect();
          return (
            rect.width > 0 && rect.left >= left - 1 && rect.right <= right + 1
          );
        })
        .map((bar) => bar.dataset.ganttTaskId);
    });
  await expect.poll(visibleProjectBars).toHaveLength(3);
  await expect(
    page.getByRole('button', { name: 'Fit portfolio', exact: true }),
  ).toHaveCount(0);

  await page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .click();
  const fitProject = page.getByRole('button', {
    name: 'Fit project',
    exact: true,
  });
  await expect(fitProject).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(visibleProjectBars).toHaveLength(1);
  await page.setViewportSize({ width: 760, height: 780 });
  await fitProject.click();
  await expect.poll(visibleProjectBars).toHaveLength(1);
  const fabrication = grid
    .locator('.gantt-task-name-cell')
    .filter({ hasText: /^Fabrication$/ });
  await fabrication.locator('.tree-toggle').click();
  await expect(fabrication.locator('.tree-toggle')).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect.poll(visibleProjectBars).toHaveLength(1);
  const days = page
    .getByRole('tab', { name: 'Days', exact: true })
    .or(page.getByRole('button', { name: 'Days', exact: true }));
  await days.click();
  await expect
    .poll(() => grid.evaluate((element: any) => element.gantt?.zoomPreset))
    .toBe('day-week');
  await expect(fitProject).toHaveAttribute('aria-pressed', 'false');
  await fitProject.click();
  await expect(fitProject).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(visibleProjectBars).toHaveLength(1);

  const projectName = grid
    .locator('.construction-fabrication__project-name')
    .filter({ hasText: /^Riverbank Apartments$/ });
  await expect(projectName).toBeVisible();
  expect(
    await projectName.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: test.info().outputPath('project-fit.png') });
});
