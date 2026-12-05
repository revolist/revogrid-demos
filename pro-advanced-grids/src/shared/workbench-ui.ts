import {
  budgetPlugins,
  budgetSelectionColumn,
} from '../examples/budget/budget-config';
import {
  visitPlugins,
  visitSelectionColumn,
  visitKeyedSelection,
  visitColumnDialog,
  visitTooltip,
} from '../examples/visits/visit-config';
import { scaleUpPlugins } from '../examples/scale-ups/scale-up-config';
import { brandPlugins } from '../examples/brands/brand-config';
import { salesPlugins } from '../examples/sales-targets/sales-config';
import {
  productPlugins,
  productSelectionColumn,
  productStatusLine,
} from '../examples/products/product-config';
import {
  campaignPlugins,
  campaignSelectionColumn,
} from '../examples/campaigns/campaign-config';
import { reliabilityPlugins } from '../examples/reliability-index/reliability-config';
import { supplierQualityPlugins } from '../examples/supplier-quality/supplier-quality-config';
import { cohortPlugins } from '../examples/patient-cohorts/cohort-config';
import {
  jobSchedulePlugins,
  jobScheduleKeyedSelection,
  jobScheduleTooltip,
  jobScheduleColumnDialog,
  jobScheduleSelectionColumn,
  jobSchedulePageSize,
  jobSchedulePagination,
} from '../examples/job-schedule/job-schedule-config';
import {
  createWorkbenchHeaderSlots,
  type WorkbenchMountOptions,
} from './workbench-header-slots';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import '../../../composables/demo-palette.scss';
import { advancedColumnMenu } from '../../../pro-category-forecast/src/advanced-column-menu';
import { TooltipController } from '@revolist/ui/core/popover-controller';
import { createSearchActionBar } from '@revolist/ui/native';
import '@revolist/ui/search-action-bar.scss';
import {
  createToaster,
  mountToaster,
  type ToastController,
} from '@revolist/ui/toaster';
import { observeCurrentTheme } from '../../../composables/useRandomData';
import '../styles/campaign-rich-options.scss';
import {
  applyDemoChartColors,
  demoColors,
} from '../../../composables/demo-colors';
import {
  createDotHistogramElement,
  releaseSummaryChartElement,
  type DotHistogramOptions,
} from '@revolist/revogrid-pro';
import '@revolist/revogrid-pro/styles.css';
import {
  configureDemoAddButton,
  createDemoBody,
  createDemoHeading,
} from '../../../composables/demo-shell';
import {
  createDialogCloseButton,
  mountDialogActionFooter,
  type NativeDialogAction,
} from '@revolist/ui/native';
import { releasePreactElement } from '@revolist/ui/preact-mount';
import type { ColumnData, ColumnRegular, DataType } from '@revolist/revogrid';
import {
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  CellMergePlugin,
  AdvanceFilterPlugin,
  ColumnHeaderMenuPlugin,
  KeyedRowSelectionPlugin,
  RowChartHoverPlugin,
  GridStatePlugin,
  GridStatusLinePlugin,
  GridPopoverPlugin,
  ColumnStretchPlugin,
  DateRangeColumnsPlugin,
  GridAppearanceConfiguratorPlugin,
  GridConfiguratorPlugin,
  TooltipPlugin,
  ColumnDialogPlugin,
  ExportExcelPlugin,
  PAGE_CHANGE_EVENT,
  PaginationPlugin,
  type PaginationFullConfig,
  RowSelectPlugin,
  TreeDataPlugin,
  type ColumnDialogConfig,
  type MergeData,
} from '@revolist/revogrid-pro';
import '@revolist/revogrid-pro/styles.css';
import '@fortawesome/fontawesome-free/css/fontawesome.css';
import '@fortawesome/fontawesome-free/css/brands.css';
import '../styles/workbench.scss';
import { arrangeToolbar, layouts } from './workbench-layout';
import { campaignPage } from '../examples/campaigns/campaign-paging';
import { productPage } from '../examples/products/product-paging';
import { visitPage } from '../examples/visits/visit-paging';

import { make, money, number, total } from './workbench-values';
export {
  make,
  money,
  number,
  total,
  pct,
  compactMoney,
  matches,
  fixedDate,
} from './workbench-values';

import { button, disposeDropdowns, field, select } from './workbench-controls';
export {
  button,
  deleteButton,
  dropdown,
  select,
  personSelect,
  selectOptions,
  input,
  field,
  type SharedSelectElement,
} from './workbench-controls';

export { cellAction } from './workbench-columns';

export { groupedMetrics } from './workbench-columns';

export interface WorkbenchFormOptions {
  cancel?: false | { label?: string };
  submit?: false | { icon?: string; variant?: 'danger' };
  close?: { label: string; className?: string };
  content?: HTMLElement[];
}

export interface WorkbenchFormHandle {
  setSubmit: (update: {
    label?: string;
    icon?: string;
    disabled?: boolean;
  }) => void;
  close: () => void;
}

export interface Workbench {
  showSummary: boolean;
  heading: HTMLElement;
  toolbar: HTMLElement;
  summary: HTMLElement;
  mergeCells: (ranges: MergeData[]) => void;
  onCompactChange: (listener: () => void) => void;
  setSubtitle: (text: string) => void;
  setGridEmpty: (empty: boolean) => void;
  grid: HTMLRevoGridElement;
  currentQuery: () => string;
  getSearch: () => string;
  setSearch: (value: string) => void;
  setColumnMovement: (enabled: boolean) => void;
  render: (
    columns: ColumnData,
    rows: DataType[],
    pinned?: DataType[],
    pinnedBottom?: DataType[],
  ) => void;
  stats: (
    values: readonly (readonly [
      string,
      string,
      string?,
      number[]?,
      ((value: number) => string)?,
      DotHistogramOptions['tooltip']?,
    ])[],
  ) => void;
  form: (
    title: string,
    fields: HTMLElement[],
    save: () => void | boolean,
    extra?: HTMLElement,
    saveLabel?: string,
    cleanup?: () => void,
    options?: WorkbenchFormOptions,
  ) => WorkbenchFormHandle;
  report: (message: string, undo?: () => void) => void;
  toaster: ToastController;
  details: (
    title: string,
    content: HTMLElement[],
    cleanup?: () => void,
  ) => void;
  onSearch: (listener: () => void) => void;
  resetPage: () => void;
  getPage: () => number;
  setPage: (value: number) => void;
  resetColumns: () => void;
  exportExcel: () => void;
  onDispose: (callback: () => void) => void;
}
export interface Example {
  id: string;
  title: string;
  description: string;
  setup: (bench: Workbench) => void;
}

export function mountScreen(
  host: HTMLElement,
  example: Example,
  mountOptions?: WorkbenchMountOptions,
) {
  const layout = layouts[example.id];
  const section = make(
    'section',
    '',
    `demo-shell workbench workbench--${example.id}`,
  );
  applyDemoChartColors(section);
  const { heading, subtitle } = createDemoHeading(
    host.ownerDocument,
    mountOptions?.title ?? example.title,
    'workbench-heading',
    example.description,
  );
  const stats = make('div', '', 'workbench-stats');
  stats.hidden = true;
  const toolbar = make('div', '', 'workbench-toolbar');
  const searchBar = createSearchActionBar(host.ownerDocument, {
    label: layout.search,
    shortcut: example.id === 'brand-scorecard' ? '/' : undefined,
    className: 'workbench-search-tools',
  });
  const search = searchBar.input;
  searchBar.element
    .querySelector('.rv-search-input')
    ?.classList.add('workbench-search');
  const toaster = createToaster();
  const toastHost = make('div', '', 'workbench-toast-host');
  const toastView = mountToaster(toastHost, {
    toaster,
    position: 'top-center',
    visibleCount: example.id === 'project-budget' ? 1 : 3,
  });
  const empty = make(
    'p',
    'No records match the current view.',
    'workbench-empty',
  );
  empty.hidden = true;
  const overlay = make('dialog', '', 'workbench-dialog');
  overlay.setAttribute('aria-labelledby', 'workbench-dialog-title');
  const syncToastHost = () => {
    const target = overlay.open ? overlay : host.ownerDocument.body;
    if (toastHost.parentElement !== target) target.append(toastHost);
  };
  const unsubscribeToasts = toaster.subscribe(() =>
    queueMicrotask(syncToastHost),
  );
  overlay.addEventListener('close', syncToastHost);
  const dropdownObserver = new MutationObserver((records) => {
    if (
      overlay.open &&
      toastHost.parentElement !== overlay &&
      toaster.getSnapshot().length
    )
      queueMicrotask(syncToastHost);
    for (const record of records)
      for (const node of record.removedNodes) {
        if (node instanceof HTMLElement && !node.isConnected)
          disposeDropdowns(node);
      }
  });
  dropdownObserver.observe(overlay, { childList: true, subtree: true });
  let formCleanup: (() => void) | undefined;
  const cleanupForm = () => {
    const cleanup = formCleanup;
    formCleanup = undefined;
    cleanup?.();
    disposeDropdowns(overlay);
  };
  overlay.addEventListener('close', () => {
    if (!overlay.open) {
      cleanupForm();
      overlay.replaceChildren();
    }
  });
  const grid = make('revo-grid', '', 'workbench-grid cell-border');
  grid.columnTypes = {
    number: ColumnNumber,
    currency: ColumnCurrency,
    percentage: ColumnPercentage,
  };
  const hasAppearance = example.id === 'campaign-performance';
  let columnMovementEnabled = false;
  if (hasAppearance) {
    // Core installs its movement plugin only at initialization; gate its drag event thereafter.
    grid.canMoveColumns = true;
    grid.addEventListener('columndragstart', (event) => {
      if (!columnMovementEnabled) event.preventDefault();
    });
  }
  const options = grid as HTMLRevoGridElement & {
    columnDialog: ColumnDialogConfig;
    cellMerge: MergeData[];
    pagination?: Partial<PaginationFullConfig>;
  };
  grid.readonly = true;
  grid.theme = 'compact';
  grid.rowSize = layout.row;
  grid.style.setProperty('--revo-grid-header-height', `${layout.header}px`);
  grid.frameSize = 2;
  grid.hideAttribution = true;
  if (
    [
      'service-visits',
      'campaign-performance',
      'job-schedule',
      'product-kpis',
    ].includes(example.id)
  )
    grid.keyedRowSelection =
      example.id === 'job-schedule'
        ? jobScheduleKeyedSelection
        : example.id === 'service-visits'
          ? visitKeyedSelection
          : { key: 'id' };
  if (example.id === 'project-budget') {
    grid.keyedRowSelection = { key: 'id' };
    grid.tree = { expandedRowIds: new Set() };
  }
  if (
    [
      'job-schedule',
      'service-visits',
      'campaign-performance',
      'product-kpis',
      'supplier-quality',
    ].includes(example.id)
  )
    Reflect.set(grid, 'stretch', 1);
  if (example.id === 'reliability-index') Reflect.set(grid, 'stretch', 0);
  if (example.id === 'scale-up-index')
    Reflect.set(
      grid,
      'stretch',
      window.matchMedia('(max-width: 650px)').matches ? 0 : 1,
    );
  grid.tooltip =
    example.id === 'job-schedule'
      ? jobScheduleTooltip
      : example.id === 'service-visits'
        ? visitTooltip
        : { showDelayMs: 200, animation: true };
  grid.dataGridContextMenu = advancedColumnMenu;
  grid.plugins =
    example.id === 'service-visits'
      ? visitPlugins
      : example.id === 'scale-up-index'
        ? scaleUpPlugins
        : example.id === 'brand-scorecard'
          ? brandPlugins
          : example.id === 'sales-to-target'
            ? salesPlugins
            : example.id === 'product-kpis'
              ? productPlugins
              : example.id === 'campaign-performance'
                ? campaignPlugins
                : example.id === 'job-schedule'
                  ? jobSchedulePlugins
                  : example.id === 'patient-cohorts'
                    ? cohortPlugins
                    : example.id === 'supplier-quality'
                      ? supplierQualityPlugins
                      : example.id === 'reliability-index'
                        ? reliabilityPlugins
                        : example.id === 'project-budget'
                          ? budgetPlugins
                          : [
                              ColumnDialogPlugin,
                              ExportExcelPlugin,
                              ColumnHeaderMenuPlugin,
                              ...([
                                'product-kpis',
                                'scale-up-index',
                                'brand-scorecard',
                                'supplier-quality',
                                'job-schedule',
                              ].includes(example.id)
                                ? [TooltipPlugin]
                                : []),
                              ...(example.id === 'reliability-index'
                                ? [RowChartHoverPlugin]
                                : []),
                              ...([
                                'job-schedule',
                                'service-visits',
                                'campaign-performance',
                                'product-kpis',
                                'supplier-quality',
                                'scale-up-index',
                                'reliability-index',
                              ].includes(example.id)
                                ? [ColumnStretchPlugin]
                                : []),
                              ...([
                                'service-visits',
                                'job-schedule',
                                'product-kpis',
                              ].includes(example.id)
                                ? [GridPopoverPlugin]
                                : []),
                              ...(['service-visits', 'job-schedule'].includes(
                                example.id,
                              )
                                ? [DateRangeColumnsPlugin]
                                : []),
                              ...([
                                'campaign-performance',
                                'product-kpis',
                              ].includes(example.id)
                                ? [AdvanceFilterPlugin]
                                : []),
                              ...(example.id === 'campaign-performance'
                                ? [GridConfiguratorPlugin]
                                : []),
                              ...(example.id === 'project-budget'
                                ? [TreeDataPlugin]
                                : []),
                              ...(layout.checks ? [RowSelectPlugin] : []),
                              ...([
                                'service-visits',
                                'campaign-performance',
                                'job-schedule',
                                'product-kpis',
                                'project-budget',
                              ].includes(example.id)
                                ? [KeyedRowSelectionPlugin]
                                : []),
                              ...(layout.merges ? [CellMergePlugin] : []),
                              ...(example.id === 'product-kpis'
                                ? [GridStatusLinePlugin]
                                : example.id === 'scale-up-index'
                                  ? [GridStatePlugin]
                                  : []),
                              ...(layout.page ? [PaginationPlugin] : []),
                            ];
  if (example.id === 'campaign-performance')
    grid.filter = {
      columnFilterButton: false,
      predefinedFilters: true,
      groupedFilter: {},
      slider: { showRangeInputs: true },
    };
  if (example.id === 'product-kpis') grid.gridStatusLine = productStatusLine;
  if (layout.merges) options.cellMerge = [];
  let currentRows: DataType[] = [];
  const remotePage = [
    'campaign-performance',
    'product-kpis',
    'service-visits',
  ].includes(example.id);
  let page = 0;
  let itemCount = example.id === 'job-schedule' ? jobSchedulePageSize : 10;
  const productPageInfo = make('div', '', 'product-page-info');
  const updateProductPageInfo = () => {
    const start = currentRows.length ? page * itemCount + 1 : 0;
    const end = Math.min((page + 1) * itemCount, currentRows.length);
    productPageInfo.textContent = `${start} - ${end} of ${currentRows.length} ${example.id === 'service-visits' ? 'sites' : 'products'}`;
  };
  if (layout.page) {
    options.pagination = {
      ...(example.id === 'job-schedule'
        ? jobSchedulePagination(0, 0)
        : {
            itemsPerPage: itemCount,
            initialPage: 0,
            total: 0,
            buttonCount: 3,
            pageSizes: false,
            info: true,
            totalInfo: true,
            ...(example.id === 'service-visits'
              ? { locales: { items: 'sites' } }
              : {}),
          }),
      ...(remotePage
        ? {
            // These loaders read mutable demo state.
            query: false,
            loadData: async (skip, take, order) => ({
              data:
                example.id === 'campaign-performance'
                  ? campaignPage(currentRows, skip, take, order)
                  : example.id === 'service-visits'
                    ? visitPage(
                        currentRows as (DataType & {
                          label: string;
                          coverage: { rank: number };
                        })[],
                        skip,
                        take,
                        order,
                      )
                    : productPage(currentRows, skip, take, order),
              count: currentRows.length,
            }),
          }
        : {}),
    };
    grid.addEventListener(PAGE_CHANGE_EVENT, ({ detail }) => {
      page = detail.skip;
      updateProductPageInfo();
      if (!remotePage)
        grid.source = currentRows.slice(
          page * itemCount,
          (page + 1) * itemCount,
        );
    });
  }
  const viewport = window.matchMedia('(max-width: 650px)');
  const viewportListeners: (() => void)[] = [];
  const resize = () => viewportListeners.forEach((listener) => listener());
  viewport.addEventListener('change', resize);
  options.columnDialog =
    example.id === 'job-schedule'
      ? jobScheduleColumnDialog
      : example.id === 'service-visits'
        ? visitColumnDialog
        : {
            title: 'Visible columns',
            disableDrag: true,
            hideAttribution: true,
          };
  const report = (message: string, undo?: () => void) => {
    toaster.show({
      title: message,
      tone: message.includes('could not') ? 'error' : 'success',
      ...(undo ? { action: { label: 'Undo', onClick: undo } } : {}),
    });
  };
  const exportControl = button('Export XLSX', () => {
    exportControl.disabled = true;
    void grid
      .getPlugins()
      .then((plugins) =>
        plugins
          .find((plugin) => plugin instanceof ExportExcelPlugin)
          ?.export({ workbookName: example.id }),
      )
      .catch(() => report('The workbook could not be exported.'))
      .finally(() => {
        exportControl.disabled = false;
      });
  });
  const columnControl = button('Columns', () => {
    void grid
      .getPlugins()
      .then((plugins) =>
        plugins
          .find((plugin) => plugin instanceof ColumnDialogPlugin)
          ?.toggle(columnControl),
      );
  });
  let configuratorHost: HTMLElement | undefined;
  if (example.id === 'reliability-index') {
    const shell = make('div', '', 'reliability-grid-shell');
    shell.append(grid);
    section.append(
      heading,
      createDemoBody(
        host.ownerDocument,
        stats,
        toolbar,
        toastHost,
        shell,
        empty,
        overlay,
      ),
    );
  } else if (example.id === 'campaign-performance') {
    const shell = make('div', '', 'campaign-grid-shell');
    const configurator = make('aside', '', 'campaign-configurator-host');
    configuratorHost = configurator;
    grid.gridConfigurator = {
      mountTo: configurator,
      miniMode: true,
      areas: ['filters'],
    };
    shell.append(configurator);
    section.append(
      heading,
      createDemoBody(
        host.ownerDocument,
        stats,
        toolbar,
        toastHost,
        shell,
        empty,
        overlay,
      ),
    );
  } else {
    section.append(
      heading,
      createDemoBody(
        host.ownerDocument,
        stats,
        toolbar,
        toastHost,
        grid,
        empty,
        overlay,
      ),
    );
  }
  if (example.id === 'product-kpis') {
    const pageSize = select(
      'Rows per page',
      ['10', '25', '50'],
      '10',
      (value) => {
        itemCount = Number(value);
        page = 0;
        options.pagination = {
          ...options.pagination,
          itemsPerPage: itemCount,
          initialPage: 0,
        };
        if (!remotePage) grid.source = currentRows.slice(0, itemCount);
        updateProductPageInfo();
      },
    );
    const sizeField = field('Rows per page', pageSize);
    sizeField.classList.add('product-page-size');
    grid.insertAdjacentElement('afterend', sizeField);
    grid.insertAdjacentElement('afterend', productPageInfo);
  }
  host.replaceChildren(section);
  if (configuratorHost) configuratorHost.before(grid);

  const setGridEmpty = (isEmpty: boolean) => {
    grid.hidden = isEmpty;
    empty.hidden = !isEmpty;
    exportControl.disabled = isEmpty;
  };
  let suppliedColumns: ColumnData | undefined;
  if (hasAppearance) {
    void customElements
      .whenDefined('revo-grid')
      .then(() => grid.componentOnReady())
      .then(() => {
        grid.canMoveColumns = columnMovementEnabled;
      });
  }
  const disposalCallbacks: (() => void)[] = [];
  disposalCallbacks.push(
    observeCurrentTheme((isDark) => {
      options.columnDialog = {
        ...options.columnDialog,
        theme: isDark ? 'dark' : 'light',
      };
    }),
  );
  if (configuratorHost) {
    const mountTo = configuratorHost;
    disposalCallbacks.push(
      observeCurrentTheme((isDark) => {
        grid.gridConfigurator = {
          mountTo,
          miniMode: true,
          areas: ['filters'],
          theme: isDark ? 'dark' : 'light',
        };
      }),
    );
  }
  example.setup({
    showSummary: mountOptions?.showSummary !== false,
    heading,
    toolbar,
    summary: stats,
    mergeCells: (ranges) => {
      options.cellMerge = ranges;
    },
    onCompactChange: (listener) => viewportListeners.push(listener),
    setSubtitle: (value) => {
      subtitle.textContent = value;
    },
    grid,
    setGridEmpty,
    currentQuery: () => search.value.trim().toLowerCase(),
    getSearch: () => search.value,
    setSearch: (value) => {
      search.value = value;
    },
    setColumnMovement: (enabled) => {
      columnMovementEnabled = enabled;
      grid.canMoveColumns = enabled;
    },
    onSearch: (listener) => search.addEventListener('input', listener),
    resetPage: () => {
      page = 0;
    },
    getPage: () => page,
    setPage: (value) => {
      page = value;
    },
    resetColumns: () => {
      suppliedColumns = undefined;
      (
        grid as HTMLRevoGridElement & { hideColumns?: (string | number)[] }
      ).hideColumns = [];
    },
    exportExcel: () => exportControl.click(),
    onDispose: (callback) => disposalCallbacks.push(callback),
    render(columns, rows, pinned = [], pinnedBottom = []) {
      if (suppliedColumns !== columns) {
        suppliedColumns = columns;
        grid.columns = layout.checks
          ? [
              ...(example.id === 'job-schedule'
                ? [jobScheduleSelectionColumn]
                : example.id === 'service-visits'
                  ? [visitSelectionColumn]
                  : example.id === 'campaign-performance'
                    ? [campaignSelectionColumn]
                    : example.id === 'product-kpis'
                      ? [productSelectionColumn]
                      : example.id === 'project-budget'
                        ? [budgetSelectionColumn]
                        : [
                            {
                              prop: 'selected',
                              columnChooser: false,
                              name: '',
                              filter: false,
                              size: 49,
                              rowSelect: ({ model }: { model: DataType }) =>
                                !model.total && !model.footer,
                              ...([
                                'service-visits',
                                'job-schedule',
                                'product-kpis',
                                'project-budget',
                              ].includes(example.id)
                                ? {
                                    rowSelectLabel: ({
                                      model,
                                    }: {
                                      model: DataType;
                                    }) => `Select ${model.label}`,
                                    rowSelectAllLabel: `Select all ${example.id === 'job-schedule' ? 'jobs' : example.id === 'service-visits' ? 'sites' : example.id === 'product-kpis' ? 'products' : 'lines'}`,
                                  }
                                : {}),
                              pin: 'colPinStart' as const,
                            },
                          ]),
              ...columns,
            ]
          : columns;
      }
      if (
        example.id === 'project-budget' ||
        example.id === 'scale-up-index' ||
        example.id === 'sales-to-target' ||
        example.id === 'patient-cohorts'
      )
        grid.pinnedBottomSource = pinned;
      else {
        grid.pinnedTopSource = pinned;
        grid.pinnedBottomSource = pinnedBottom;
      }
      if (layout.page && options.pagination) {
        currentRows = rows;
        page = Math.min(
          page,
          Math.max(0, Math.ceil(rows.length / itemCount) - 1),
        );
        updateProductPageInfo();
        options.pagination = {
          ...options.pagination,
          total: rows.length,
          initialPage: page,
        };
        if (!remotePage)
          grid.source = currentRows.slice(
            page * itemCount,
            (page + 1) * itemCount,
          );
      } else grid.source = rows;
      setGridEmpty(!rows.length && !pinned.length);
    },
    stats(values) {
      stats.hidden = !values.length;
      stats
        .querySelectorAll('.rv-dot-histogram, .rv-segmented-summary')
        .forEach(releaseSummaryChartElement);
      stats.replaceChildren(
        ...values.map(
          ([name, value, detail, samples, formatValue, tooltip]) => {
            const card = make('div', '', 'workbench-stat');
            card.append(make('span', name), make('strong', value));
            if (detail) card.append(make('small', detail));
            if (samples?.length) {
              card.append(
                createDotHistogramElement(document, {
                  values: samples,
                  label: `${name} distribution`,
                  formatValue,
                  tooltip,
                  isHighlighted: (_value, _index, level) => level === 3,
                }),
              );
            }
            return card;
          },
        ),
      );
    },
    form(
      title,
      fields,
      save,
      extra,
      saveLabel = 'Save',
      cleanup,
      options = {},
    ) {
      cleanupForm();
      const form = make('form');
      const heading = make('h2', title);
      heading.id = 'workbench-dialog-title';
      form.append(heading, ...fields);
      let submit: false | NativeDialogAction =
        options.submit === false
          ? false
          : { label: saveLabel, ...options.submit };
      const footer = mountDialogActionFooter(form, {
        className: 'workbench-actions',
        cancel:
          options.cancel === false
            ? false
            : {
                label: options.cancel?.label ?? 'Cancel',
                onClick: () => overlay.close(),
              },
        save: submit,
      });
      if (extra)
        (
          footer.start ??
          form.querySelector<HTMLElement>('.rv-dialog__action-start')
        )?.append(extra);
      form.append(...(options.content ?? []));
      const close =
        options.close &&
        createDialogCloseButton(document, options.close.label, () =>
          overlay.close(),
        );
      if (close) {
        if (options.close?.className)
          close.classList.add(options.close.className);
        form.append(close);
      }
      let active = true;
      formCleanup = () => {
        active = false;
        cleanup?.();
        footer.destroy();
        if (close) releasePreactElement(close);
      };
      form.onsubmit = (event) => {
        event.preventDefault();
        if (save() !== false) overlay.close();
      };
      overlay.replaceChildren(form);
      if (!overlay.open) overlay.showModal();
      return {
        setSubmit(update) {
          if (!active || submit === false) return;
          submit = { ...submit, ...update };
          footer.update({ save: submit });
        },
        close() {
          if (active && overlay.open) overlay.close();
        },
      };
    },
    report,
    toaster,
    details(title, content, cleanup) {
      cleanupForm();
      const heading = make('h2', title);
      heading.id = 'workbench-dialog-title';
      overlay.replaceChildren(heading, ...content);
      const footer = mountDialogActionFooter(overlay, {
        className: 'workbench-actions',
        cancel: { label: 'Close', onClick: () => overlay.close() },
        save: false,
      });
      formCleanup = () => {
        cleanup?.();
        footer.destroy();
      };
      if (!overlay.open) overlay.showModal();
    },
  });
  arrangeToolbar({
    id: example.id,
    section,
    heading,
    toolbar,
    searchBar,
    columns: columnControl,
    download: exportControl,
    controls: [...toolbar.children],
    embeddedHeader: !!mountOptions?.onHeaderSlotsReady,
    onDispose: (callback) => disposalCallbacks.push(callback),
    closeColumns: async () => {
      const plugins = await grid.getPlugins();
      plugins
        .find((plugin) => plugin instanceof ColumnDialogPlugin)
        ?.close(false);
    },
  });
  for (const action of heading.querySelectorAll<HTMLButtonElement>('button')) {
    const label = action.textContent?.trim() ?? '';
    if (/^(Add|New)\s/.test(label)) {
      configureDemoAddButton(action, label, plusIcon);
      const tooltip = new TooltipController();
      tooltip.bind(action, label, { delay: 200 });
      disposalCallbacks.push(() => tooltip.destroy());
    }
  }
  if (mountOptions?.onHeaderSlotsReady) {
    if (example.id === 'supplier-quality' || example.id === 'brand-scorecard') {
      const controls = make('div', '', 'embedded-showcase-controls');
      for (const child of Array.from(heading.children)) {
        if (
          child.querySelector('h1') ||
          child.classList.contains('demo-shell__add')
        )
          continue;
        controls.append(child);
      }
      if (example.id === 'brand-scorecard') controls.prepend(stats);
      section.querySelector('.demo-shell__body')?.prepend(controls);
    }
    mountOptions.onHeaderSlotsReady(createWorkbenchHeaderSlots(heading));
  }
  return () => {
    disposalCallbacks.forEach((callback) => callback());
    unsubscribeToasts();
    toastView.destroy();
    toastHost.remove();
    searchBar.destroy();
    stats
      .querySelectorAll('.rv-dot-histogram, .rv-segmented-summary')
      .forEach(releaseSummaryChartElement);
    cleanupForm();
    dropdownObserver.disconnect();
    viewport.removeEventListener('change', resize);
    disposeDropdowns(section);
    section.remove();
  };
}

export function removeRecord<T>(
  bench: Workbench,
  rows: T[],
  row: T,
  label: string,
  refresh: () => void,
) {
  bench.form(
    'Delete record?',
    [make('p', label)],
    () => {
      const index = rows.indexOf(row);
      if (index < 0) return;
      rows.splice(index, 1);
      refresh();
      bench.report(`${label} deleted.`, () => {
        rows.splice(Math.min(index, rows.length), 0, row);
        refresh();
      });
    },
    undefined,
    'Delete',
    undefined,
    { submit: { variant: 'danger', icon: 'trash' } },
  );
}
