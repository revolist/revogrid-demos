import assert from 'node:assert/strict';
import test from 'node:test';
import { compile } from 'sass-embedded';
import { fileURLToPath } from 'node:url';

const css = compile(
  fileURLToPath(new URL('../src/hr.scss', import.meta.url)),
).css;

test('the HR grid paints the selected theme surface', () => {
  assert.match(
    css,
    /\.hr-grid-wrapper\s*>\s*revo-grid\.hr-scale-grid\[theme\]\s*\{[\s\S]*?background-color:\s*var\(--rg-theme-background\);/,
  );
});
