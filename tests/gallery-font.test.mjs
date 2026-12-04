import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { compileAsync } from 'sass-embedded';
import test from 'node:test';
import {
  galleryDemoHtml,
  home,
  standaloneExampleHtml,
} from '../scripts/build-gallery.mjs';

const html = '<html><head></head><body><main id="app"></main></body></html>';

test('standalone showcases and examples load the shared font', () => {
  for (const result of [
    home,
    galleryDemoHtml(html, { slug: 'pivot' }),
    galleryDemoHtml(html, { slug: 'test', title: 'Test', summary: 'Test' }),
    standaloneExampleHtml(html),
  ]) {
    assert.match(
      result,
      /href="\/assets\/standalone-font\.css\?v=[a-f0-9]{12}"/,
    );
  }
});

test('shared font styles compile and every Poppins face exists', async () => {
  const { css } = await compileAsync(
    new URL('../gallery/standalone-font.scss', import.meta.url).pathname,
  );
  assert.match(css, /font-family: Poppins, system-ui, sans-serif/);
  assert.match(css, /--revo-grid-font-family: Poppins, system-ui, sans-serif/);
  const files = [...css.matchAll(/poppins-[^"']+\.woff2/g)].map(
    (match) => match[0],
  );
  assert.equal(files.length, 12);
  for (const file of files) {
    await access(new URL(`../gallery/fonts/${file}`, import.meta.url));
  }
});
