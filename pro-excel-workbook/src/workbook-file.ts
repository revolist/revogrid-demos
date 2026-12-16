import { calculateFormulaWorkbook } from '@revolist/revogrid-pro';
import type { Cell, CellErrorValue, CellValue as ExcelValue } from 'exceljs';
import {
  columnLetter,
  formulaSheets,
  getWorkbookFormulaNames,
  isFormula,
  makeSheet,
  numberKind,
  numberFormatCode,
  updateWorksheetReferences,
  removeWorksheetReferences,
  type CellValue,
  type Sheet,
} from './model';

const workbookMime =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const maxFileSize = 10 * 1024 * 1024;
const maxCells = 100_000;
const excelErrors = new Set([
  '#N/A',
  '#REF!',
  '#NAME?',
  '#DIV/0!',
  '#NULL!',
  '#VALUE!',
  '#NUM!',
]);

type ImportedSheet = { file: ArrayBuffer; values: readonly CellValue[][] };
// Shallow export snapshots keep the original Excel data without exposing it
// as a named property of the grid's sheet model.
const importedSheet = Symbol('importedSheet');
type WorkbookSheet = Sheet & { [importedSheet]?: ImportedSheet };

function readCell(cell: Cell): CellValue {
  if (cell.isMerged && cell.master !== cell) return null;
  const { value, formula } = cell;
  if (formula) return `=${formula}`;
  // Distinguish a literal Excel cell from formula source text in the grid.
  if (isFormula(value)) return `'${value}`;
  if (value == null || value instanceof Date) return value ?? null;
  if (typeof value !== 'object') return value;
  if ('richText' in value)
    return value.richText.map(({ text }) => text).join('');
  if ('text' in value) return value.text;
  if ('error' in value) return value.error;
  return null;
}

export async function readWorkbook(file: File): Promise<Sheet[]> {
  if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > maxFileSize) {
    throw new Error('Choose an .xlsx workbook under 10 MB.');
  }
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const source = await file.arrayBuffer();
  await workbook.xlsx.load(source);
  let cells = 0;
  const sheets = workbook.worksheets.map((worksheet) => {
    cells += worksheet.rowCount * worksheet.columnCount;
    if (cells > maxCells)
      throw new Error('Choose a workbook with up to 100,000 cells.');
    const formats: Record<string, string> = {};
    const readOnlyCells = new Set<string>();
    const values = Array.from({ length: worksheet.rowCount }, (_, row) =>
      Array.from({ length: worksheet.columnCount }, (_, col) => {
        const cell = worksheet.getCell(row + 1, col + 1);
        if (cell.isMerged && cell.master !== cell)
          readOnlyCells.add(cell.address);
        if (cell.numFmt && cell.numFmt !== 'General')
          formats[cell.address] = cell.numFmt;
        return readCell(cell);
      }),
    );
    const tabColor = worksheet.properties.tabColor?.argb;
    const sheet: WorkbookSheet = {
      ...makeSheet(worksheet.name, values),
      numberFormats: formats,
      tabColor:
        tabColor && /^[\da-f]{8}$/i.test(tabColor)
          ? `#${tabColor.slice(2)}`
          : undefined,
      hidden: worksheet.state !== 'visible',
      veryHidden: worksheet.state === 'veryHidden',
      readOnlyCells,
      [importedSheet]: { file: source, values },
    };
    return sheet;
  });
  if (!sheets.length) throw new Error('The workbook contains no sheets.');
  if (!sheets.some((sheet) => !sheet.hidden))
    throw new Error('The workbook contains no visible sheets.');

  for (const { name, ranges } of workbook.definedNames.model) {
    if (ranges.length !== 1) continue;
    const range = ranges[0];
    const separator = range.lastIndexOf('!');
    if (separator < 0) continue;
    const token = range.slice(0, separator);
    const sheetId = token.startsWith("'")
      ? token.slice(1, -1).replaceAll("''", "'")
      : token;
    const sheet = sheets.find(({ id }) => id === sheetId);
    if (!sheet) continue;
    const ref = range.slice(separator + 1);
    sheet.formulaNames ??= [];
    // The grid's workbook-scoped formula aliases can target one cell on
    // another sheet. A range name resolves against its source worksheet.
    sheet.formulaNames.push(
      ref.includes(':')
        ? { name, kind: 'range', scope: 'sheet', sheetId, ref }
        : { name, kind: 'formula', value: `=${range}` },
    );
  }
  return sheets;
}

function formulaResult(
  value: unknown,
): string | number | boolean | Date | CellErrorValue | undefined {
  if (
    value instanceof Date ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
    return value;
  if (typeof value !== 'string') return undefined;
  if (excelErrors.has(value))
    return { error: value as CellErrorValue['error'] };
  if (value === '#ERROR') return { error: '#VALUE!' };
  return value;
}

function sameValue(before: unknown, after: unknown) {
  if (before instanceof Date && after instanceof Date)
    return before.getTime() === after.getTime();
  return (
    Object.is(before ?? null, after ?? null) || (before == null && after === '')
  );
}

function editedFormulaMaster(
  master: Cell,
  sheet: Sheet,
  original: ImportedSheet,
) {
  const { row, col } = master.fullAddress;
  return !sameValue(
    original.values[row - 1]?.[col - 1],
    sheet.rows[row - 1]?.[columnLetter(col - 1)],
  );
}

function writeCell(
  cell: Cell,
  raw: CellValue,
  result: ReturnType<typeof formulaResult>,
) {
  if (isFormula(raw)) {
    cell.value = { formula: raw.slice(1), result };
  } else {
    cell.value =
      typeof raw === 'string' && raw.startsWith("'=")
        ? raw.slice(1)
        : raw === ''
          ? null
          : raw;
  }
}

export async function writeWorkbook(sheets: readonly WorkbookSheet[]) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const source = sheets.find((sheet) => sheet[importedSheet])?.[importedSheet]
    ?.file;
  if (source) await workbook.xlsx.load(source);
  const originalWorksheets = new Map(
    workbook.worksheets.map((worksheet) => [worksheet.name, worksheet]),
  );
  const keptIds = new Set(
    sheets.filter((sheet) => sheet[importedSheet]).map((sheet) => sheet.id),
  );
  const deletedNames: string[] = [];
  for (const [name, worksheet] of originalWorksheets) {
    if (keptIds.has(name)) continue;
    workbook.removeWorksheet(worksheet.id);
    originalWorksheets.delete(name);
    deletedNames.push(name);
  }
  const renamed = new Map<string, string>();
  const usedNames = new Set(
    [...originalWorksheets.keys(), ...sheets.map((sheet) => sheet.name)].map(
      (name) => name.toLowerCase(),
    ),
  );
  let temporaryIndex = 0;
  for (const sheet of sheets) {
    const worksheet = originalWorksheets.get(sheet.id);
    if (!worksheet || sheet.id === sheet.name) continue;
    renamed.set(sheet.id.toLowerCase(), sheet.name);
    // Free original names first so swaps and case-only renames work in ExcelJS.
    let temporaryName: string;
    do {
      temporaryName = `_rename_${++temporaryIndex}`;
    } while (usedNames.has(temporaryName));
    worksheet.name = temporaryName;
  }
  if (renamed.size || deletedNames.length) {
    workbook.definedNames.model = workbook.definedNames.model
      .map(({ name, ranges }) => ({
        name,
        ranges: ranges
          .filter(
            (range) =>
              !deletedNames.some(
                (name) => removeWorksheetReferences(range, name) !== range,
              ),
          )
          .map((range) => updateWorksheetReferences(range, renamed)),
      }))
      .filter(({ ranges }) => ranges.length);
  }
  workbook.calcProperties.fullCalcOnLoad = true;
  const { values } = calculateFormulaWorkbook({
    sheets: formulaSheets(sheets),
    names: getWorkbookFormulaNames(sheets),
  });
  for (const [index, sheet] of sheets.entries()) {
    const original = sheet[importedSheet];
    const worksheet =
      originalWorksheets.get(sheet.id) ?? workbook.addWorksheet(sheet.name);
    worksheet.name = sheet.name;
    worksheet.state = sheet.veryHidden
      ? 'veryHidden'
      : sheet.hidden
        ? 'hidden'
        : 'visible';
    // ExcelJS serializes its workbook sheet list in orderNo order.
    Object.assign(worksheet, { orderNo: index });
    if (sheet.tabColor)
      worksheet.properties.tabColor = {
        argb: `FF${sheet.tabColor.slice(1).toUpperCase()}`,
      };
    for (let col = 0; col < sheet.width; col++) {
      if (!original) worksheet.getColumn(col + 1).width = col === 0 ? 30 : 14;
      const prop = columnLetter(col);
      for (const row of sheet.rows) {
        const raw = row[prop];
        const address = `${prop}${row.rowId + 1}`;
        const format = sheet.numberFormats?.[address];
        if (
          sheet.readOnlyCells?.has(address) ||
          (!original && raw == null && !format)
        )
          continue;
        const cell = worksheet.getCell(row.rowId + 1, col + 1);
        const before = original?.values[row.rowId]?.[col];
        const changed = !sameValue(before, raw);
        const calculated = values[sheet.name]?.[row.rowId]?.[prop];
        const result = formulaResult(calculated);
        const existing = cell.value;
        const formula =
          existing &&
          typeof existing === 'object' &&
          ('formula' in existing || 'sharedFormula' in existing)
            ? existing
            : undefined;
        // Keep Excel's cached result when the local evaluator cannot resolve
        // an unchanged imported formula. Excel can recalculate it on open.
        const keepImportedResult =
          calculated === '#ERROR' ||
          (calculated === '#NAME?' && formula?.result !== undefined);
        if (
          original &&
          !changed &&
          isFormula(raw) &&
          formula &&
          'sharedFormula' in formula &&
          editedFormulaMaster(
            worksheet.getCell(formula.sharedFormula),
            sheet,
            original,
          )
        ) {
          // A shared formula can only survive while its original master exists.
          writeCell(
            cell,
            raw,
            keepImportedResult ? formula.result : result,
          );
        } else if (!original || changed) {
          writeCell(cell, raw ?? null, result);
        } else if (isFormula(raw) && !keepImportedResult && formula) {
          cell.value = { ...formula, result };
        }
        if (format) cell.numFmt = format;
        if (original || raw == null || raw === '') continue;

        const kind = sheet.kinds[row.rowId];
        if (['header', 'section', 'total', 'key'].includes(kind))
          cell.font = { bold: true };
        const number = numberKind(sheet, row.rowId, col);
        if (!format && number) cell.numFmt = numberFormatCode(number);
        if (kind === 'header' || kind === 'key') {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFEAF4ED' },
          };
        }
      }
    }
  }
  return new Blob([await workbook.xlsx.writeBuffer()], { type: workbookMime });
}

export async function downloadWorkbook(
  sheets: readonly Sheet[],
  filename: string,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const workbook = await writeWorkbook(sheets);
  signal?.throwIfAborted();
  const url = URL.createObjectURL(workbook);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
