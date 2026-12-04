import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { transformWithEsbuild } from 'vite';
const sourceRoot = new URL('../src/', import.meta.url);
async function loadShared() {
  const source = await readFile(
    new URL('project-portfolio.shared.ts', sourceRoot),
    'utf8',
  );
  const { code } = await transformWithEsbuild(
    source,
    'project-portfolio.shared.ts',
    { loader: 'ts', format: 'esm' },
  );
  return import(
    `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
  );
}
test('portfolio is locally bundled and grouped at two levels', async () => {
  const { PROJECTS, createGrouping, TOTAL_BUDGET } = await loadShared();
  assert.ok(PROJECTS.length >= 18);
  assert.deepEqual(createGrouping(true).props, ['department', 'status']);
  assert.equal(createGrouping(false).expandedAll, false);
  assert.ok(TOTAL_BUDGET > 1_000_000);
});
test('all four framework entry points are present', async () => {
  for (const file of [
    'project-portfolio.vue',
    'project-portfolio.ts',
    'project-portfolio.react.tsx',
    'project-portfolio.angular.ts',
  ])
    assert.ok(
      (await readFile(new URL(file, sourceRoot), 'utf8')).includes(
        'portfolio-demo',
      ),
    );
});
test('row headers stay hidden in every framework', async () => {
  for (const file of [
    'project-portfolio.vue',
    'project-portfolio.ts',
    'project-portfolio.react.tsx',
    'project-portfolio.angular.ts',
  ])
    assert.doesNotMatch(
      await readFile(new URL(file, sourceRoot), 'utf8'),
      /rowHeaders|row-headers/,
    );
});
test('disables editing in every framework', async () => {
  for (const file of [
    'project-portfolio.vue',
    'project-portfolio.ts',
    'project-portfolio.react.tsx',
    'project-portfolio.angular.ts',
  ])
    assert.match(
      await readFile(new URL(file, sourceRoot), 'utf8'),
      /readonly(?:=|\s|\])/,
    );
});
test('all framework shells bind the host dark-mode state', async () => {
  for (const file of [
    'project-portfolio.vue',
    'project-portfolio.ts',
    'project-portfolio.react.tsx',
    'project-portfolio.angular.ts',
  ])
    assert.match(await readFile(new URL(file, sourceRoot), 'utf8'), /is-dark/);
  assert.match(
    await readFile(new URL('project-portfolio.scss', sourceRoot), 'utf8'),
    /\.portfolio-demo\.is-dark/,
  );
});
test('the demo and grid can shrink inside the viewport workspace', async () => {
  const css = await readFile(
    new URL('project-portfolio.scss', sourceRoot),
    'utf8',
  );
  assert.match(css, /\.portfolio-demo\s*\{[^}]*min-height:\s*0/);
  assert.match(css, /\.portfolio-grid\s*\{[^}]*min-height:\s*0/);
});
test('adapts every status pill for the dark theme', async () => {
  const css = await readFile(
    new URL('project-portfolio.scss', sourceRoot),
    'utf8',
  );
  assert.match(
    css,
    /\.portfolio-demo\.is-dark \.portfolio-on-track\s*\{[^}]*color:\s*#6ce9a6[^}]*background:\s*#103c2d/,
  );
  assert.match(
    css,
    /\.portfolio-demo\.is-dark \.portfolio-at-risk\s*\{[^}]*color:\s*#fda29b[^}]*background:\s*#5d1f1a/,
  );
  assert.match(
    css,
    /\.portfolio-demo\.is-dark \.portfolio-planning\s*\{[^}]*color:\s*#84adff[^}]*background:\s*#1e3a5f/,
  );
});

test('uses an accessible outlined icon control in every framework', async () => {
  for (const file of [
    'project-portfolio.vue',
    'project-portfolio.ts',
    'project-portfolio.react.tsx',
    'project-portfolio.angular.ts',
  ]) {
    const source = await readFile(new URL(file, sourceRoot), 'utf8');
    assert.match(source, /portfolio-toggle/);
    assert.match(source, /fa-angles-(up|down)/);
    assert.match(source, /aria-label/);
  }
});
