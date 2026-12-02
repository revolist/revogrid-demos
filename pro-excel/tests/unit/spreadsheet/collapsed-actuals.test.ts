import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createSpreadsheetWorkbook } from '../../../src/spreadsheet/workbook';

test('collapsed Actuals renders the computed placeholder value', () => {
  const workbook = createSpreadsheetWorkbook();
  const group = (workbook.columns as any[]).find(
    (column) => column.name === 'Actuals',
  );
  const row = workbook.rows[0];
  const value = group.placeholder.value({ model: row });
  assert.equal(value, 412000);
  const result = group.placeholder.cellTemplate(
    (_tag: unknown, _props: unknown, text: unknown) => text,
    {
      model: { ...row, jan: value },
      value,
    },
  );
  assert.equal(result, '$412,000');
});
