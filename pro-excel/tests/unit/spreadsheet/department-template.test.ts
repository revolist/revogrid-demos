import assert from 'node:assert/strict';
import test from 'node:test';
import { getSpreadsheetLeafColumns } from '../../../src/spreadsheet/columns';
import { createSpreadsheetColumns } from '../../../src/spreadsheet/workbook';

function getDepartmentColumn() {
  const departmentColumn = getSpreadsheetLeafColumns(
    createSpreadsheetColumns([]),
  ).find((column) => column.prop === 'department');

  assert.ok(departmentColumn?.cellTemplate);
  return departmentColumn;
}

for (const value of ['', null, undefined]) {
  test(`department template renders no tag for ${String(value) || 'an empty string'}`, () => {
    let renderCalls = 0;
    const h = (...args: unknown[]) => {
      renderCalls += 1;
      return { args };
    };

    const column = getDepartmentColumn();
    const rendered = column.cellTemplate!(h as never, { value, column } as never);

    assert.equal(rendered, '');
    assert.equal(renderCalls, 0);
  });
}

test('department template renders a colored pill for a body value', () => {
  const column = getDepartmentColumn();
  const h = (tag: string, props: Record<string, unknown>, value: string) => ({
    tag,
    props,
    value,
  });

  const rendered = column.cellTemplate!(
    h as never,
    { value: 'Sales', column } as never,
  ) as unknown as {
    tag: string;
    props: { style: Record<string, string> };
    value: string;
  };

  assert.equal(rendered.value, 'Sales');
  assert.match(rendered.props.style['--badge-cell-value-background-color'], /#ddeafe/);
});

test('department template renders pinned totals as plain text', () => {
  const column = getDepartmentColumn();
  const label = 'Total – 40 rows';
  const rendered = column.cellTemplate!(
    (() => assert.fail('The total should render without a wrapper')) as never,
    { value: label, column, type: 'rowPinEnd' } as never,
  );
  assert.equal(rendered, label);
});
