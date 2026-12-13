import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTreeColumns,
  createTreeConfig,
  createTreeFilterConfig,
  createTreeRows,
  TREE_EXPORT_CONFIG,
} from '../src/tree.shared.ts';

test('expanded tree has enough rows to exercise scrolling', () => {
  const rows = createTreeRows();

  assert.ok(rows.length >= 24);
  assert.ok(rows.filter((row) => row.parentId !== null).length >= 20);
});

test('status selection templates preserve the display label casing', () => {
  const filter = createTreeFilterConfig(createTreeRows());
  const template = filter.selection.itemTemplate.status;
  const rendered = template(
    (tag, props, content) => ({ tag, props, content }),
    {
      value: 'at risk',
      label: 'At risk',
    },
  );

  assert.equal(rendered.content, 'At risk');
  assert.match(rendered.props.class, /tree-status--at-risk/);
});

test('salary uses a currency-formatted slider filter', () => {
  const rows = createTreeRows();
  const salaryColumn = createTreeColumns(rows).find(
    ({ prop }) => prop === 'salary',
  );
  const filter = createTreeFilterConfig(rows);

  assert.deepEqual(salaryColumn?.filter, ['slider']);
  assert.equal(filter.slider?.formatValue?.(126000), '$126,000');
});

test('Excel export preserves tree presentation and native salary values', () => {
  const rows = createTreeRows();
  const columns = createTreeColumns(rows);
  const teamMember = columns.find(({ prop }) => prop === 'fullName');
  const status = columns.find(({ prop }) => prop === 'status');
  const salary = columns.find(({ prop }) => prop === 'salary');

  const root = teamMember?.excelExport?.cellProperties?.({
    value: 'Maya Chen',
    model: rows[0],
  });
  const nested = teamMember?.excelExport?.cellProperties?.({
    value: 'Eva Green',
    model: rows[2],
  });
  const statusCell = status?.excelExport?.cellProperties?.({
    value: 'At risk',
    model: rows[2],
  });
  const salaryCell = salary?.excelExport?.cellProperties?.({
    value: 154000,
    model: rows[2],
  });

  assert.equal(root?.indent, 0);
  assert.equal(root?.fontWeight, 'bold');
  assert.equal(nested?.indent, 2);
  assert.equal(statusCell?.backgroundColor, '#FEF3C7');
  assert.equal(salaryCell?.value, 154000);
  assert.equal(salaryCell?.format, '$#,##0');
  assert.equal(salaryCell?.align, 'right');
});

test('Excel export keeps each tree record once while a parent is pinned', () => {
  const [parent, child] = createTreeRows();
  const header = [{ value: 'Team member' }];
  const parentCells = [{ value: parent.fullName }];
  const childCells = [{ value: child.fullName }];
  const context = {
    sourceRows: [
      { rowType: 'rowPinStart', model: parent },
      { rowType: 'rgRow', model: parent },
      { rowType: 'rgRow', model: child },
    ],
    rows: [parent, parent, child],
    headerRowsCount: 1,
    cellRows: [header, parentCells, parentCells, childCells],
    gridDerivedOptions: { stickyRowsCount: 2 },
  };

  const transformed = TREE_EXPORT_CONFIG.exportTransformers[0](context);
  assert.deepEqual(transformed.cellRows, [header, parentCells, childCells]);
  assert.equal(transformed.gridDerivedOptions.stickyRowsCount, 1);
  assert.deepEqual(context.rows, [parent, child]);
  assert.deepEqual(
    context.sourceRows.map(({ model }) => model),
    [parent, child],
  );
});

test('tree config preserves live expansion state across framework refreshes', () => {
  const rows = createTreeRows();
  const expandedRowIds = new Set(['product', 'platform', 'experience']);
  const config = createTreeConfig(rows, {
    expandedRowIds,
  });

  assert.deepEqual(config.expandedRowIds, expandedRowIds);
  assert.notEqual(config.expandedRowIds, expandedRowIds);
  assert.equal(config.stickyParents, true);
});

test('selection filters reuse team member and status cell templates', () => {
  const rows = createTreeRows();
  const selection = createTreeFilterConfig(rows).selection;

  assert.deepEqual(selection?.syncCellTemplate, {
    fullName: true,
    status: true,
  });
  assert.equal(typeof selection?.itemTemplate?.fullName, 'function');
  assert.equal(typeof selection?.itemTemplate?.status, 'function');
  assert.equal(selection?.sortDirection, 'asc');
  assert.deepEqual(selection?.getItems?.fullName?.('fullName')[0], {
    value: 'Maya Chen',
    label: 'Maya Chen',
    id: 'product',
    avatar: 'https://randomuser.me/api/portraits/women/1.jpg',
    fullName: 'Maya Chen',
  });
});
