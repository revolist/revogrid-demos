import {
  defaultCellCompare,
  definePlugin,
  filterNames,
  SortingPlugin,
  type ColumnRegular,
  type Order,
  type PluginProviders,
} from '@revolist/revogrid';
import { formatNumberDraft, parseNumberInput } from '@revolist/ui/number-input';
import {
  AdvanceFilterPlugin,
  AutoFillPlugin,
  BEFORE_FILTER_OPTION_SOURCE_ROW_EVENT,
  BEFORE_GRID_EDIT_RESOLVE_EVENT,
  BEFORE_HIST_EDIT_EVENT,
  CellReferencePlugin,
  CellValidatePlugin,
  ColumnDropdown,
  ColumnStretchPlugin,
  DataGridContextMenuPlugin,
  DataGridFormattingPlugin,
  EventManagerPlugin,
  FormulaBarPlugin,
  FormulaDependencyHighlightPlugin,
  FormulaPlugin,
  GridFindPlugin,
  GridNotesPlugin,
  HistoryPlugin,
  InMemoryGridNoteAdapter,
  defineHistoryControls,
  DataGridFormattingPanelPlugin,
  createDataGridExcelNumberFormat,
  inferDataGridFormattingKind,
  type DataGridFormattingRuntimeState,
  type EventManagerEvent,
  type FormulaBarControlAdapter,
  type FormulaBarControlContext,
  type HistoryConfig,
  type HistoryStorageState,
  type DataGridContextMenuConfig,
  type GridNote,
} from '@revolist/revogrid-pro';
import {
  billing,
  categories,
  createNorthstarWorkbook,
  statuses,
} from './fixtures';
import {
  columnLetter,
  financialTemplateFor,
  formulaSheets,
  getWorkbookFormulaNames,
  hasWorksheetReference,
  isFormula,
  makeSheet,
  numberKind,
  numberFormatCode,
  updateWorksheetReferences,
  removeWorksheetReferences,
  type Sheet,
} from './model';
import {
  cellPresentation,
  expenseChoicePill,
  isChangeCell,
  northstarTemplate,
  worksheetTabColor,
} from './presentation';

export const title = 'Northstar — FY2027 Operating Budget';
export const summary = 'Edit a cell. Four linked sheets recalculate instantly.';
export const rowHeaders: ColumnRegular = {
  prop: 'rowId',
  size: 44,
  name: '',
  cellTemplate: (h, { model }) => h('span', null, String(model.rowId + 1)),
};
export const columnTypes = { choice: ColumnDropdown };
export const filterConfig = {
  selection: {
    sourceRowTypes: ['rgRow' as const],
    excelMode: 'windows' as const,
  },
  columnFilterButton: false,
};

const contextMenu: DataGridContextMenuConfig = {
  areas: { rowHeader: false, columnHeader: false },
  hiddenItems: { 'menu.rows': true, 'menu.schema': true },
  formatting: {
    locale: 'en-IE',
    currencies: ['EUR'],
    fontFamilies: ['Geist', 'Geist Mono', 'Georgia'],
    localeText: {
      presetLabels: { currency: 'Currency format', percent: 'Percent format' },
    },
    resolveValueKind: (selection) =>
      inferDataGridFormattingKind(selection, {}, ({ model, column }) => {
        const value = model[column.prop];
        return isFormula(value) ? 0 : value;
      }),
    advancedFormats: { presetEditors: { currency: false, percent: false } },
  },
};

const editors = { B: categories, C: billing, G: statuses };
const vendorHeaderRow = 0;
const vendorSummaryRow = 14;
function financialOptions(kind: 'currency' | 'percent') {
  return { kind, currency: 'EUR', locale: 'en-GB', precision: 20 };
}

function financialInput(value: unknown, kind: 'currency' | 'percent') {
  if (typeof value !== 'string' || isFormula(value)) return value;
  const parsed = parseNumberInput(
    value,
    financialOptions(value.trimEnd().endsWith('%') ? 'percent' : kind),
  );
  return parsed.error ? value : parsed.value;
}

function isFinancialValue(value: unknown, kind: 'currency' | 'percent') {
  const parsed = financialInput(value, kind);
  return (
    parsed == null ||
    isFormula(parsed) ||
    (typeof parsed === 'number' && Number.isFinite(parsed))
  );
}

function makeFinancialFormulaBar(
  sheet: Sheet,
  grid: HTMLRevoGridElement,
): FormulaBarControlAdapter {
  const getKind = ({
    model,
    state,
    format,
  }: Pick<FormulaBarControlContext, 'model' | 'state' | 'format'>) => {
    if (
      format?.value?.kind === 'preset' &&
      ['currency', 'percent'].includes(format.value.preset)
    )
      return format.value.preset as 'currency' | 'percent';
    if (format?.value?.kind === 'code' && format.value.formatCode.includes('%'))
      return 'percent';
    return numberKind(sheet, model.rowId, state.colIndex ?? 0);
  };

  return {
    id: 'northstar-financial',
    matches: (context) => Boolean(getKind(context)),
    mount(host, first) {
      let context = first;
      const input = host.ownerDocument.createElement('input');
      input.className = 'rv-control rv-formula-bar-input';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', `Edit ${String(context.column.prop)}`);
      host.append(input);

      const reset = () => {
        const kind = getKind(context);
        const value = context.rawValue;
        input.value =
          typeof value === 'number' && kind
            ? formatNumberDraft(value, financialOptions(kind))
            : String(value ?? '');
        input.setCustomValidity('');
        input.removeAttribute('aria-invalid');
      };
      input.addEventListener('input', () => {
        input.setCustomValidity('');
        input.removeAttribute('aria-invalid');
      });
      input.addEventListener('keydown', async (event) => {
        event.stopPropagation();
        if (event.isComposing || !['Enter', 'Escape'].includes(event.key))
          return;
        event.preventDefault();
        if (event.key === 'Escape') {
          reset();
          return;
        }
        const kind = getKind(context);
        if (!kind || input.disabled) return;
        const value = financialInput(input.value, kind);
        if (!isFinancialValue(value, kind)) {
          input.setAttribute('aria-invalid', 'true');
          input.setCustomValidity('Enter a number or a formula.');
          input.reportValidity();
          return;
        }
        const next = await context.commit(value);
        if (!input.isConnected) return;
        if (next.invalid) {
          input.setAttribute('aria-invalid', 'true');
          input.setCustomValidity(next.validationMessage ?? 'Invalid value.');
          input.reportValidity();
        } else {
          reset();
        }
      });

      let disposed = false;
      let detachReferences: (() => void) | undefined;
      void grid.getPlugin(CellReferencePlugin).then((picker) => {
        if (disposed || !picker) return;
        detachReferences = picker.bindEditor(input, {
          get origin() {
            const { rowIndex, colIndex, rowType, colType } = context.state;
            if (
              rowIndex === undefined ||
              colIndex === undefined ||
              !rowType ||
              !colType
            )
              return undefined;
            return { rowIndex, colIndex, rowType, colType };
          },
          navigateAfterCommit: true,
          async commit(text) {
            const next = await context.commit(text);
            if (next.invalid) {
              input.setAttribute('aria-invalid', 'true');
              input.setCustomValidity(
                next.validationMessage ?? 'Invalid value.',
              );
              input.reportValidity();
              return false;
            }
            return true;
          },
          cancel: reset,
        });
      });

      reset();
      input.disabled = first.state.disabled;
      return {
        update(next) {
          const previousKind = getKind(context);
          context = next;
          input.disabled = next.state.disabled;
          if (
            getKind(next) !== previousKind ||
            host.ownerDocument.activeElement !== input
          ) {
            reset();
          }
        },
        focus() {
          input.focus();
        },
        destroy() {
          disposed = true;
          detachReferences?.();
          input.remove();
        },
      };
    },
  };
}

function compareExpenses(
  this: { order?: Order },
  prop: Parameters<typeof defaultCellCompare>[0],
  first: Parameters<typeof defaultCellCompare>[1],
  second: Parameters<typeof defaultCellCompare>[2],
) {
  const fixed = (row: typeof first) =>
    row.rowId === vendorHeaderRow
      ? -1
      : row.rowId >= vendorSummaryRow - 1
        ? row.rowId
        : 0;
  const fixedOrder = fixed(first) - fixed(second);
  return fixedOrder
    ? this.order === 'desc'
      ? -fixedOrder
      : fixedOrder
    : defaultCellCompare.call({}, prop, first, second);
}

// Code formats preserve the editor's draft for the shared strict parser.
function exactNumberFormat(kind: 'currency' | 'percent', decimals?: number) {
  return {
    kind: 'code',
    formatCode: numberFormatCode(kind, decimals),
    locale: 'en-IE',
  } as const;
}

export function sheetColumns(
  sheet: Sheet,
  sheets: readonly Sheet[],
): ColumnRegular[] {
  const monthly = ['Budget', 'Revenue'].includes(sheet.id) && sheet.northstar;
  const expense = sheet.id === 'Expenses' && sheet.northstar;
  const expenseValues = financialTemplateFor(sheet) === 'Expenses';
  return Array.from({ length: sheet.width }, (_, index) => {
    const prop = columnLetter(index);
    const choices = expense ? editors[prop as keyof typeof editors] : undefined;
    return {
      prop,
      name: prop,
      ...(expense
        ? { size: [232, 190, 112, 130, 130, 150, 130, undefined][index] }
        : index === 0
          ? { size: sheet.northstar && sheet.id === 'Forecast' ? 256 : 216 }
          : {}),
      cellTemplate: northstarTemplate(sheet, index, sheets),
      cellProperties: cellPresentation(sheet, index, monthly),
      ...(expense
        ? { filter: 'selection', sortable: true, cellCompare: compareExpenses }
        : {}),
      readonly: ({ model }) =>
        ['header', 'section'].includes(sheet.kinds[model.rowId]) ||
        sheet.readOnlyCells?.has(`${prop}${model.rowId + 1}`) === true,
      dataGridFormat: ({ model }) => {
        const code = sheet.numberFormats?.[`${prop}${model.rowId + 1}`];
        if (code) return { value: { kind: 'code', formatCode: code } };
        const preset = numberKind(sheet, model.rowId, index);
        if (!preset || isChangeCell(sheet, index, model.rowId)) return;
        return { value: exactNumberFormat(preset) };
      },
      ...(choices
        ? {
            columnType: 'choice',
            dropdown: {
              source: choices.map((value) => ({ value, label: value })),
              config: { popupClassName: 'northstar-expense-dropdown' },
              ...(prop === 'C'
                ? {}
                : {
                    renderOption: expenseChoicePill,
                    renderValue: expenseChoicePill,
                  }),
            },
            validate: (value: unknown, model: { rowId: number; A?: unknown }) =>
              model.rowId === vendorHeaderRow ||
              model.rowId >= vendorSummaryRow - 1 ||
              !model.A ||
              choices.includes(String(value)),
            validationTooltip: () => 'Select one of the available values.',
          }
        : {
            validate: (value: unknown, { rowId }: { rowId: number }) => {
              const kind = numberKind(sheet, rowId, index);
              if (!kind) return true;
              const parsed = financialInput(value, kind);
              if (expenseValues && typeof parsed === 'number' && parsed < 0)
                return false;
              return isFinancialValue(parsed, kind);
            },
            validationTooltip: () =>
              expenseValues
                ? 'Enter a non-negative monthly cost or a formula.'
                : 'Enter a number or a formula.',
          }),
    };
  });
}

const basePlugins = [
  ColumnStretchPlugin,
  EventManagerPlugin,
  HistoryPlugin,
  FormulaBarPlugin,
  FormulaDependencyHighlightPlugin,
  FormulaPlugin,
  CellReferencePlugin,
  AutoFillPlugin,
  CellValidatePlugin,
  DataGridFormattingPlugin,
  GridFindPlugin,
  GridNotesPlugin,
  DataGridContextMenuPlugin,
];
const KeepExpenseLabels = definePlugin(
  ({ addEventListener }) => {
    const isLabelRow = (rowId: number) =>
      rowId === vendorHeaderRow || rowId === vendorSummaryRow;
    addEventListener(BEFORE_FILTER_OPTION_SOURCE_ROW_EVENT, (event) => {
      if (isLabelRow(event.detail.row.rowId)) event.preventDefault();
    });
    addEventListener('beforefiltertrimmed', ({ detail }) => {
      for (const [index, row] of detail.source.entries()) {
        if (isLabelRow(row.rowId)) {
          delete detail.itemsToFilter[index];
        }
      }
    });
  },
  { name: 'keep-expense-labels' },
);

const expensePlugins = [...basePlugins, AdvanceFilterPlugin, KeepExpenseLabels];

const author = { id: 'planner', name: 'Northstar planner' };
const noteDate = '2026-12-10T09:00:00Z';
const northstarNotes: GridNote[] = [
  {
    id: 'spring-launch',
    target: { kind: 'cell', rowKey: 'Budget:17', colProp: 'D' },
    body: 'Spring launch push. We can go to €12,000 if Q1 revenue holds.',
    author: { id: 'daniel', name: 'Daniel K.' },
  },
  {
    id: 'june-renewal',
    target: { kind: 'cell', rowKey: 'Expenses:5', colProp: 'G' },
    body: 'Renewal is in June. Compare two alternatives before we commit.',
    author: { id: 'ana', name: 'Ana F.' },
  },
  {
    id: 'forecast-assumption',
    target: { kind: 'cell', rowKey: 'Forecast:2', colProp: 'B' },
    body: '18% assumes both enterprise deals close in Q1.',
    author: { id: 'ines', name: 'Inês M.' },
  },
].map(({ id, target, body, author }) => ({
  id,
  target: { ...target, kind: 'cell' },
  body,
  excerpt: body,
  author,
  createdAt: noteDate,
  updatedAt: noteDate,
  severity: 'warning',
  version: 1,
  versionCount: 1,
  mentions: [],
}));

export function createWorkspace() {
  let sheets = createNorthstarWorkbook();
  let active = sheets[0];
  const noteAdapters = new Map(
    sheets.map(({ id }) => [
      id,
      new InMemoryGridNoteAdapter(
        northstarNotes.filter(({ target }) =>
          target.rowKey.startsWith(`${id}:`),
        ),
      ),
    ]),
  );
  const formats = new Map<string, DataGridFormattingRuntimeState>();
  const exportedFormats = new Map<string, Record<string, string>>();
  const historyStates = new Map<string, HistoryStorageState>();
  const removedIds = new Set<string>();
  let expenseView:
    | {
        sorting: HTMLRevoGridElement['sorting'];
        filterAst: ReturnType<AdvanceFilterPlugin['getFilterAst']>;
      }
    | undefined;

  function notesFor(sheet: Sheet) {
    let adapter = noteAdapters.get(sheet.id);
    if (!adapter) {
      adapter = new InMemoryGridNoteAdapter();
      noteAdapters.set(sheet.id, adapter);
    }
    return adapter;
  }

  async function capture(grid: HTMLRevoGridElement) {
    // Source order is authoritative for A1, even after sorting or filtering.
    const [rows, formatting] = await Promise.all([
      grid.getSource(),
      grid.getPlugin(DataGridFormattingPlugin),
    ]);
    active.rows = rows.map((row) => ({ ...row }));
    if (active.northstar && active.id === 'Expenses') {
      const [visibleRows, sorting, filter] = await Promise.all([
        grid.getVisibleSource(),
        grid.getPlugin(SortingPlugin),
        grid.getPlugin(AdvanceFilterPlugin),
      ]);
      expenseView = {
        sorting: {
          columns: Object.entries(sorting?.sorting ?? {}).map(
            ([prop, order]) => ({ prop, order, cellCompare: compareExpenses }),
          ),
        },
        filterAst: filter?.getFilterAst(),
      };
      // Persisted history stores visual indexes. A projected sheet can only
      // retain history while its live grid can remap those indexes to row identity.
      if (
        visibleRows.length !== rows.length ||
        visibleRows.some(({ rowId }, index) => rowId !== rows[index].rowId)
      )
        historyStates.delete(active.id);
    }
    if (formatting) {
      const state = formatting.getState();
      formats.set(active.id, state);
      // Persist current numeric formatting alongside the values for XLSX export.
      if (!state.revision) {
        // Undo can return to the workbook's original number formats.
        exportedFormats.delete(active.id);
        return;
      }
      const codes: Record<string, string> = {};
      for (const { rowId } of active.rows) {
        for (let column = 0; column < active.width; column++) {
          const format = formatting.getFormat({ row: rowId, column })?.value;
          codes[`${columnLetter(column)}${rowId + 1}`] =
            (format && createDataGridExcelNumberFormat(format)) || 'General';
        }
      }
      exportedFormats.set(active.id, codes);
    }
  }

  function rewriteFormulas(rewriteReference: (value: string) => string) {
    const rewrite = (value: unknown) =>
      isFormula(value) ? rewriteReference(value) : value;
    for (const entry of sheets) {
      entry.rows = entry.rows.map((row) => {
        for (const prop in row) {
          const value = rewrite(row[prop]);
          if (value !== row[prop]) row = { ...row, [prop]: value };
        }
        return row;
      });
      for (const definition of entry.formulaNames ?? []) {
        if (definition.kind === 'formula') {
          definition.value = rewrite(definition.value);
        }
      }
    }
    for (const history of historyStates.values()) {
      for (const edit of [
        ...(history.undoStack ?? []),
        ...(history.redoStack ?? []),
      ]) {
        for (const rows of [edit.data, edit.previousData]) {
          for (const row of Object.values(rows ?? {})) {
            for (const prop in row) row[prop] = rewrite(row[prop]);
          }
        }
      }
    }
  }

  function copyName(name: string) {
    const used = new Set(
      sheets.flatMap(({ id, name }) => [id.toLowerCase(), name.toLowerCase()]),
    );
    for (let index = 1; ; index++) {
      const suffix = index === 1 ? ' copy' : ` copy ${index}`;
      // Excel caps names at 31 UTF-16 code units. Drop a partial surrogate pair.
      const base = name
        .slice(0, 31 - suffix.length)
        .replace(/[\uD800-\uDBFF]$/u, '');
      const candidate = base + suffix;
      const key = candidate.toLowerCase();
      if (!used.has(key) && !removedIds.has(key)) return candidate;
    }
  }

  return {
    get sheets() {
      return sheets.filter((sheet) => !sheet.hidden);
    },
    get hiddenSheets() {
      return sheets.filter((sheet) => sheet.hidden && !sheet.veryHidden);
    },
    reorderSheet(id: string, targetId: string, placement: 'before' | 'after') {
      const visible = sheets.filter((sheet) => !sheet.hidden);
      const source = visible.find((sheet) => sheet.id === id);
      const target = visible.find((sheet) => sheet.id === targetId);
      if (!source || !target || source === target) return;
      const ordered = visible.filter((sheet) => sheet !== source);
      ordered.splice(
        ordered.indexOf(target) + Number(placement === 'after'),
        0,
        source,
      );
      let index = 0;
      sheets = sheets.map((sheet) => (sheet.hidden ? sheet : ordered[index++]));
    },
    async noteCounts() {
      const counts = new Map<string, number>();
      for (const [id, adapter] of noteAdapters) {
        let count = 0;
        let cursor: string | undefined;
        do {
          const page = await adapter.listNotes({ cursor, limit: 500 });
          count += page.items.length;
          cursor = page.nextCursor;
        } while (cursor);
        if (count && noteAdapters.get(id) === adapter) {
          counts.set(id, count);
        }
      }
      return counts;
    },
    get active() {
      return active;
    },
    async select(id: string, grid: HTMLRevoGridElement, signal?: AbortSignal) {
      const next = sheets.find((sheet) => !sheet.hidden && sheet.id === id);
      if (next && next !== active) {
        await capture(grid);
        signal?.throwIfAborted();
        active = next;
      }
    },
    async addSheet(grid: HTMLRevoGridElement, signal: AbortSignal) {
      await capture(grid);
      signal.throwIfAborted();
      const names = new Set(
        sheets.flatMap(({ id, name }) => [
          id.toLowerCase(),
          name.toLowerCase(),
        ]),
      );
      let number = 1;
      while (names.has(`sheet${number}`) || removedIds.has(`sheet${number}`))
        number++;
      const rows = Array.from({ length: 50 }, () => Array<null>(26).fill(null));
      active = makeSheet(`Sheet${number}`, rows);
      sheets.push(active);
    },
    async duplicateSheet(
      id: string,
      grid: HTMLRevoGridElement,
      signal: AbortSignal,
    ) {
      const source = sheets.find((sheet) => !sheet.hidden && sheet.id === id);
      if (!source) return;
      await capture(grid);
      signal.throwIfAborted();
      const name = copyName(source.name);
      const numberFormats = {
        ...source.numberFormats,
        ...exportedFormats.get(id),
      };
      for (const { rowId } of source.rows) {
        for (let column = 0; column < source.width; column++) {
          const address = `${columnLetter(column)}${rowId + 1}`;
          const kind = numberKind(source, rowId, column);
          if (kind && !isChangeCell(source, column, rowId)) {
            numberFormats[address] ??= numberFormatCode(kind);
          }
        }
      }
      active = {
        id: name,
        name,
        rows: structuredClone(source.rows),
        kinds: source.kinds,
        width: source.width,
        northstar: false,
        financialTemplate: financialTemplateFor(source),
        numberFormats,
        tabColor: worksheetTabColor(source),
      };
      const formatting = formats.get(id);
      if (formatting) formats.set(active.id, structuredClone(formatting));
      sheets.splice(sheets.indexOf(source) + 1, 0, active);
      return active;
    },
    async setSheetHidden(
      id: string,
      hidden: boolean,
      grid: HTMLRevoGridElement,
      signal: AbortSignal,
    ) {
      const sheet = sheets.find((entry) => entry.id === id);
      const visible = sheets.filter((entry) => !entry.hidden);
      if (
        !sheet ||
        sheet.veryHidden ||
        Boolean(sheet.hidden) === hidden ||
        (hidden && visible.length < 2)
      )
        return;
      await capture(grid);
      signal.throwIfAborted();
      sheet.hidden = hidden;
      if (!hidden) active = sheet;
      else if (active === sheet) {
        const index = visible.indexOf(sheet);
        active = visible[index + 1] ?? visible[index - 1];
      }
      return sheet;
    },
    worksheetNameError(id: string, name: string) {
      if (!name) return 'Enter a worksheet name.';
      if (name.length > 31) return 'Use 31 characters or fewer.';
      if (/[*?:/\\\[\]]|^'|'$/.test(name) || name.toLowerCase() === 'history') {
        return 'Choose a name that Excel accepts.';
      }
      if (
        sheets.some(
          (sheet) =>
            sheet.id !== id && sheet.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        return 'A worksheet already uses that name.';
      }
      return '';
    },
    async renameSheet(
      sheet: Sheet,
      name: string,
      grid: HTMLRevoGridElement,
      signal: AbortSignal,
    ) {
      await capture(grid);
      signal.throwIfAborted();
      const previous = sheet.name.toLowerCase();
      const renamed = new Map([[previous, name]]);
      sheet.name = name;
      rewriteFormulas((value) => updateWorksheetReferences(value, renamed));
      for (const entry of sheets) {
        for (const definition of entry.formulaNames ?? []) {
          if (definition.sheetId?.toLowerCase() === previous) {
            definition.sheetId = name;
          }
          if (definition.ref) {
            definition.ref = updateWorksheetReferences(definition.ref, renamed);
          }
        }
      }
    },
    async deleteSheet(
      id: string,
      grid: HTMLRevoGridElement,
      signal: AbortSignal,
    ) {
      const visible = sheets.filter((sheet) => !sheet.hidden);
      const index = visible.findIndex((sheet) => sheet.id === id);
      if (index < 0 || visible.length < 2) return;
      await capture(grid);
      signal.throwIfAborted();
      const removed = visible[index];
      if (active === removed) {
        active = visible[index + 1] ?? visible[index - 1];
      }
      sheets = sheets.filter((sheet) => sheet !== removed);
      removedIds.add(id.toLowerCase());
      noteAdapters.delete(id);
      formats.delete(id);
      exportedFormats.delete(id);
      historyStates.delete(id);
      rewriteFormulas((value) =>
        removeWorksheetReferences(value, removed.name),
      );
      return removed;
    },
    async snapshot(grid: HTMLRevoGridElement) {
      await capture(grid);
      return sheets.map((sheet) => ({
        ...sheet,
        numberFormats: exportedFormats.get(sheet.id) ?? sheet.numberFormats,
      }));
    },
    gridOptions() {
      const sheet = active;
      const expense = sheet.northstar && sheet.id === 'Expenses';
      // Keep short sheets mounted so vertical scrolling can reuse formatted
      // cells. Bound the total work, including the row header column.
      const rowCount = sheet.rows.length;
      const retainRows = rowCount <= 32 && rowCount * (sheet.width + 1) <= 512;
      const history: HistoryConfig = {
        sourceId: sheet.id,
        storageAdapter: {
          load: () => historyStates.get(sheet.id),
          save: (state) => {
            historyStates.set(sheet.id, state);
          },
          clear: () => {
            historyStates.delete(sheet.id);
          },
        },
      };
      return {
        columns: sheetColumns(sheet, sheets),
        stretch: sheet.northstar ? ('all' as const) : false,
        colSize: sheet.northstar ? 86 : 134,
        disableVirtualY: retainRows,
        source: sheet.rows,
        plugins: expense ? expensePlugins : basePlugins,
        history,
        sorting: expense ? expenseView?.sorting : undefined,
        filter: expense
          ? {
              ...filterConfig,
              filterAst: expenseView?.filterAst,
              localization: {
                filterNames,
                captions: {
                  popupHeaderColumnName: ({
                    prop,
                  }: {
                    prop?: ColumnRegular['prop'];
                  }) => String(sheet.rows[0]?.[String(prop ?? '')] ?? ''),
                },
              },
            }
          : (false as const),
        formulaWorkbook: {
          sheetId: sheet.name,
          rowIdProp: 'rowId',
          externalSheets: formulaSheets(
            sheets.filter((other) => other !== sheet),
          ),
        },
        formulaNames: {
          activeSheetId: sheet.name,
          rowIdProp: 'rowId',
          autoUpdateRefs: false,
          names: getWorkbookFormulaNames(sheets),
        },
        dataGridFormatting: { state: formats.get(sheet.id) },
        gridNotes: {
          adapter: notesFor(sheet),
          getRowId: ({ rowId }: { rowId: number }) => `${sheet.id}:${rowId}`,
          getRowLabel: ({ rowId }: { rowId: number }) => `Row ${rowId + 1}`,
          getCurrentUser: () => author,
        },
        dataGridContextMenu: contextMenu,
        gridFind: { labels: { find: 'Find in this sheet' } },
      };
    },
  };
}

export function connectControls(
  grid: HTMLRevoGridElement,
  formula: HTMLElement,
  history: HTMLElement,
  sheet: Sheet,
) {
  grid.formulaBar = {
    host: formula,
    showCellBadge: false,
    adapters: [makeFinancialFormulaBar(sheet, grid)],
  };
  const disposeHistory = defineHistoryControls(history, grid);
  const address =
    formula.parentElement?.querySelector<HTMLInputElement>('[name="address"]');
  const addressHasFocus = () => grid.ownerDocument.activeElement === address;
  // A queued grid focus update after editing must not interrupt typing an address.
  const keepAddressFocus = (event: Event) => {
    if (addressHasFocus()) event.preventDefault();
  };
  const leaveAddress = (event: PointerEvent) => {
    if (event.button === 0 && addressHasFocus()) address?.blur();
  };
  // Let the active formula control cancel first, then return to the cell.
  const leaveFormulaOnEscape = (event: KeyboardEvent) => {
    if (
      event.key !== 'Escape' ||
      event.isComposing ||
      !(event.target instanceof HTMLInputElement)
    )
      return;
    const input = event.target;
    queueMicrotask(() => {
      if (!grid.isConnected || grid.ownerDocument.activeElement !== input)
        return;
      void grid.getFocused().then((focused) => {
        if (focused?.cell) {
          void focusRenderedCell(grid, input, focused.cell.x, focused.cell.y);
        } else if (grid.ownerDocument.activeElement === input) {
          input.blur();
        }
      });
    });
  };
  formula.addEventListener('keydown', leaveFormulaOnEscape, true);
  grid.addEventListener('afterfocus', keepAddressFocus, true);
  grid.addEventListener('pointerdown', leaveAddress, true);

  // Controls mounted alongside the grid should keep its selected range.
  const toolbar = history.parentElement;
  const preserveSelection = (event: Event) => {
    if (event.type === 'touchend') event.stopPropagation();
    else event.preventDefault();
  };
  let formatting: DataGridFormattingPlugin | undefined;
  void grid.getPlugin(DataGridFormattingPlugin).then((plugin) => {
    formatting = plugin;
  });
  const panelHost = toolbar?.querySelector<HTMLElement>(
    '.northstar-formatting',
  );
  let disposed = false;
  let unmountPanel: (() => void) | undefined;
  if (panelHost) {
    grid.dataGridFormattingPanel = {
      localeText: {
        decreaseDecimals: 'Fewer decimals',
        increaseDecimals: 'More decimals',
      },
    };
    void grid.getPlugin(DataGridFormattingPanelPlugin).then((panel) => {
      if (!disposed && panel && grid.isConnected) {
        const lease = panel.mount(panelHost);
        unmountPanel = () => lease.destroy();
      }
    });
  }
  toolbar?.addEventListener('mouseup', preserveSelection);
  toolbar?.addEventListener('touchend', preserveSelection);
  if (grid.sorting?.columns?.length) {
    // Core's sorting watcher handles changes after initialization.
    grid.sorting = { ...grid.sorting };
  }
  const columnIndexes = new Map(
    Array.from({ length: sheet.width }, (_, index) => [
      columnLetter(index),
      index,
    ]),
  );
  const normalizeEdit = ({ detail }: CustomEvent<EventManagerEvent>) => {
    if (
      detail.sourceMutation === 'producer' ||
      detail.eventTypes.includes(BEFORE_HIST_EDIT_EVENT)
    )
      return;

    for (const [row, patch] of Object.entries(detail.data)) {
      const model = detail.models[Number(row)];
      if (!model) continue;
      for (const [prop, value] of Object.entries(patch)) {
        const column = columnIndexes.get(prop);
        if (column === undefined) continue;
        const format = formatting?.getFormat({
          row: model.rowId,
          column,
        })?.value;
        const kind =
          format?.kind === 'preset' && format.preset === 'percent'
            ? 'percent'
            : numberKind(sheet, model.rowId, column);
        if (kind) patch[prop] = financialInput(value, kind);
      }
    }
  };
  grid.addEventListener(BEFORE_GRID_EDIT_RESOLVE_EVENT, normalizeEdit, true);
  return () => {
    disposed = true;
    formula.removeEventListener('keydown', leaveFormulaOnEscape, true);
    unmountPanel?.();
    grid.removeEventListener('afterfocus', keepAddressFocus, true);
    grid.removeEventListener('pointerdown', leaveAddress, true);
    grid.removeEventListener(
      BEFORE_GRID_EDIT_RESOLVE_EVENT,
      normalizeEdit,
      true,
    );
    toolbar?.removeEventListener('mouseup', preserveSelection);
    toolbar?.removeEventListener('touchend', preserveSelection);
    disposeHistory();
  };
}

function parseAddress(address: string) {
  const match = /^([A-Z]+)([1-9]\d*)$/i.exec(address.trim());
  return match && { prop: match[1].toUpperCase(), rowId: Number(match[2]) - 1 };
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

async function focusRenderedCell(
  grid: HTMLRevoGridElement,
  previousFocus: Element,
  x: number,
  y: number,
) {
  const selector = `revogr-data[type="rgRow"][col-type="rgCol"] [data-rgrow="${y}"][data-rgcol="${x}"]`;
  for (let frame = 0; frame < 4; frame++) {
    if (!grid.isConnected || grid.ownerDocument.activeElement !== previousFocus)
      return;
    const target = grid.querySelector<HTMLElement>(selector);
    if (target) {
      target.focus({ preventScroll: true });
      return;
    }
    await nextFrame();
  }
}

function isInViewport(
  { store, lastCoordinate }: PluginProviders['viewport']['stores']['rgRow'],
  index: number,
) {
  const item = store.get('items').find(({ itemIndex }) => itemIndex === index);
  return Boolean(
    item &&
    item.start >= lastCoordinate &&
    item.end <= lastCoordinate + store.get('clientSize'),
  );
}

export async function goToCell(
  grid: HTMLRevoGridElement,
  address: string,
  scroll = true,
) {
  const location = parseAddress(address);
  if (!location) return false;
  const column = grid.columns.findIndex(
    (entry) => 'prop' in entry && entry.prop === location.prop,
  );
  const visibleRows = await grid.getVisibleSource();
  const row = visibleRows.findIndex(({ rowId }) => rowId === location.rowId);
  if (row < 0 || column < 0) return false;
  const previousFocus = grid.ownerDocument.activeElement;
  if (scroll) {
    const providers = await grid.getProviders();
    if (!providers || !grid.isConnected) return false;
    const { rgRow, rgCol } = providers.viewport.stores;
    if (!isInViewport(rgRow, row)) {
      await grid.scrollToRow(row);
      await nextFrame();
    }
    if (!grid.isConnected) return false;
    if (!isInViewport(rgCol, column)) {
      await grid.scrollToColumnIndex(column);
      await nextFrame();
    }
  }
  if (!grid.isConnected) return false;
  const cell = { x: column, y: row };
  await grid.setCellsFocus(cell, cell);
  // Programmatic focus changes the grid selection without emitting the pointer
  // focus event consumed by the formula bar and dependency highlights.
  grid.dispatchEvent(
    new CustomEvent('focuscell', {
      detail: { focus: cell, end: cell, rowType: 'rgRow', colType: 'rgCol' },
    }),
  );
  // A virtual cell can mount after Core's afterfocus handler looks for it.
  if (scroll && previousFocus && !grid.contains(previousFocus)) {
    await focusRenderedCell(grid, previousFocus, column, row);
  }
  return true;
}

export function selectionKind(value: unknown, dropdown = false) {
  if (isFormula(value))
    return hasWorksheetReference(value) ? 'Linked formula' : 'Formula';
  if (dropdown) return 'Dropdown list';
  if (value == null || value === '') return 'Empty cell';
  return typeof value === 'number' ? 'Input' : 'Text';
}

export async function find(grid: HTMLRevoGridElement, button: HTMLElement) {
  (await grid.getPlugin(GridFindPlugin))?.open(button);
}

export async function note(
  grid: HTMLRevoGridElement,
  sheet: Sheet,
  address: string,
  button: HTMLElement,
) {
  const location = parseAddress(address);
  if (!location) return;
  await (
    await grid.getPlugin(GridNotesPlugin)
  )?.openNote(
    {
      kind: 'cell',
      rowKey: `${sheet.id}:${location.rowId}`,
      colProp: location.prop,
    },
    { anchor: button, mode: 'read' },
  );
}
