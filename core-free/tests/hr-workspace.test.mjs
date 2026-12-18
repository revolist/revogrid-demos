import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { transformWithEsbuild } from 'vite';

const source = await readFile(
  new URL('../src/hr-workspace.ts', import.meta.url),
  'utf8',
);
const { code } = await transformWithEsbuild(source, 'hr-workspace.ts', {
  format: 'esm',
  loader: 'ts',
  target: 'esnext',
});
const {
  applyHRWorkspaceToColumns,
  clearHRWorkspace,
  createHRWorkspaceController,
  getHRWorkspaceRowCount,
  HR_DEFAULT_ROW_COUNT,
  HR_WORKSPACE_STORAGE_KEY,
  loadHRWorkspace,
} = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
);

function createStorage(initialValue) {
  const values = new Map(
    initialValue ? [[HR_WORKSPACE_STORAGE_KEY, initialValue]] : [],
  );
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test('loads valid state and safely ignores invalid storage', () => {
  assert.deepEqual(loadHRWorkspace(createStorage('{"rowCount":1000}')), {
    rowCount: 1000,
  });
  assert.deepEqual(loadHRWorkspace(createStorage('{broken')), {});
  assert.deepEqual(loadHRWorkspace(createStorage('null')), {});
});

test('validates saved row counts against the demo choices', () => {
  const choices = [1_000, 10_000, 100_000, 1_000_000];
  assert.equal(getHRWorkspaceRowCount({ rowCount: 1_000 }, choices), 1_000);
  assert.equal(getHRWorkspaceRowCount({ rowCount: 100 }, choices), 100_000);
  assert.equal(getHRWorkspaceRowCount({ rowCount: 999 }, choices), 100_000);
  assert.equal(getHRWorkspaceRowCount({}, choices), 100_000);
  assert.equal(HR_DEFAULT_ROW_COUNT, 100_000);
});

test('reapplies grouped column order, widths, and sorting without losing groups', () => {
  const columns = [
    {
      name: 'Employee',
      children: [
        { prop: 'name', size: 200 },
        { prop: 'company', size: 150 },
      ],
    },
    { prop: 'salary', size: 120 },
  ];
  const result = applyHRWorkspaceToColumns(columns, {
    columnOrder: ['salary', 'company', 'name'],
    columnWidths: { company: 240 },
    sorting: { columns: [{ prop: 'salary', order: 'desc' }] },
  });

  assert.equal(result[0].prop, 'salary');
  assert.equal(result[0].order, 'desc');
  assert.equal(result[1].name, 'Employee');
  assert.deepEqual(
    result[1].children.map((column) => column.prop),
    ['company', 'name'],
  );
  assert.equal(result[1].children[0].size, 240);
});

test('clears only the Grid at Scale workspace key', () => {
  const storage = createStorage('{}');
  clearHRWorkspace(storage);
  assert.equal(storage.getItem(HR_WORKSPACE_STORAGE_KEY), null);
});

test('does not mark a saved workspace dirty when sorting is repeated', async () => {
  const grid = new EventTarget();
  let dirty = 0;
  const controller = createHRWorkspaceController(
    grid,
    {},
    () => {
      dirty++;
    },
    createStorage(),
  );
  const sorting = (order) =>
    grid.dispatchEvent(
      new CustomEvent('aftersortingapply', {
        detail: { sorting: { name: order }, sortingOrder: ['name'] },
      }),
    );
  sorting('asc');
  assert.equal(dirty, 1);
  await controller.save({ rowCount: 1000, theme: 'default' });
  sorting('asc');
  assert.equal(dirty, 1);
  sorting('desc');
  assert.equal(dirty, 2);
  controller.destroy();
});

test('saves the reordered and resized layout from the grid events', async () => {
  const storage = createStorage();
  const grid = new EventTarget();
  const controller = createHRWorkspaceController(grid, {}, () => {}, storage);
  grid.dispatchEvent(
    new CustomEvent('aftercolumnresize', {
      detail: { 0: { prop: 'name', size: 270 } },
    }),
  );
  grid.dispatchEvent(
    new CustomEvent('columndragend', {
      detail: { columns: [{ prop: 'company' }, { prop: 'name' }] },
    }),
  );

  const saved = await controller.save({ rowCount: 10000, theme: 'ocean' });
  assert.deepEqual(saved.columnOrder, ['company', 'name']);
  assert.deepEqual(saved.columnWidths, { name: 270 });
  assert.deepEqual(loadHRWorkspace(storage), saved);
  controller.destroy();
});

test('saves the replacement column layout and keeps other view settings', async () => {
  const storage = createStorage();
  const grid = new EventTarget();
  const sorting = { columns: [{ prop: 'name', order: 'asc' }] };
  const filter = { collection: { name: { type: 'contains', value: 'Ada' } } };
  const controller = createHRWorkspaceController(
    grid,
    {
      columnOrder: ['company', 'name'],
      columnWidths: { name: 270 },
      sorting,
      filter,
    },
    () => {},
    storage,
  );
  grid.dispatchEvent(
    new CustomEvent('aftercolumnsset', {
      detail: {
        columns: {
          columns: {
            rgCol: [
              { prop: 'name', size: 210 },
              { prop: 'company', size: 150 },
            ],
          },
        },
      },
    }),
  );

  const saved = await controller.save({ rowCount: 10000, theme: 'ocean' });
  assert.deepEqual(saved.columnOrder, ['name', 'company']);
  assert.deepEqual(saved.columnWidths, { name: 210, company: 150 });
  assert.deepEqual(saved.sorting, sorting);
  assert.deepEqual(saved.filter, filter);
  controller.destroy();
});
