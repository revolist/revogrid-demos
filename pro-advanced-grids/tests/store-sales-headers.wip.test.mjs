import { after, before, test } from 'node:test';
import { preview } from 'vite';
import { chromium } from 'playwright';
import { chooseSelect } from './select-helper.mjs';
const framework = process.env.STORE_FRAMEWORK || 'vue';
let server, browser, url;
before(async () => {
  server = await preview({
    configFile: `tests/store-sales-${framework}.config.ts`,
    mode: framework,
    build: {
      outDir:
        framework === 'angular'
          ? 'dist/store-sales-angular'
          : `dist/store-sales-${framework}-test`,
    },
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = `${server.resolvedUrls.local[0]}tests/store-sales-${framework}.html`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});
test(`${framework} reporting month updates group headings`, async () => {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  });
  try {
    await page.goto(url);
    await page
      .locator('.sales-group-heading small')
      .filter({ hasText: 'Sep 2026' })
      .first()
      .waitFor();
    const legend = page.getByRole('img', {
      name: 'Target attainment from behind to ahead',
    });
    await legend.waitFor();
    if ((await legend.locator('.rv-segmented-bar__part').count()) !== 5)
      throw new Error('Expected five legend segments');
    const bounds = await legend.boundingBox();
    if (!bounds || bounds.width <= 0 || bounds.height <= 0)
      throw new Error('Legend has no visible size');
    await chooseSelect(page.getByLabel('Reporting month'), 'Aug 2026');
    await page
      .locator('.sales-group-heading small')
      .filter({ hasText: 'Aug 2026' })
      .first()
      .waitFor({ timeout: 5000 });
  } finally {
    await page.close();
  }
});
