import { createControl, renderControl } from '@revolist/ui/control-presentation';
import {
  defaultCellCompare,
  definePlugin,
  dispatchByEvent,
  filterNames,
  getVisibleSourceItem,
  SortingPlugin,
  TextEditor,
  type ColumnDataSchemaModel,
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
  EVENT_ROW_FOCUS,
  CellReferencePlugin,
  CellValidatePlugin,
  ColumnDropdown,
  ColumnSelectionPlugin,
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
  MultiRangeSelectionPlugin,
  compileDataGridFormatCode,
  defineHistoryControls,
  DataGridFormattingPanelPlugin,
  createDataGridExcelNumberFormat,
  inferDataGridFormattingKind,
  type DataGridFormattingRuntimeState,
  type DataGridValueFormat,
  type EventManagerEvent,
  type FormulaBarControlAdapter,
  type FormulaBarControlContext,
  type HistoryConfig,
  type HistoryStorageState,
  type DataGridContextMenuConfig,
  type GridNote,
  type RowHeaderFocusEvent,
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
  cellTemplate: (h, cell) => {
    const selectRow = (event: MouseEvent | KeyboardEvent) => {
      dispatchByEvent(event, EVENT_ROW_FOCUS, {
        ...cell,
        originalEvent: event,
      });
    };
    return renderControl(
      h, 'button',
      {
        unstyled: true,
        class: 'row-menu northstar-row-number',
        type: 'button',
        onMouseDown: (event: MouseEvent) => event.stopPropagation(),
        onClick: selectRow,
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.stopPropagation();
            selectRow(event);
          }
        },
      },
      String(cell.model.rowId + 1),
    );
  },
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
    advancedFormats: {
      presetEditors: {
        currency: false,
        percent: financialCellEditor(() => 'percent'),
      },
    },
  },
};

const editors = { B: categories, C: billing, G: statuses };
const vendorHeaderRow = 0;
const vendorSummaryRow = 14;
type FinancialKind = 'currency' | 'percent';
const financialFormatting = new WeakMap<Sheet, DataGridFormattingPlugin>();

function financialOptions(kind: FinancialKind) {
  return {
    kind,
    currency: 'EUR',
    locale: 'en-GB',
    precision: 20,
    useGrouping: false,
  };
}

function financialInput(value: unknown, kind: FinancialKind) {
  if (typeof value !== 'string' || isFormula(value)) return value;
  const scientific = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))e([+-]?\d+)\s*(%)?$/i.exec(
    value.trim(),
  );
  if (scientific) {
    const [, digits, exponent, percent] = scientific;
    const scale = percent || kind === 'percent' ? 2 : 0;
    const number = Number(`${digits}e${Number(exponent) - scale}`);
    return Number.isFinite(number) && (number !== 0 || !/[1-9]/.test(digits))
      ? number
      : value;
  }
  const parsed = parseNumberInput(
    value,
    financialOptions(value.trimEnd().endsWith('%') ? 'percent' : kind),
  );
  return parsed.error ? value : parsed.value;
}

function isFinancialValue(value: unknown) {
  return (
    value == null ||
    isFormula(value) ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function financialDraft(value: unknown, kind: FinancialKind | undefined) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    kind !== 'percent'
  )
    return String(value ?? '');
  const draft = formatNumberDraft(value, financialOptions(kind));
  if (draft.endsWith('%')) return draft;
  // The precision fallback from the shared control is in source units.
  const [digits, exponent] = draft.split('e');
  return `${digits}e${Number(exponent) + 2}%`;
}

function resolveFinancialKind(
  sheet: Sheet,
  rowId: number,
  column: number,
  format: DataGridValueFormat | undefined,
) {
  const kind = numberKind(sheet, rowId, column);
  if (format?.kind === 'preset') {
    if (format.preset === 'currency' || format.preset === 'percent')
      return format.preset;
    if (kind && ['number', 'accounting', 'scientific'].includes(format.preset))
      return 'currency';
  }
  const code =
    format?.kind === 'code'
      ? format.formatCode
      : sheet.numberFormats?.[`${columnLetter(column)}${rowId + 1}`];
  if (
    code &&
    compileDataGridFormatCode(code).sections.some(({ tokens }) =>
      tokens.some((token) => token.kind === 'percent'),
    )
  )
    return 'percent';
  return kind || undefined;
}

function makeFinancialFormulaBar(
  sheet: Sheet,
  grid: HTMLRevoGridElement,
  columnIndexes: ReadonlyMap<string, number>,
): FormulaBarControlAdapter {
  const isSameCell = (
    first: FormulaBarControlContext,
    second: FormulaBarControlContext,
  ) =>
    first.model.rowId === second.model.rowId &&
    first.column.prop === second.column.prop;
  const getKind = ({ model, column, format }: Pick<
    FormulaBarControlContext,
    'model' | 'column' | 'format'
  >) => {
    const index = columnIndexes.get(String(column.prop));
    if (index !== undefined)
      return resolveFinancialKind(sheet, model.rowId, index, format?.value);
  };

  return {
    id: 'northstar-financial',
    matches: (context) => Boolean(getKind(context)),
    mount(host, first) {
      let context = first;
      const input = createControl(host.ownerDocument, 'input');
      input.className = 'rv-control rv-formula-bar-input';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', `Edit ${String(context.column.prop)}`);
      host.append(input);

      let disposed = false;
      let detachReferences: (() => void) | undefined;
      const reset = () => {
        input.value = financialDraft(context.rawValue, getKind(context));
        input.setCustomValidity('');
        input.removeAttribute('aria-invalid');
      };
      const invalidate = (message: string) => {
        input.setAttribute('aria-invalid', 'true');
        input.setCustomValidity(message);
        input.reportValidity();
      };
      const commit = async (value: unknown) => {
        const editing = context;
        const text = input.value;
        const bar = await grid.getPlugin(FormulaBarPlugin);
        if (disposed || context !== editing) return false;
        const current = bar?.getFormulaBarControlContext(editing.state);
        if (!current || current.state.disabled) return false;
        // A projection can replace the selected cell with one whose value is identical.
        if (!isSameCell(current, editing)) {
          context = current;
          reset();
          return false;
        }
        // The native input owns this draft and its validation until it is committed.
        const next = await current.commit(value);
        if (!disposed && isSameCell(context, editing) && input.value === text) {
          if (next.invalid)
            invalidate(next.validationMessage ?? 'Invalid value.');
          else reset();
        }
        return !next.invalid;
      };
      input.addEventListener('input', () => {
        input.setCustomValidity('');
        input.removeAttribute('aria-invalid');
      });
      input.addEventListener('keydown', (event) => {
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
        if (!isFinancialValue(value)) {
          invalidate('Enter a number or a formula.');
          return;
        }
        void commit(value);
      });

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
          commit,
          cancel: reset,
        });
      });

      reset();
      input.disabled = first.state.disabled;
      return {
        update(next) {
          const moved = !isSameCell(context, next);
          const previousKind = getKind(context);
          context = next;
          input.disabled = next.state.disabled;
          if (
            moved ||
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

function financialCellEditor(
  getKind: (schema: ColumnDataSchemaModel) => FinancialKind | undefined,
) {
  return class extends TextEditor {
    constructor(
      schema: ColumnDataSchemaModel,
      save: ConstructorParameters<typeof TextEditor>[1],
    ) {
      super(schema, (draft, preventFocus) => {
        const kind = getKind(schema);
        save?.(kind ? financialInput(draft, kind) : draft, preventFocus);
      });
    }

    override render(...args: Parameters<TextEditor['render']>) {
      const edit = this.editCell;
      const kind = getKind(this.data);
      if (kind && typeof edit?.val === 'number')
        this.editCell = { ...edit, val: financialDraft(edit.val, kind) };
      return super.render(...args);
    }
  };
}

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
  const financialTemplate = financialTemplateFor(sheet);
  const expenseValues = financialTemplate === 'Expenses';
  return Array.from({ length: sheet.width }, (_, index) => {
    const prop = columnLetter(index);
    const choices = expense ? editors[prop as keyof typeof editors] : undefined;
    const financialColumn = expenseValues
      ? index === 3 || index === 4
      : Boolean(financialTemplate) && index > 0;
    return {
      prop,
      name: prop,
      // These text drafts are parsed in the workbook's financial units.
      ...(financialColumn
        ? {
            editor: financialCellEditor(({ model }) => {
              const format = financialFormatting
                .get(sheet)
                ?.getFormat({ row: model.rowId, column: index });
              return resolveFinancialKind(
                sheet,
                model.rowId,
                index,
                format?.value,
              );
            }),
          }
        : {}),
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
              return isFinancialValue(parsed);
            },
            validationTooltip: () =>
              expenseValues
                ? 'Enter a non-negative monthly cost or a formula.'
                : 'Enter a number or a formula.',
          }),
    };
  });
}

const WorkbookRowSelection = definePlugin(
  ({ addEventListener, providers }) => {
    let anchorRowId: number | undefined;
    addEventListener(
      EVENT_ROW_FOCUS,
      ({ detail }: CustomEvent<RowHeaderFocusEvent>) => {
        const { model, rowIndex, providers: cell, originalEvent } = detail;
        const selection = providers.plugins.getByClass(
          MultiRangeSelectionPlugin,
        );
        const columns = getVisibleSourceItem(
          providers.column.dataSources.rgCol.store,
        );
        if (!selection || !columns.length || cell.colType !== 'rowHeaders')
          return;

        const lastColumn = columns.length - 1;
        const extendsRowSelection =
          originalEvent?.shiftKey &&
          selection
            .getSelectedRanges()
            .some(({ range }) => range.x === 0 && range.x1 === lastColumn);
        const anchor = extendsRowSelection
          ? getVisibleSourceItem(
              providers.data.stores[cell.type].store,
            ).findIndex((row) => row.rowId === anchorRowId)
          : -1;
        const start = anchor < 0 ? rowIndex : anchor;
        if (anchor < 0) anchorRowId = model.rowId;

        providers.plugins
          .getByClass(ColumnSelectionPlugin)
          ?.clearFromRowHeader();
        selection.setSelectedRanges(
          [
            {
              rowType: cell.type,
              colType: 'rgCol',
              range: {
                x: 0,
                x1: lastColumn,
                y: Math.min(start, rowIndex),
                y1: Math.max(start, rowIndex),
              },
            },
          ],
          0,
          'row-header',
        );
      },
    );
  },
  { name: 'workbook-row-selection' },
);

const basePlugins = [
  ColumnStretchPlugin,
  ColumnSelectionPlugin,
  WorkbookRowSelection,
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

  async function capture(grid: HTMLRevoGridElement, captureProjection = true) {
    // Source order is authoritative for A1, even after sorting or filtering.
    const [rows, formatting] = await Promise.all([
      grid.getSource(),
      grid.getPlugin(DataGridFormattingPlugin),
    ]);
    active.rows = rows.map((row) => ({ ...row }));
    if (captureProjection && active.northstar && active.id === 'Expenses') {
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
      await capture(grid, false);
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
          getRowId: ({ rowId }: { rowId?: unknown }) =>
            typeof rowId === 'number' ? `${sheet.id}:${rowId}` : undefined,
          getRowLabel: ({ rowId }: { rowId?: unknown }) =>
            typeof rowId === 'number' ? `Row ${rowId + 1}` : undefined,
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
  const columnIndexes = new Map(
    Array.from({ length: sheet.width }, (_, index) => [
      columnLetter(index),
      index,
    ]),
  );
  grid.formulaBar = {
    host: formula,
    showCellBadge: false,
    adapters: [makeFinancialFormulaBar(sheet, grid, columnIndexes)],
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
  let disposed = false;
  let formatting: DataGridFormattingPlugin | undefined;
  void grid.getPlugin(DataGridFormattingPlugin).then((plugin) => {
    if (disposed || !plugin) return;
    formatting = plugin;
    financialFormatting.set(sheet, plugin);
  });
  const panelHost = toolbar?.querySelector<HTMLElement>(
    '.northstar-formatting',
  );
  const preserveFormattingPopupSelection = (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const popup = target.closest('[role="listbox"][id]');
    if (
      popup &&
      panelHost?.querySelector(`[aria-controls="${CSS.escape(popup.id)}"]`)
    ) {
      preserveSelection(event);
    }
  };
  let unmountPanel: (() => void) | undefined;
  if (panelHost) {
    // The formatting selects mount their options outside the toolbar.
    grid.ownerDocument.addEventListener(
      'mouseup',
      preserveFormattingPopupSelection,
      true,
    );
    grid.ownerDocument.addEventListener(
      'touchend',
      preserveFormattingPopupSelection,
      true,
    );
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
        const kind = resolveFinancialKind(sheet, model.rowId, column, format);
        if (kind) patch[prop] = financialInput(value, kind);
      }
    }
  };
  grid.addEventListener(BEFORE_GRID_EDIT_RESOLVE_EVENT, normalizeEdit, true);
  return () => {
    disposed = true;
    if (financialFormatting.get(sheet) === formatting)
      financialFormatting.delete(sheet);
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
    grid.ownerDocument.removeEventListener(
      'mouseup',
      preserveFormattingPopupSelection,
      true,
    );
    grid.ownerDocument.removeEventListener(
      'touchend',
      preserveFormattingPopupSelection,
      true,
    );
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
