import { expect, test } from '@playwright/test';

test('shared disclosure headers retain their theme inside a dark workbench', async ({
  page,
}) => {
  await page.goto('/tests/disclosure-contrast.html');
  const summary = page.locator('summary.rv-configurator-summary');
  await expect(summary).toBeVisible();
  await expect(summary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(summary).toHaveCSS('border-top-style', 'none');
});
