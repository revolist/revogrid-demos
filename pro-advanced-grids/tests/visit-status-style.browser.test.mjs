import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');

test('booking status styling follows the checked radio', async () => {
  const css = await readFile(
    new URL('../src/workbench-interactions.css', import.meta.url),
    'utf8',
  );
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(
      `<style>${css}</style><div class="workbench--service-visits"><fieldset class="visit-book-status"><legend>Status</legend><label><input type="radio" name="status" checked>Awaiting</label><label><input type="radio" name="status">Confirmed</label></fieldset></div>`,
    );
    const labels = page.locator('.visit-book-status label');
    const backgrounds = () =>
      labels.evaluateAll((elements) =>
        elements.map((element) => getComputedStyle(element).backgroundColor),
      );
    const initial = await backgrounds();
    assert.notEqual(initial[0], initial[1]);
    await labels.nth(1).click();
    assert.deepEqual(await backgrounds(), [initial[1], initial[0]]);
  } finally {
    await browser.close();
  }
});
