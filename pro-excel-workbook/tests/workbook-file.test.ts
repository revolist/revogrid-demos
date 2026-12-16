import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import {
  getWorkbookFormulaNames,
  removeWorksheetReferences,
  updateWorksheetReferences,
} from '../src/model';
import {
  downloadWorkbook,
  readWorkbook,
  writeWorkbook,
} from '../src/workbook-file';

async function open(workbook: ExcelJS.Workbook) {
  const file = new File([await workbook.xlsx.writeBuffer()], 'budget.xlsx');
  return readWorkbook(file, new ExcelJS.Workbook());
}

async function reopen(sheets: Awaited<ReturnType<typeof readWorkbook>>) {
  const file = new ExcelJS.Workbook();
  const blob = await writeWorkbook(sheets, new ExcelJS.Workbook());
  await file.xlsx.load(await blob.arrayBuffer());
  return file;
}

test('preserves imported worksheet metadata and recalculates named-cell formulas after a shallow snapshot', async () => {
  const workbook = new ExcelJS.Workbook();
  const inputs = workbook.addWorksheet('Tax Assumptions', {
    state: 'veryHidden',
  });
  inputs.getCell('A1').value = 0.2;
  inputs.getCell('A1').name = 'TaxRate';
  const budget = workbook.addWorksheet('Budget');
  budget.getCell('A1').value = 100;
  budget.getCell('A1').numFmt = '$#,##0.00';
  budget.getCell('A2').value = { formula: 'A1*TaxRate', result: 20 };
  budget.getCell('A3').value = {
    text: 'Reference',
    hyperlink: 'https://example.com',
  };
  budget.getCell('A4').value = { error: '#N/A' };
  budget.getCell('A5').value = 'Heading';
  budget.mergeCells('A5:B5');
  budget.getCell('A6').value = '=Text';
  budget.getCell('A7').value = "'=Text";
  budget.getCell('A8').value = { formula: 'UNSUPPORTEDFUNC(1)', result: 17 };
  budget.getCell('A9').value = 'clear me';

  const sheets = await open(workbook);
  assert.equal(sheets[0].hidden, true);
  assert.equal(sheets[1].rows[4].B, null);
  assert.equal(sheets[1].readOnlyCells?.has('B5'), true);
  assert.deepEqual(getWorkbookFormulaNames(sheets), [
    { name: 'TaxRate', kind: 'formula', value: "='Tax Assumptions'!$A$1" },
  ]);
  sheets[1].rows[0].A = 200;
  sheets[1].rows[8].A = '';

  const roundTrip = await reopen(sheets.map((sheet) => ({ ...sheet })));
  const result = roundTrip.getWorksheet('Budget')!;
  assert.equal(roundTrip.getWorksheet('Tax Assumptions')?.state, 'veryHidden');
  assert.equal(roundTrip.definedNames.model[0].name, 'TaxRate');
  assert.equal(result.getCell('A1').numFmt, '$#,##0.00');
  assert.equal(result.getCell('A2').formula, 'A1*TaxRate');
  assert.equal(result.getCell('A2').result, 40);
  assert.equal(result.getCell('A3').hyperlink, 'https://example.com');
  assert.deepEqual(result.getCell('A4').value, { error: '#N/A' });
  assert.equal(result.getCell('B5').master.address, 'A5');
  assert.equal(result.getCell('A6').value, '=Text');
  assert.equal(result.getCell('A7').value, "'=Text");
  assert.equal(result.getCell('A8').result, 17);
  assert.equal(result.getCell('A9').value, null);
});

test('materializes a shared dependent when its imported master is overwritten', async () => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Inputs');
  worksheet.getCell('A1').value = 3;
  worksheet.getCell('A2').value = 4;
  worksheet.fillFormula('B1:B2', 'A1*2', [6, 8]);

  const sheets = await open(workbook);
  sheets[0].rows[0].B = 10;
  const result = (await reopen(sheets)).getWorksheet('Inputs')!;
  assert.equal(result.getCell('B1').value, 10);
  assert.equal(result.getCell('B2').formula, 'A2*2');
  assert.equal(result.getCell('B2').result, 8);
});

test('exports a renamed imported worksheet with its original metadata and defined names', async () => {
  const workbook = new ExcelJS.Workbook();
  const inputs = workbook.addWorksheet('Inputs');
  inputs.getCell('A1').value = 3;
  inputs.getCell('A1').name = 'Rate';
  inputs.getCell('A1').numFmt = '0.00';
  workbook.addWorksheet('Budget').getCell('A1').value = {
    formula: 'Inputs!A1*2',
    result: 6,
  };

  const sheets = await open(workbook);
  const renamed = new Map([['inputs', 'Sales Inputs']]);
  sheets[0].name = 'Sales Inputs';
  sheets[1].rows[0].A = updateWorksheetReferences('=Inputs!A1*2', renamed);

  const roundTrip = await reopen(sheets);
  assert.deepEqual(
    roundTrip.worksheets.map((sheet) => sheet.name),
    ['Sales Inputs', 'Budget'],
  );
  assert.equal(
    roundTrip.getWorksheet('Sales Inputs')?.getCell('A1').numFmt,
    '0.00',
  );
  assert.deepEqual(roundTrip.definedNames.model, [
    { name: 'Rate', ranges: ["'Sales Inputs'!$A$1"] },
  ]);
  assert.equal(
    roundTrip.getWorksheet('Budget')?.getCell('A1').formula,
    "'Sales Inputs'!A1*2",
  );
  assert.equal(roundTrip.getWorksheet('Budget')?.getCell('A1').result, 6);
  assert.equal(
    updateWorksheetReferences(
      `=IF(A1="Inputs!A1",inputs!A1,'Inputs'!A2)`,
      new Map([['inputs', "Team's Inputs"]]),
    ),
    `=IF(A1="Inputs!A1",'Team''s Inputs'!A1,'Team''s Inputs'!A2)`,
  );
});

test('omits a deleted imported worksheet and its defined names on export', async () => {
  const workbook = new ExcelJS.Workbook();
  const input = workbook.addWorksheet('Sales Inputs');
  input.getCell('A1').value = 5;
  input.getCell('A1').name = 'SalesRate';
  workbook.addWorksheet('Budget').getCell('A1').value = {
    formula: "SUM('Sales Inputs'!$A$1:$A$2)",
    result: 5,
  };

  const [, budget] = await open(workbook);
  budget.rows[0].A = removeWorksheetReferences(
    budget.rows[0].A,
    'Sales Inputs',
  );
  const exported = await reopen([budget]);
  assert.deepEqual(
    exported.worksheets.map((sheet) => sheet.name),
    ['Budget'],
  );
  assert.deepEqual(exported.definedNames.model, []);
  assert.equal(
    exported.getWorksheet('Budget')?.getCell('A1').formula,
    'SUM(#REF!)',
  );
});

test('exports worksheet visibility changes while preserving very hidden worksheets', async () => {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet('Budget').getCell('A1').value = 1;
  workbook.addWorksheet('Revenue', { state: 'hidden' }).getCell('A1').value = 2;
  workbook.addWorksheet('Inputs', { state: 'veryHidden' }).getCell('A1').value =
    3;

  const sheets = await open(workbook);
  sheets[0].hidden = true;
  sheets[1].hidden = false;
  const result = await reopen(sheets);
  assert.deepEqual(
    result.worksheets.map((sheet) => sheet.state),
    ['hidden', 'visible', 'veryHidden'],
  );
});

test('preserves the cache on an unchanged imported formula with an unresolved name', async () => {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet('Budget').getCell('A1').value = {
    formula: 'ExternalRate',
    result: 17,
  };
  const sheets = await open(workbook);
  const result = (await reopen(sheets)).getWorksheet('Budget')!.getCell('A1');
  assert.equal(result.formula, 'ExternalRate');
  assert.equal(result.result, 17);
});

test('revokes the generated URL if dispatching the download throws', async (t) => {
  const failure = new Error('Download click failed');
  const url = 'blob:workbook';
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet('Budget').getCell('A1').value = 1;
  const sheets = await open(workbook);
  const create = t.mock.method(URL, 'createObjectURL', () => url);
  const revoke = t.mock.method(URL, 'revokeObjectURL', () => {});
  const document = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => ({
        click: () => {
          throw failure;
        },
      }),
    },
  });
  t.after(() => {
    if (document) Object.defineProperty(globalThis, 'document', document);
    else Reflect.deleteProperty(globalThis, 'document');
  });

  await assert.rejects(
    downloadWorkbook(sheets, 'test.xlsx', async () => new ExcelJS.Workbook()),
    failure,
  );
  assert.equal(create.mock.callCount(), 1);
  assert.deepEqual(
    revoke.mock.calls.map(({ arguments: args }) => args),
    [[url]],
  );
});
