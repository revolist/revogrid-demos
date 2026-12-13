import assert from 'node:assert/strict';
import test from 'node:test';
import { getSpreadsheetLeafColumns } from '../../../src/spreadsheet/columns';
import {
  createSpreadsheetWorkbook,
  SPREADSHEET_ADVANCED_FORMATS,
} from '../../../src/spreadsheet/workbook';

test('declares native percentage export semantics on Range and Trend presentations', () => {
  const exportFormats = Object.fromEntries(
    SPREADSHEET_ADVANCED_FORMATS.map((format) => [
      format.id,
      format.excelNumberFormat,
    ]),
  );

  assert.deepEqual(exportFormats, {
    'spreadsheet-range': '0.0%',
    'spreadsheet-trend': '0.0%',
  });
});

test('exports pasted monthly operands as numbers and preserves text fields', () => {
  const columns = getSpreadsheetLeafColumns(
    createSpreadsheetWorkbook().columns,
  );
  for (const prop of ['jan', 'feb', 'mar', 'target']) {
    const properties = columns.find((column) => column.prop === prop)
      ?.excelExport?.cellProperties;
    assert.ok(properties);
    const input = (value: string) =>
      ({ value }) as Parameters<typeof properties>[0];
    assert.deepEqual(properties(input(' 12.5 ')), {
      value: 12.5,
      type: Number,
    });
    assert.equal(properties(input('')), undefined);
    assert.equal(properties(input('unavailable')), undefined);
  }
  assert.equal(
    columns.find((column) => column.prop === 'owner')?.excelExport,
    undefined,
  );
});
