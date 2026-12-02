import { expect, test } from '@playwright/test';

test('Joined calendar keeps the grid date format when opening and saving', async ({
  page,
}) => {
  await page.goto('/');
  const grid = page.locator('revo-grid');
  const cell = grid.locator('.rgCell[data-rgcol="5"][data-rgrow="2"]').first();
  await expect(cell).toHaveText('3/3/2020');
  await cell.dblclick();
  const input = page.locator('.revo-date-input');
  await expect(input).toHaveValue('03/03/2020');
  await expect(input).toHaveAttribute('placeholder', 'M/D/YYYY');
  await page.locator('.revo-date-toggle').click();
  await page.locator('[data-calendar-date="2020-03-04"]').click();
  await expect(cell).toHaveText('3/4/2020');
  await cell.dblclick();
  await expect(input).toHaveValue('03/04/2020');
  await input.fill('12/25/2021');
  await input.press('Tab');
  await expect(cell).toHaveText('12/25/2021');
  await expect
    .poll(() => grid.evaluate((element: any) => element.source[2].joined))
    .toBe('2021-12-25');
  await cell.dblclick();
  await expect(input).toHaveValue('12/25/2021');
});

test('Joined calendar follows the dark grid theme', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Theme' }).click();
  await page.getByRole('option', { name: 'Dark Compact', exact: true }).click();
  const cell = page
    .locator('revo-grid .rgCell[data-rgcol="5"][data-rgrow="2"]')
    .first();
  await cell.dblclick();
  await page.locator('.revo-date-toggle').click();
  const popup = page.locator('.revo-date-dialog');
  await expect(popup).toBeVisible();
  await expect(popup).toHaveClass(/revo-date-editor-dark/);
  await expect(
    popup.locator('[data-calendar-date="2020-03-04"]'),
  ).toBeVisible();
});
