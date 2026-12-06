import { expect, test, type Page } from '@playwright/test';

async function expectMilestoneTooltip(page: Page, name: string, date: string) {
  await page.getByRole('gridcell').filter({ hasText: name }).click();
  const marker = page.getByRole('button', { name, exact: true });
  await expect(marker).toHaveCSS('transform', /^matrix\(0\.7071/);
  const size = await marker.evaluate((element) => ({
    width: element.clientWidth,
    height: element.clientHeight,
  }));
  expect(size.width).toBeGreaterThan(0);
  expect(size.width).toBe(size.height);
  const bounds = await marker.boundingBox();
  if (!bounds) throw new Error(`Milestone marker is hidden: ${name}`);
  await marker.hover({
    position: { x: bounds.width * 0.85, y: bounds.height / 2 },
  });
  const tooltip = page.getByRole('tooltip').filter({ hasText: name });
  await expect(tooltip).toContainText(/Duration:\s*0 days/);
  await expect(tooltip).toContainText(`Start:${date}`);
  await expect(tooltip).toContainText(`End:${date}`);
}

test('shows zero duration on all Company Master milestone dates', async ({
  page,
}) => {
  await page.goto('/');

  const projectCell = page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .locator('xpath=ancestor::*[@role="gridcell"]');
  await projectCell.locator('.tree-toggle').click();

  for (const [phase, name, date] of [
    ['Contract Award', 'Subcontract executed', 'Fri, Mar 13, 2026'],
    ['Design', 'Drawings approved for construction', 'Fri, Jun 19, 2026'],
    ['Procurement', 'Material on site - levels 1-3', 'Fri, Aug 21, 2026'],
    ['Installation', 'Site access - levels 1-3', 'Mon, Aug 24, 2026'],
    ['Closeout', 'Practical completion', 'Fri, Feb 26, 2027'],
  ]) {
    const toggle = page
      .getByRole('gridcell')
      .filter({ has: page.getByText(phase, { exact: true }) })
      .locator('.tree-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expectMilestoneTooltip(page, name, date);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  }
});

test('shows zero duration on Look-Ahead deliveries and inspections that mark a single date', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByTitle('Open Riverbank Apartments schedule', { exact: true })
    .click();
  await page.getByRole('tab', { name: 'Look-Ahead', exact: true }).click();
  await expectMilestoneTooltip(
    page,
    'Delivery - balustrade panels batch 1',
    'Fri, Aug 21, 2026',
  );

  const hireName = 'Scissor lift hire on site';
  await page.getByRole('button', { name: hireName, exact: true }).hover();
  const hireTooltip = page.getByRole('tooltip').filter({ hasText: hireName });
  await expect(hireTooltip).toContainText('Start:Mon, Aug 24, 2026');
  await expect(hireTooltip).toContainText('End:Fri, Sep 25, 2026');

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expectMilestoneTooltip(
    page,
    'Builder inspection - L1 East balustrade',
    'Mon, Aug 31, 2026',
  );
});
