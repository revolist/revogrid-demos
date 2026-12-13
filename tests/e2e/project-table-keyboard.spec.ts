import { expect, test } from '@playwright/test';

test('keyboard column visibility changes keep focus in the Hide columns menu', async ({
  page,
}) => {
  await page.goto(process.env.PROJECT_TABLE_DEMO_URL ?? '/project-table/demo/');
  await page.getByLabel('Hide columns', { exact: true }).click();
  const owner = page.getByRole('checkbox', { name: 'Owner', exact: true });
  const summary = page.getByRole('checkbox', {
    name: 'AI summary',
    exact: true,
  });
  const ownerColumn = page.locator('revogr-header').getByText('Owner', {
    exact: true,
  });

  await expect(ownerColumn).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(owner).toBeFocused();
  await expect(owner).toBeChecked();
  await page.keyboard.press('Space');
  await expect(owner).not.toBeChecked();
  await expect(owner).toBeFocused();
  await expect(ownerColumn).toHaveCount(0);

  await page.keyboard.press('Tab');
  await expect(summary).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(owner).toBeFocused();
  await page.keyboard.press('Space');
  await expect(owner).toBeChecked();
  await expect(owner).toBeFocused();
  await expect(ownerColumn).toBeVisible();
});
