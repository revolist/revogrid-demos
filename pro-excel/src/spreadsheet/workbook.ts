/** Workbook and column-schema construction, templates, and formatting. */
import type {
  CellProps,
  CellTemplate,
  CellTemplateProp,
  ColumnData,
  ColumnGrouping,
  ColumnRegular,
  ColumnTemplateProp,
  DataType,
} from '@revolist/revogrid';
import {
  badgeRenderer,
  cellFlashArrowTemplate,
  columnTypeRenderer,
  createFormulaConditionalCellProperties,
  createNamedRangeDropdown,
  editorDropdown,
  markDataGridFormatRenderer,
  progressLineWithValueRenderer,
  sparklineRenderer,
  validationRenderer,
  type ColumnCollapsePlaceholder,
  type DataGridAdvancedFormatDefinition,
} from '@revolist/revogrid-pro';
import {
  appendSpreadsheetCellClass,
  getSpreadsheetLeafColumns,
} from './columns';
import {
  DEPARTMENT_VALUES,
  STATUS_VALUES,
  createEmptySpreadsheetFormulaNames,
  createSpreadsheetFormulaNames,
  createSpreadsheetPinnedBottomSource,
  createSpreadsheetRows,
  getSpreadsheetSheetLabel,
} from './data';
import { mergeDropdownOptions } from './dropdown';
import type {
  SpreadsheetRow,
  SpreadsheetSheetKey,
  SpreadsheetWorkbook,
} from './models';

type SpreadsheetColumnGrouping = ColumnGrouping & {
  columnProperties?: ColumnRegular['columnProperties'];
  collapsible?: boolean;
  collapsed?: boolean;
  placeholder?: string | ColumnCollapsePlaceholder;
};

type SpreadsheetHeaderIconType = 'string' | 'currency' | 'decimal';

/**
 * Reconciles live grid rows into workbook state and refreshes derived totals.
 * Imported and blank workbooks intentionally remain without pinned summaries.
 */
export function createSpreadsheetWorkbookFromGridSource(
  workbook: SpreadsheetWorkbook,
  rows?: DataType[],
): SpreadsheetWorkbook {
  if (!rows) {
    return workbook;
  }
  return {
    ...workbook,
    rows: [...rows],
    pinnedBottomSource:
      workbook.imported || workbook.sheetKey === 'empty'
        ? []
        : createSpreadsheetPinnedBottomSource(rows),
  };
}

export function createSpreadsheetEditCellKey(
  rowIndex: number,
  prop: string,
  rowType: string = 'rgRow',
): string {
  return `${rowType}:${rowIndex}:${prop}`;
}

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const PERCENT_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 1,
});

const SPREADSHEET_CURRENCY_FORMAT = {
  value: {
    kind: 'preset',
    preset: 'currency',
    locale: 'en-US',
    currency: 'USD',
    decimalPlaces: 0,
    useGrouping: true,
    negativeStyle: 'minus',
  },
} as const;

const SPREADSHEET_SIGNED_CURRENCY_FORMAT = {
  value: {
    ...SPREADSHEET_CURRENCY_FORMAT.value,
    negativeStyle: 'red',
  },
} as const;

const SPREADSHEET_ADVANCED_FORMAT_IDS = {
  range: 'spreadsheet-range',
  trend: 'spreadsheet-trend',
} as const;

const SPREADSHEET_STATUS_BADGE_STYLES = {
  Committed: { backgroundColor: '#eaf6ee', color: '#166534' },
  Forecast: { backgroundColor: '#eef2ff', color: '#4338ca' },
  Watch: { backgroundColor: '#fff7ed', color: '#9a3412' },
  Blocked: { backgroundColor: '#fef2f2', color: '#b91c1c' },
} as const;

const SPREADSHEET_DEPARTMENT_BADGE_STYLES = Object.fromEntries(
  Object.entries({
    Marketing: ['#fbe1ec', '#9b1f55'],
    Sales: ['#ddeafe', '#1e4fa8'],
    Support: ['#ddf1fc', '#075985'],
    Research: ['#eae4fd', '#5b33b6'],
    Operations: ['#ecedf0', '#374151'],
    Finance: ['#dcf3e5', '#11633c'],
    Platform: ['#d6f2ee', '#0f5f57'],
    Services: ['#fcefc9', '#8a5300'],
  }).map(([department, [background, foreground]]) => [
    department,
    {
      backgroundColor: `light-dark(${background}, color-mix(in srgb, ${foreground} 30%, var(--rv-ui-surface)))`,
      color: `light-dark(${foreground}, ${background})`,
    },
  ]),
);

const SPREADSHEET_RANGE_CONTROLS = [
  { type: 'number', key: 'minValue', label: 'Minimum', step: 1 },
  { type: 'number', key: 'maxValue', label: 'Maximum', step: 1 },
] as const;

/** Builds the grouped, formatted, and editable column schema for workbook rows. */
export function createSpreadsheetColumns(
  rows: DataType[],
  formulaNames = createSpreadsheetFormulaNames(rows),
): ColumnData {
  const columns: ColumnRegular[] = [
    {
      name: 'Department',
      prop: 'department',
      size: 120,
      columnType: 'departmentDropdown',
      spreadsheetHeaderIconType: 'string',
      filter: ['selection'],
      flash: true,
      badgeStyles: SPREADSHEET_DEPARTMENT_BADGE_STYLES,
      cellTemplate: departmentTemplate,
      cellProperties: () => ({ class: 'spreadsheet-cell-department' }),
    },
    {
      name: 'Owner',
      prop: 'owner',
      size: 140,
      spreadsheetHeaderIconType: 'string',
      filter: ['selection'],
      flash: true,
    },
    currencyColumn('Jan', 'jan'),
    currencyColumn('Feb', 'feb'),
    currencyColumn('Mar', 'mar'),
    {
      name: 'Q1',
      prop: 'total',
      size: 130,
      sealed: true,
      flash: true,
      spreadsheetHeaderIconType: 'currency',
      dataGridFormat: SPREADSHEET_CURRENCY_FORMAT,
      cellProperties: createSpreadsheetFormulaNumberCellProperties(),
    },
    currencyColumn('Target', 'target', 125),
    {
      name: 'Variance',
      prop: 'variance',
      size: 130,
      flash: true,
      spreadsheetHeaderIconType: 'currency',
      dataGridFormat: SPREADSHEET_SIGNED_CURRENCY_FORMAT,
    },
    {
      name: 'Margin',
      prop: 'margin',
      size: 110,
      flash: true,
      spreadsheetHeaderIconType: 'decimal',
      minValue: 90,
      maxValue: 110,
      filter: ['slider'],
      filterPlaceholder: 'Range',
      thresholds: [
        { value: 102, className: 'high' },
        { value: 98, className: 'medium' },
        { value: 0, className: 'low' },
      ],
      cellTemplate: marginTemplate,
      cellProperties: createSpreadsheetFormulaNumberCellProperties(),
    },
    {
      name: 'Q1',
      prop: 'trend',
      size: 118,
      readonly: true,
      flash: true,
      spreadsheetHeaderIconType: 'decimal',
      minValue: 0,
      maxValue: 650000,
      filter: ['slider'],
      filterPlaceholder: 'Range',
      thresholds: [
        { value: 420000, className: 'high' },
        { value: 240000, className: 'medium' },
        { value: 0, className: 'low' },
      ],
      cellTemplate: trendTemplate,
      cellProperties: createReadonlySpreadsheetNumberCellProperties(),
    },
    {
      name: 'Status',
      prop: 'status',
      size: 135,
      columnType: 'statusDropdown',
      spreadsheetHeaderIconType: 'string',
      filter: ['selection'],
      flash: true,
      badgeStyles: SPREADSHEET_STATUS_BADGE_STYLES,
      cellTemplate: spreadsheetStatusTemplate,
    },
  ];

  [columns[2], columns[3], columns[4]].forEach((column) => {
    column.columnProperties = createSpreadsheetHeaderProperties(
      'spreadsheet-header-leaf-actual',
      column.columnProperties,
    );
  });
  [columns[5], columns[9]].forEach((column) => {
    column.columnProperties = createSpreadsheetHeaderProperties(
      'spreadsheet-header-leaf-q1',
      column.columnProperties,
    );
  });

  columns[7].cellProperties = createSpreadsheetFormulaNumberCellProperties(
    createFormulaConditionalCellProperties(
      '=cellvalue<0',
      { class: 'spreadsheet-cell-negative' },
      { allSources: rows, columns, names: formulaNames.names },
    ),
  );

  const departmentDropdown = createNamedRangeDropdown(
    'DepartmentList',
    {
      allSources: rows,
      columns,
      names: formulaNames.names,
      label: (value) => String(value),
    },
    {
      syncCellTemplate: true,
      cellTemplate: badgeRenderer,
    },
  );
  const statusDropdown = createNamedRangeDropdown('StatusList', {
    allSources: rows,
    columns,
    names: formulaNames.names,
    label: (value) => String(value),
  });
  const statusBadgeDropdown = {
    ...statusDropdown,
    syncCellTemplate: true,
    cellTemplate: badgeRenderer,
  };

  (columns[0] as ColumnRegular & { dropdown?: unknown }).dropdown =
    mergeDropdownOptions(departmentDropdown, DEPARTMENT_VALUES);
  (columns[10] as ColumnRegular & { dropdown?: unknown }).dropdown =
    mergeDropdownOptions(statusBadgeDropdown, STATUS_VALUES);
  return createSpreadsheetColumnGroups(
    columns.map((column) => ({
      ...column,
      readonly: createSpreadsheetPinnedSummaryReadonly(column.readonly),
      sortable: true,
      columnTemplate: createSpreadsheetHeaderTypeTemplate(
        column.spreadsheetHeaderIconType ?? 'string',
      ),
      columnProperties: createSpreadsheetHeaderProperties(
        'spreadsheet-header-leaf',
        column.columnProperties,
      ),
    })),
  );
}

function createSpreadsheetPinnedSummaryReadonly(
  readonly: ColumnRegular['readonly'],
): NonNullable<ColumnRegular['readonly']> {
  if (readonly === true) {
    return true;
  }

  return (model) =>
    model.type === 'rowPinEnd' ||
    (typeof readonly === 'function' && readonly(model));
}

function createEmptySpreadsheetColumns(columnCount: number): ColumnData {
  return Array.from(
    { length: columnCount },
    (_, index): ColumnRegular => ({
      name: formatSpreadsheetColumnName(index),
      prop: `col${index + 1}`,
      size: index < 2 ? 140 : 118,
      filter: 'input',
      flash: true,
      sortable: true,
      columnTemplate: createSpreadsheetHeaderTypeTemplate('string'),
      columnProperties: createSpreadsheetHeaderProperties(
        'spreadsheet-header-leaf',
      ),
    }),
  );
}

function createEmptySpreadsheetRows(
  rowCount: number,
  columns: ColumnData,
): DataType[] {
  const leafColumns = getSpreadsheetLeafColumns(columns);
  return Array.from({ length: rowCount }, (_, rowIndex) => {
    const row: DataType = { id: rowIndex + 1 };
    leafColumns.forEach((column) => {
      row[column.prop] = '';
    });
    return row;
  });
}

function formatSpreadsheetColumnName(index: number) {
  let remaining = index + 1;
  let label = '';
  while (remaining > 0) {
    const offset = (remaining - 1) % 26;
    label = String.fromCharCode(65 + offset) + label;
    remaining = Math.floor((remaining - offset - 1) / 26);
  }
  return label;
}

/** Creates a complete scenario workbook ready to bind to RevoGrid. */
export function createSpreadsheetWorkbook(
  sheetKey: SpreadsheetSheetKey = 'budget',
): SpreadsheetWorkbook {
  const rows = createSpreadsheetRows(sheetKey);
  const formulaNames = createSpreadsheetFormulaNames(rows);
  return {
    rows,
    formulaNames,
    columns: createSpreadsheetColumns(rows, formulaNames),
    pinnedBottomSource: createSpreadsheetPinnedBottomSource(rows),
    imported: false,
    name: getSpreadsheetSheetLabel(sheetKey),
    sheetKey,
  };
}

export function createEmptySpreadsheetWorkbook(
  rowCount = 25,
  columnCount = 8,
): SpreadsheetWorkbook {
  const columns = createEmptySpreadsheetColumns(columnCount);
  const rows = createEmptySpreadsheetRows(rowCount, columns);
  return {
    rows,
    columns,
    pinnedBottomSource: [],
    formulaNames: createEmptySpreadsheetFormulaNames(),
    imported: false,
    name: 'Blank workbook',
    sheetKey: 'empty',
  };
}

function createSpreadsheetHeaderProperties(
  className: string,
  original?: ColumnRegular['columnProperties'],
): ColumnRegular['columnProperties'] {
  return (data) =>
    appendSpreadsheetCellClass(
      (original?.(data) ?? {}) as CellProps,
      className,
    );
}

function createSpreadsheetHeaderTypeTemplate(
  type: SpreadsheetHeaderIconType,
): ColumnRegular['columnTemplate'] {
  return (h, column: ColumnTemplateProp) =>
    columnTypeRenderer?.(h, {
      ...column,
      columnType: type,
    });
}

function createSpreadsheetFormulaCellProperties(
  original?: ColumnRegular['cellProperties'],
): ColumnRegular['cellProperties'] {
  return (model) => {
    const props = appendSpreadsheetCellClass(
      (original?.(model) ?? {}) as CellProps,
      'spreadsheet-formula-cell',
    );
    return model.type === 'rowPinEnd'
      ? appendSpreadsheetCellClass(props, 'spreadsheet-cell-readonly')
      : props;
  };
}

function createSpreadsheetNumberCellProperties(
  original?: ColumnRegular['cellProperties'],
): ColumnRegular['cellProperties'] {
  return (model) =>
    appendSpreadsheetCellClass(
      (original?.(model) ?? {}) as CellProps,
      'spreadsheet-cell-number',
    );
}

function createReadonlySpreadsheetNumberCellProperties(
  original?: ColumnRegular['cellProperties'],
): ColumnRegular['cellProperties'] {
  const numberProperties = createSpreadsheetNumberCellProperties(original);
  return (model) =>
    appendSpreadsheetCellClass(
      (numberProperties?.(model) ?? {}) as CellProps,
      'spreadsheet-cell-readonly',
    );
}

function createSpreadsheetFormulaNumberCellProperties(
  original?: ColumnRegular['cellProperties'],
): ColumnRegular['cellProperties'] {
  return createSpreadsheetFormulaCellProperties(
    createSpreadsheetNumberCellProperties(original),
  );
}

function createSpreadsheetColumnGroups(columns: ColumnRegular[]): ColumnData {
  const [
    departmentColumn,
    ownerColumn,
    janColumn,
    febColumn,
    marColumn,
    totalColumn,
    targetColumn,
    varianceColumn,
    marginColumn,
    trendColumn,
    statusColumn,
  ] = columns;

  const planningGroup: SpreadsheetColumnGrouping = {
    name: 'Planning',
    columnProperties: createSpreadsheetHeaderProperties(
      'spreadsheet-header-group spreadsheet-header-group-root',
    ),
    children: [departmentColumn, ownerColumn],
  };
  const actualsGroup: SpreadsheetColumnGrouping = {
    name: 'Actuals',
    collapsible: true,
    collapsed: false,
    placeholder: {
      value: spreadsheetActualsCollapsedValue,
      cellTemplate: spreadsheetActualsCollapsedCellTemplate,
      cellProperties: createSpreadsheetNumberCellProperties(),
    },
    columnProperties: createSpreadsheetHeaderProperties(
      'spreadsheet-header-group spreadsheet-header-group-root spreadsheet-header-group-actuals',
    ),
    children: [janColumn, febColumn, marColumn],
  };
  const formulaGroup: SpreadsheetColumnGrouping = {
    name: 'Formula outputs',
    collapsible: true,
    collapsed: false,
    placeholder: 'Formula columns hidden',
    columnProperties: createSpreadsheetHeaderProperties(
      'spreadsheet-header-group spreadsheet-header-group-root spreadsheet-header-group-formulas',
    ),
    children: [totalColumn, targetColumn],
  };
  const metricsGroup: SpreadsheetColumnGrouping = {
    name: 'Metrics',
    columnProperties: createSpreadsheetHeaderProperties(
      'spreadsheet-header-group spreadsheet-header-group-root spreadsheet-header-group-metrics',
    ),
    children: [varianceColumn, marginColumn],
  };
  const trendGroup: SpreadsheetColumnGrouping = {
    name: 'Trend',
    columnProperties: createSpreadsheetHeaderProperties(
      'spreadsheet-header-group spreadsheet-header-group-root spreadsheet-header-group-trend',
    ),
    children: [trendColumn],
  };
  const governanceGroup: SpreadsheetColumnGrouping = {
    name: 'Governance',
    columnProperties: createSpreadsheetHeaderProperties(
      'spreadsheet-header-group spreadsheet-header-group-root spreadsheet-header-group-governance',
    ),
    children: [statusColumn],
  };

  return [
    planningGroup,
    actualsGroup,
    formulaGroup,
    metricsGroup,
    trendGroup,
    governanceGroup,
  ];
}

function currencyColumn(
  name: string,
  prop: keyof SpreadsheetRow,
  size = 118,
): ColumnRegular {
  const cellTemplate = createSpreadsheetFeedFlashTemplate(currencyTemplate);
  const validation = validationRenderer({
    template: cellTemplate,
    severity: 'error',
    indicatorPlacement: 'corner',
    messagePlacement: 'tooltip',
    invalidProperties: () => ({ class: 'spreadsheet-cell-invalid' }),
  });
  return {
    name,
    prop,
    size,
    filter: 'number',
    flash: true,
    spreadsheetHeaderIconType: 'currency',
    dataGridFormat: SPREADSHEET_CURRENCY_FORMAT,
    cellTemplate: validation.cellTemplate,
    cellProperties: createSpreadsheetNumberCellProperties(
      validation.cellProperties,
    ),
    excelExport: {
      cellProperties: ({ value }) => {
        if (typeof value !== 'string' || !value.trim()) return;
        const numeric = Number(value);
        return Number.isFinite(numeric)
          ? { value: numeric, type: Number }
          : undefined;
      },
    },
    validate: isNonNegativeNumber,
    validationTooltip: (value) =>
      isNonNegativeNumber(value) ? undefined : 'Enter a non-negative number.',
  };
}

function createSpreadsheetFeedFlashTemplate(
  template: ColumnRegular['cellTemplate'],
) {
  return cellFlashArrowTemplate(template, {
    className: 'spreadsheet-feed-flash',
    arrowClassName: 'spreadsheet-feed-arrow',
  });
}

function toColumnProp(header: string) {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function isNonNegativeNumber(value: unknown) {
  const numeric = Number(value);
  return value !== '' && Number.isFinite(numeric) && numeric >= 0;
}

function currencyTemplate(h: any, { value }: { value?: unknown }) {
  return h('span', { class: 'spreadsheet-money' }, formatCurrencyValue(value));
}

const departmentTemplate: NonNullable<ColumnRegular['cellTemplate']> = (
  h,
  schema,
  additionalData,
) => {
  const { type, value } = schema;
  if (value === '' || value === null || value === undefined) {
    return '';
  }
  if (type === 'rowPinEnd') {
    return String(value);
  }
  return badgeRenderer?.(h, schema, additionalData);
};

function spreadsheetActualsCollapsedCellTemplate(
  _h: any,
  schema: CellTemplateProp,
) {
  return _h(
    'span',
    { class: 'spreadsheet-money' },
    formatCurrencyValue(schema.value),
  );
}

function spreadsheetActualsCollapsedValue(schema: CellTemplateProp) {
  const row = schema.model as Partial<SpreadsheetRow>;
  return ['jan', 'feb', 'mar'].reduce((total, prop) => {
    const numeric = Number(row?.[prop as keyof SpreadsheetRow]);
    return Number.isFinite(numeric) ? total + numeric : total;
  }, 0);
}

function marginTemplate(
  h: Parameters<CellTemplate>[0],
  schema: CellTemplateProp,
) {
  const value = schema.value;
  if (value === '' || value === null || value === undefined) {
    return h(
      'span',
      { class: 'spreadsheet-margin spreadsheet-margin-empty' },
      '',
    );
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return h(
      'span',
      { class: 'spreadsheet-margin spreadsheet-margin-empty' },
      String(value ?? ''),
    );
  }
  const percentValue = Math.round(numeric * 1000) / 10;
  return progressLineWithValueRenderer(h, {
    ...schema,
    value: percentValue,
  });
}

function trendTemplate(
  h: Parameters<CellTemplate>[0],
  schema: CellTemplateProp,
) {
  const value = schema.value;
  if (value === '' || value === null || value === undefined) {
    return h(
      'span',
      { class: 'spreadsheet-trend spreadsheet-trend-empty' },
      '',
    );
  }
  const numeric = Number(value);
  const label = Number.isFinite(numeric)
    ? PERCENT_FORMATTER.format(numeric)
    : String(value ?? '');
  const tone = numeric < 0 ? 'down' : numeric < 0.08 ? 'flat' : 'up';
  const row = schema.model as Partial<SpreadsheetRow>;
  const sparkline = sparklineRenderer?.(h, {
    ...schema,
    value: createSpreadsheetTrendSeries(row),
  });
  return h('span', { class: `spreadsheet-trend spreadsheet-trend-${tone}` }, [
    h(
      'span',
      { class: 'spreadsheet-trend-sparkline', 'aria-hidden': 'true' },
      sparkline,
    ),
    h('span', { class: 'spreadsheet-trend-value' }, label),
  ]);
}

function createSpreadsheetTrendSeries(row: Partial<SpreadsheetRow>) {
  const actuals = [row.jan, row.feb, row.mar]
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value));
  const target = Number(row.target);
  if (Number.isFinite(target)) {
    actuals.push(target);
  }
  return actuals;
}

const spreadsheetStatusTemplate: ColumnRegular['cellTemplate'] = (
  h,
  schema,
  additionalData,
) =>
  schema.type === 'rowPinEnd'
    ? h(
        'span',
        {
          class: 'spreadsheet-summary-status',
          'aria-label': `Governance summary: ${String(schema.value ?? '')} at risk`,
        },
        `${String(schema.value ?? '')} at risk`,
      )
    : editorDropdown?.(h, schema, additionalData);

markDataGridFormatRenderer(
  marginTemplate,
  SPREADSHEET_ADVANCED_FORMAT_IDS.range,
);
markDataGridFormatRenderer(
  trendTemplate,
  SPREADSHEET_ADVANCED_FORMAT_IDS.trend,
);
markDataGridFormatRenderer(spreadsheetStatusTemplate, 'badge');

/** Workbook-specific composite renderers exposed to Format Cells by stable id. */
export const SPREADSHEET_ADVANCED_FORMATS = [
  {
    id: SPREADSHEET_ADVANCED_FORMAT_IDS.range,
    label: 'Range',
    description: 'Show the formula result within its expected operating range.',
    group: 'Workbook',
    order: 10,
    valueKind: 'number',
    cellTemplate: marginTemplate,
    previewTemplate: marginTemplate,
    excelNumberFormat: '0.0%',
    defaults: { minValue: 90, maxValue: 110 },
    controls: SPREADSHEET_RANGE_CONTROLS,
    replaceAuthoredTemplate: true,
  },
  {
    id: SPREADSHEET_ADVANCED_FORMAT_IDS.trend,
    label: 'Trend',
    description: 'Combine the row trend sparkline with its percentage result.',
    group: 'Workbook',
    order: 20,
    valueKind: 'number',
    cellTemplate: trendTemplate,
    previewTemplate: spreadsheetTrendPreviewTemplate,
    excelNumberFormat: '0.0%',
    defaults: { minValue: 0, maxValue: 650000 },
    controls: SPREADSHEET_RANGE_CONTROLS,
    replaceAuthoredTemplate: true,
  },
] as const satisfies readonly DataGridAdvancedFormatDefinition[];

function spreadsheetTrendPreviewTemplate(
  h: Parameters<CellTemplate>[0],
  schema: CellTemplateProp,
) {
  const change = Number(schema.value);
  const lastValue = Number.isFinite(change) ? 100 * (1 + change) : 100;
  return trendTemplate(h, {
    ...schema,
    model: {
      jan: 82,
      feb: 91,
      mar: lastValue,
      target: 100,
    },
    column: {
      ...schema.column,
      minValue: 75,
      maxValue: 110,
    },
  });
}

export function formatCurrencyValue(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return String(value ?? '');
  }
  return CURRENCY_FORMATTER.format(numeric);
}
