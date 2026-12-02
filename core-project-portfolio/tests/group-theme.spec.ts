import { expect, test } from '@playwright/test';

test('keeps manually collapsed groups closed when appearance changes', async ({
  page,
}) => {
  await page.goto('/tests/group-theme.html');
  const grid = page.locator('.portfolio-grid');
  const group = grid
    .locator('.groupingRow')
    .filter({ hasText: 'Product' })
    .first();
  await expect(group).toHaveAttribute('expanded', '');
  await group.locator('button.group-expand').click();
  await expect(group).not.toHaveAttribute('expanded');
  await page.getByRole('button', { name: 'Toggle appearance' }).click();
  await expect(grid).toHaveAttribute('theme', 'darkCompact');
  await expect(group).not.toHaveAttribute('expanded');
  await expect(grid).not.toContainText('Mobile onboarding');
  await page.getByRole('button', { name: 'Collapse all groups' }).click();
  await page.getByRole('button', { name: 'Expand all groups' }).click();
  await expect(group).toHaveAttribute('expanded', '');
  await expect(grid).toContainText('Mobile onboarding');
});
