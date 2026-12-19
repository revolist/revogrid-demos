import type { DataType } from '@revolist/revogrid';
import type {
  FormulaNameDefinition,
  FormulaWorkbookSheet,
} from '@revolist/revogrid-pro';

export type CellValue = string | number | boolean | Date | null;
export type RowKind =
  | ''
  | 'header'
  | 'section'
  | 'input'
  | 'formula'
  | 'total'
  | 'key'
  | 'percent'
  | 'assumption';
export type Sheet = {
  id: string;
  name: string;
  rows: DataType[];
  kinds: readonly RowKind[];
  width: number;
  northstar: boolean;
  financialTemplate?: string;
  numberFormats?: Readonly<Record<string, string>>;
  hidden?: boolean;
  veryHidden?: boolean;
  tabColor?: string;
  readOnlyCells?: ReadonlySet<string>;
  formulaNames?: FormulaNameDefinition[];
};

export function getWorkbookFormulaNames(
  sheets: readonly Sheet[],
): FormulaNameDefinition[] {
  return sheets.flatMap((sheet) => sheet.formulaNames ?? []);
}

export function columnLetter(index: number): string {
  let letters = '';
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    letters = String.fromCharCode(65 + ((value - 1) % 26)) + letters;
  }
  return letters;
}

export function formulaSheets(
  sheets: readonly Sheet[],
): FormulaWorkbookSheet[] {
  return sheets.map(({ name, rows, width }) => ({
    id: name,
    rows,
    rowIdProp: 'rowId',
    columns: Array.from({ length: width }, (_, index) => ({
      prop: columnLetter(index),
    })),
  }));
}

export function makeSheet(
  id: string,
  cells: readonly CellValue[][],
  kinds: readonly RowKind[] = [],
): Sheet {
  const northstar = kinds.length > 0;
  const width = cells.reduce((count, row) => Math.max(count, row.length), 1);
  const rows = Array.from(
    { length: Math.max(1, cells.length + (northstar ? 6 : 0)) },
    (_, index) => ({
      rowId: index,
      ...Object.fromEntries(
        (cells[index] ?? []).map((value, col) => [columnLetter(col), value]),
      ),
    }),
  );
  return { id, name: id, rows, kinds, width, northstar };
}

export function isFormula(value: unknown): value is `=${string}` {
  return typeof value === 'string' && value.startsWith('=');
}

const sheetQualifier = String.raw`('(?:[^']|'')*'|(?<![\p{L}\p{N}_.\]])[\p{L}\p{N}_.]+)!`;
const sheetReference = new RegExp(
  String.raw`"(?:[^"]|"")*"|${sheetQualifier}`,
  'gu',
);
const sheetCellReference = new RegExp(
  String.raw`"(?:[^"]|"")*"|${sheetQualifier}(?:\$?([A-Z]{1,3})\$?(\d+)(?::\$?[A-Z]{1,3}\$?\d+)?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3}|\$?\d+:\$?\d+)`,
  'giu',
);

export function worksheetNameFromReference(token: string) {
  return token.startsWith("'")
    ? token.slice(1, -1).replaceAll("''", "'")
    : token;
}

export function firstWorksheetCellReference(value: string) {
  for (const [, token, column, row] of value.matchAll(sheetCellReference)) {
    if (column && row) {
      return {
        worksheet: worksheetNameFromReference(token),
        address: column.toUpperCase() + row,
      };
    }
  }
}

export function hasWorksheetReference(value: string) {
  for (const [, token] of value.matchAll(sheetReference)) {
    if (token) return true;
  }
  return false;
}

export function updateWorksheetReferences(
  value: string,
  renamed: ReadonlyMap<string, string>,
) {
  return value.replace(sheetReference, (match, token?: string) => {
    const name =
      token && renamed.get(worksheetNameFromReference(token).toLowerCase());
    return name ? `'${name.replaceAll("'", "''")}'!` : match;
  });
}

export function removeWorksheetReferences(value: string, name: string) {
  const deleted = name.toLowerCase();
  return value.replace(sheetCellReference, (match, token?: string) =>
    token && worksheetNameFromReference(token).toLowerCase() === deleted
      ? '#REF!'
      : match,
  );
}

export function numberFormatCode(
  kind: 'currency' | 'percent',
  decimals = kind === 'percent' ? 1 : 0,
) {
  const pattern = decimals ? `0.${'0'.repeat(decimals)}` : '0';
  if (kind === 'percent') return `${pattern}%;"−"${pattern}%;${pattern}%`;
  return `"€"#,##${pattern};"−€"#,##${pattern};"–"`;
}

export function financialTemplateFor(sheet: Sheet) {
  return sheet.financialTemplate ?? (sheet.northstar ? sheet.id : undefined);
}

export function numberKind(sheet: Sheet, row: number, col: number) {
  const template = financialTemplateFor(sheet);
  if (
    !template ||
    col === 0 ||
    ['header', 'section'].includes(sheet.kinds[row])
  )
    return '';
  if (template === 'Expenses') return col === 3 || col === 4 ? 'currency' : '';
  if (sheet.kinds[row] === 'percent' || sheet.kinds[row] === 'assumption')
    return 'percent';
  if (template === 'Forecast' && col === 7 && row !== 12) return 'percent';
  return 'currency';
}
