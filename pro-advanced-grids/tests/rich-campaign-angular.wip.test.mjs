import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: 'tests/campaign-angular.config.ts',
    mode: 'angular',
    build: {
      outDir: 'dist/campaign-angular',
    },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}tests/campaign-angular.html#campaign-performance`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test('campaign editor and detail show matching channel, flag and owner images', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .waitFor();
    const row = page
      .locator('.rgRow')
      .filter({
        has: page.getByRole('button', {
          name: 'Open Community Plan Member Event',
        }),
      })
      .first();
    assert.equal(await row.locator('.fa-linkedin').count(), 1);
    await row
      .getByRole('button', { name: 'Open Community Plan Member Event' })
      .click();
    const dialog = page.getByRole('dialog');
    assert.equal(
      await dialog.getByRole('button', { name: 'Delete campaign' }).count(),
      1,
    );
    const ownerPhoto = dialog.locator(
      '.campaign-profile__definitions img.campaign-owner-photo',
    );
    await ownerPhoto.waitFor();
    const photo = await ownerPhoto.getAttribute('src');
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click();
    const channel = dialog.getByRole('combobox', { name: 'Channel' });
    assert.equal(await channel.locator('.fa-linkedin').count(), 1);
    await channel.click();
    assert.equal(
      await page
        .getByRole('option', { name: 'TikTok', exact: true })
        .locator('.fa-tiktok')
        .count(),
      1,
    );
    await page.getByRole('option', { name: 'TikTok', exact: true }).click();
    assert.equal(await channel.locator('.fa-tiktok').count(), 1);
    const market = dialog.getByRole('combobox', { name: 'Market' });
    assert.match(await market.innerText(), /🇨🇦/);
    await market.click();
    assert.match(
      await page
        .getByRole('option', { name: 'Mexico', exact: true })
        .innerText(),
      /🇲🇽/,
    );
    await page.getByRole('option', { name: 'Mexico', exact: true }).click();
    const owner = dialog.getByRole('combobox', { name: 'Owner' });
    assert.equal(await owner.locator('img').getAttribute('src'), photo);
    await owner.click();
    assert.ok((await page.getByRole('option').locator('img').count()) > 0);
  } finally {
    await page.close();
  }
});
