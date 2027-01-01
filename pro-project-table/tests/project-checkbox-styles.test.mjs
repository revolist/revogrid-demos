import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const publicProStyles = readFileSync(
  new URL(import.meta.resolve('@revolist/revogrid-pro/styles.css')),
  'utf8',
);

const styles = readFileSync(
  new URL('../src/project-tracker-styles/_grid.scss', import.meta.url),
  'utf8',
);
const darkStyles = readFileSync(
  new URL('../src/project-tracker-styles/_dark.scss', import.meta.url),
  'utf8',
);
test('disabled text filters remain hidden', () => {
  // The installed Pro stylesheet owns text-input surface and disabled states.
  assert.match(
    publicProStyles,
    /\.filter-input input\[type=text\]:disabled[^{]*\{[^}]*visibility:hidden/,
  );
});

test('row selection uses the shared Pro plugin and public checkbox styles', () => {
  const plugins = readFileSync(
    new URL('../src/project-tracker/plugins.ts', import.meta.url),
    'utf8',
  );
  assert.match(plugins, /projectPlugins\s*=\s*\[[\s\S]*?RowSelectPlugin/);
  assert.match(publicProStyles, /\.rv-checkbox\{[^}]*appearance:none/);
  assert.match(publicProStyles, /\.rv-checkbox:checked/);
  for (const variant of [
    'project-table.ts',
    'project-table.react.tsx',
    'project-table.vue',
    'project-table.angular.ts',
  ]) {
    const source = readFileSync(
      new URL(`../src/${variant}`, import.meta.url),
      'utf8',
    );
    assert.match(source, /import ['"]@revolist\/ui\/styles\.css['"]/);
    assert.match(source, /projectRowSelect/);
  }
});

test('all framework variants synchronize the grid theme', () => {
  const variants = [
    'project-table.ts',
    'project-table.react.tsx',
    'project-table.vue',
    'project-table.angular.ts',
  ];

  for (const file of variants) {
    const source = readFileSync(
      new URL(`../src/${file}`, import.meta.url),
      'utf8',
    );
    assert.match(source, /observeCurrentTheme/, file);
  }
});

test('all framework variants enable column dragging', () => {
  const variants = [
    ['project-table.ts', /grid\.canMoveColumns\s*=\s*true/],
    ['project-table.react.tsx', /canMoveColumns=\{true\}/],
    ['project-table.vue', /:can-move-columns="true"/],
    ['project-table.angular.ts', /\[canMoveColumns\]="true"/],
  ];

  for (const [file, pattern] of variants) {
    const source = readFileSync(
      new URL(`../src/${file}`, import.meta.url),
      'utf8',
    );
    assert.match(source, pattern, file);
  }
});

test('semantic block columns fill the complete grid cell', () => {
  const renderers = readFileSync(
    new URL('../src/project-tracker/renderers.ts', import.meta.url),
    'utf8',
  );
  const tokens = readFileSync(
    new URL('../src/project-tracker-styles/_tokens.scss', import.meta.url),
    'utf8',
  );

  assert.match(
    renderers,
    /cellProperties:\s*\(\)\s*=>\s*\(\{[\s\S]*?class:\s*'project-block-cell'/,
  );
  assert.match(
    styles,
    /\.rgCell:is\(\.project-block-cell, \.project-timeline-cell\)[\s\S]*?padding:\s*0\s*!important/,
  );
  assert.match(
    tokens,
    /@mixin full-cell-block\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?inset:\s*0;/,
  );
});

test('project tags and synced owner options keep one aligned visual surface', () => {
  const columns = readFileSync(
    new URL('../src/project-tracker/columns.ts', import.meta.url),
    'utf8',
  );
  const dropdownStyles = readFileSync(
    new URL('../src/project-tracker-styles/_dropdowns.scss', import.meta.url),
    'utf8',
  );

  assert.match(
    styles,
    /\.selected-values\s*\{[\s\S]*?justify-content:\s*flex-start/,
  );
  assert.match(
    dropdownStyles,
    /\.selected-tag:has\(\.project-skill--#\{[\s\S]*?background:\s*list\.nth\(\$pair,\s*1\)/,
  );
  assert.match(
    columns,
    /project-owner-select\$\{isOptionTemplate\s*\?\s*' project-owner-filter-option'/,
  );
  assert.match(
    dropdownStyles,
    /\.project-owner-filter-option\s*\{[\s\S]*?justify-content:\s*flex-start;[\s\S]*?gap:\s*space\(3\)/,
  );
});

test('dark project skill tags use dark semantic surfaces', () => {
  assert.match(darkStyles, /@use\s+['"]sass:list['"]/);
  assert.match(
    darkStyles,
    /@each\s+\$name,\s*\$pair\s+in\s+\$label-colors[\s\S]*?\.project-skill--#\{(?:''|"")\s*\+\s*\$name\}[\s\S]*?background:\s*color-mix\([\s\S]*?color:\s*color-mix\(/,
  );
  assert.match(
    darkStyles,
    /\.selected-tag:has\(\.project-skill--#\{(?:''|"")\s*\+\s*\$name\}\)\s*\{[\s\S]*?color:\s*color-mix\(/,
  );
});

test('project rows expose the shared Pro row-order configuration', () => {
  const columns = readFileSync(
    new URL('../src/project-tracker/columns.ts', import.meta.url),
    'utf8',
  );
  const plugins = readFileSync(
    new URL('../src/project-tracker/plugins.ts', import.meta.url),
    'utf8',
  );

  assert.match(columns, /prop:\s*'task',[\s\S]*?rowDrag:\s*true/);
  assert.match(
    plugins,
    /projectRowOrder[\s\S]*?prop:\s*'task'[\s\S]*?preview:\s*'compact'/,
  );
  assert.match(plugins, /projectRowSelect[\s\S]*?rowOrder:\s*true/);
});

test('all framework variants bind row ordering and selected-row dragging', () => {
  const variants = [
    [
      'project-table.ts',
      /grid\.rowOrder\s*=\s*projectRowOrder[\s\S]*?grid\.rowSelect\s*=\s*projectRowSelect/,
    ],
    [
      'project-table.react.tsx',
      /rowOrder=\{projectRowOrder\}[\s\S]*?rowSelect=\{projectRowSelect\}/,
    ],
    [
      'project-table.vue',
      /:row-order\.prop="projectRowOrder"[\s\S]*?:row-select\.prop="projectRowSelect"/,
    ],
    [
      'project-table.angular.ts',
      /\[rowOrder\]="projectRowOrder"[\s\S]*?\[rowSelect\]="projectRowSelect"/,
    ],
  ];

  for (const [file, pattern] of variants) {
    const source = readFileSync(
      new URL(`../src/${file}`, import.meta.url),
      'utf8',
    );
    assert.match(source, pattern, file);
  }
});

test('the project Sort menu exposes additive multi-column sorting', () => {
  const actions = readFileSync(
    new URL('../src/project-tracker/actions.ts', import.meta.url),
    'utf8',
  );
  const toolbar = readFileSync(
    new URL('../src/project-tracker/toolbar.ts', import.meta.url),
    'utf8',
  );

  assert.match(actions, /applyProjectSort\([\s\S]*?additive\s*=\s*false/);
  assert.match(
    actions,
    /updateColumnSorting\(column,\s*sort\.order,\s*additive\)/,
  );
  assert.match(
    toolbar,
    /action:\s*'sort';\s*value:\s*ProjectSortValue;\s*additive:\s*boolean/,
  );
  assert.match(toolbar, /Shift-click to add another sort/);
  assert.match(
    toolbar,
    /onClickCapture:\s*\(event: MouseEvent\)\s*=>\s*\{\s*shiftKey\s*=\s*event\.shiftKey/,
  );
  assert.match(
    toolbar,
    /onKeyDownCapture:\s*\(event: KeyboardEvent\)\s*=>\s*\{\s*shiftKey\s*=\s*event\.shiftKey/,
  );
  assert.match(toolbar, /additive:\s*shiftKey/);
});

test('all framework variants forward additive toolbar sorting', () => {
  const variants = [
    ['project-table.ts', /applyProjectSort\([^;]*detail\.additive\)/],
    [
      'project-table.react.tsx',
      /changeSort\(detail\.value,\s*detail\.additive\)/,
    ],
    ['project-table.vue', /changeSort\(detail\.value,\s*detail\.additive\)/],
    [
      'project-table.angular.ts',
      /changeSort\(detail\.value,\s*detail\.additive\)/,
    ],
  ];

  for (const [file, pattern] of variants) {
    const source = readFileSync(
      new URL(`../src/${file}`, import.meta.url),
      'utf8',
    );
    assert.match(source, pattern, file);
  }
});
