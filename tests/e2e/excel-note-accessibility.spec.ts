import { expect, test } from '@playwright/test';

test('workbook notes identify the cell and keep focus inside the dialog after save', async ({
  page,
}) => {
  const workbookUrl = process.env.EXCEL_WORKBOOK_DEMO_URL ?? '/excel-workbook/demo/';
  await page.goto(workbookUrl);
  const address = page.getByRole('textbox', { name: 'Cell address' });
  await expect(address).toBeEnabled();
  await address.fill('D17');
  await address.press('Enter');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAccessibleName('D · Row 17 · new note');
  const body = dialog.getByRole('textbox', { name: 'Note text' });
  await expect(body).toBeFocused();
  await body.fill('Check the quarterly estimate.');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveAccessibleName('D · Row 17');
  await expect(dialog).toContainText('Check the quarterly estimate.');
  await expect(dialog).toBeFocused();
});
