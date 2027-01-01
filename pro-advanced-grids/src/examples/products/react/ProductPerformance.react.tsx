import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { stringOptions as options } from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  ActionBar,
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  SegmentedSwitch,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { TooltipController } from '@revolist/ui/core/popover-controller';
import {
  AdvanceFilterPlugin,
  ColumnDialogPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';
import { badgeClassName } from '@revolist/ui/native';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import saveIcon from '@fortawesome/fontawesome-free/svgs/solid/floppy-disk.svg?raw';
import deleteIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  createProducts,
  projectProductCandidates,
  projectProductView,
  type Product,
} from '../product-model';
import { createProductColumns } from '../product-columns';
import {
  createProductCalendarType,
  productCalendarDates,
  refreshProductPreviewCells,
  type ProductPreview,
} from '../product-calendar';
import {
  createProductFilter,
  productPlugins,
  productSelection,
  productSelectionColumn,
  productColumnTypes,
  productColumnMenu,
  productColumnDialog,
  productStatusLine,
} from '../product-config';
import {
  createProduct,
  updateProduct,
  type ProductDraft,
} from '../product-editor';
import {
  loadDecisionViews,
  saveDecisionViews,
  type DecisionView,
} from '../product-decision-views';
import { formatProductDecision } from '../product-detail';
import { defaultProductTargets } from '../product-targets';
import { productWeekDetails } from '../product-week';
import { exportProductSelection, needsStockReview } from '../product-selection';
import { productPage } from '../product-paging';
import type { ProductGuardrails } from '../product-guardrails';
import { ProductEditForm } from './ProductEditForm';
import { ProductTargets } from './ProductTargets';
import { ProductDetails } from './ProductDetails';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '@revolist/ui/styles/calendar.scss';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
const quickFilters = [
  { label: 'Sales below target', short: 'Low sales' },
  { label: 'Margin below floor', short: 'Low margin' },
  { label: 'Discount above cap', short: 'High discount' },
  { label: 'Cover < 4 wk', short: 'Low cover' },
];
const periodOptions = [4, 13, 26].map((value) => ({
  value,
  label: `${value}W`,
  ariaLabel: `${value}W, last ${value} weeks`,
}));
const countClass =
  badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
  ' demo-inline-badge';
type Dialog = 'details' | 'edit' | 'delete' | 'week' | 'save-view' | null;
export default function ProductPerformance({
  headerTitle = 'Sales Performance',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    filterButton = useRef<HTMLButtonElement>(null),
    targetsButton = useRef<HTMLButtonElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const [rows] = useState(createProducts),
    [revision, setRevision] = useState(0),
    [weeks, setWeeks] = useState(13),
    [targets, setTargets] = useState<ProductGuardrails>({
      ...defaultProductTargets,
    }),
    [query, setQuery] = useState(''),
    [guardrail, setGuardrail] = useState<number>(),
    [page, setPage] = useState(0),
    [pageSize, setPageSize] = useState(10),
    [selectedIds, setSelectedIds] = useState<string[]>([]),
    [filter, setFilter] = useState<FilterAst>(),
    [dark, setDark] = useState(false);
  const [savedViews, setSavedViews] =
      useState<DecisionView[]>(loadDecisionViews),
    [view, setView] = useState('Current view'),
    [viewName, setViewName] = useState(''),
    [dialog, setDialog] = useState<Dialog>(null),
    [activeId, setActiveId] = useState<string>(),
    [fromView, setFromView] = useState(false),
    [weekDetails, setWeekDetails] = useState<{
      label: string;
      product: string;
      items: [string, string][];
    }>(),
    [popoverHost, setPopoverHost] = useState<HTMLElement | null>(null),
    [toaster] = useState(createToaster);
  const editor = useRef<FilterAstEditorHandle | undefined>(undefined),
    filterPlugin = useRef<AdvanceFilterPlugin | undefined>(undefined),
    popover = useRef<GridPopoverPlugin | undefined>(undefined),
    filterVersion = useRef(0),
    preview = useRef<ProductPreview | undefined>(undefined),
    live = useRef({ weeks, targets });
  live.current = { weeks, targets };
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  const showProduct = useCallback((product: Product) => {
    setActiveId(product.id);
    setDialog('details');
  }, []);
  const editProduct = useCallback((product?: Product, opened = false) => {
    setActiveId(product?.id);
    setFromView(opened);
    setDialog('edit');
  }, []);
  const columns = useMemo(
    () =>
      createProductColumns({
        rows,
        getWindow: () => live.current.weeks,
        previewWeek: (row: Record<string, any>) =>
          preview.current && preview.current.sku === row.sku
            ? (row.product as Product).weeks[
                (row.product as Product).weeks.length -
                  26 +
                  preview.current.index
              ]
            : undefined,
        showProduct,
        editProduct,
      }),
    [rows, showProduct, editProduct],
  );
  const allColumns = useMemo(
    () => [productSelectionColumn, ...columns],
    [columns],
  );
  const columnTypes = useMemo(
    () => ({
      ...productColumnTypes,
      promotionCalendar: createProductCalendarType({
        getPreview: () => preview.current,
        setPreview: (value) => {
          preview.current = value;
        },
        getWindow: () => live.current.weeks,
        getWeeklySalesTarget: () => live.current.targets.weeklySalesTarget,
        refreshCells: (row) => {
          if (grid.current) void refreshProductPreviewCells(grid.current, row);
        },
        openWeek: (product, week, label) => {
          setWeekDetails({
            label,
            product: product.label,
            items: productWeekDetails(product, week, live.current.weeks),
          });
          setDialog('week');
        },
      }),
    }),
    [],
  );
  const candidates = useMemo(
    () =>
      projectProductCandidates({
        rows,
        query,
        weeks,
        weeklySalesTarget: targets.weeklySalesTarget,
        minimumMargin: targets.marginFloor,
        maxDiscount: targets.discountCeiling,
      }),
    [rows, query, weeks, targets, revision],
  );
  const candidateRef = useRef(candidates);
  candidateRef.current = candidates;
  const filterConfig = useMemo(
    () => createProductFilter(rows, () => candidateRef.current),
    [rows],
  );
  const projection = useMemo(() => {
    const compiled =
      filter && filterPlugin.current
        ? compileFilterAst(filter, {
            columns: columns as ColumnRegular[],
            operators: filterPlugin.current.filterFunctionsIndexedByType,
          })
        : undefined;
    return projectProductView(
      candidates,
      guardrail,
      compiled ? (row) => compiled.matches(row) : undefined,
    );
  }, [candidates, guardrail, filter, columns, revision]);
  const gridRows = projection.displayed.map((row) => ({
    ...row,
    ...row.product,
    product: row.product,
    trend: [...row.trend],
    priorTrend: [...row.priorTrend],
    promo: [...row.promo],
  }));
  const gridRowsRef = useRef(gridRows);
  gridRowsRef.current = gridRows;
  const pagination = useMemo(
    () => ({
      itemsPerPage: pageSize,
      initialPage: page,
      total: gridRows.length,
      buttonCount: 3,
      pageSizes: false,
      info: true,
      totalInfo: true,
      query: false,
      loadData: async (
        skip: number,
        take: number,
        order?: Record<string, 'asc' | 'desc' | undefined>,
      ) => ({
        data: productPage(gridRowsRef.current, skip, take, order),
        count: gridRowsRef.current.length,
      }),
    }),
    [
      gridRows.length,
      page,
      pageSize,
      revision,
      query,
      weeks,
      targets,
      guardrail,
      filter,
    ],
  );
  const current = rows.find((row) => row.id === activeId),
    selected = rows.filter((row) => selectedIds.includes(row.id));
  const report = (title: string, undo: () => void) =>
    toaster.show({
      title,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          undo();
          refresh();
        },
      },
    });
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const tooltip = new TooltipController();
    if (targetsButton.current)
      tooltip.bind(targetsButton.current, 'Performance targets', {
        delay: 200,
      });
    const stop = observeCurrentTheme(setDark);
    return () => {
      filterVersion.current++;
      tooltip.destroy();
      popover.current?.close();
      editor.current?.destroy();
      stop();
      toaster.dismiss();
    };
  }, [toaster]);
  useEffect(() => {
    const element = dialogElement.current;
    if (!element) return;
    if (dialog && !element.open) {
      returnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      element.showModal();
    } else if (!dialog && element.open) {
      element.close();
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [dialog]);
  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    const listener = (raw: Event) => {
      const event = raw as CustomEvent<{
        filterAst?: FilterAst;
        origin?: string;
      }>;
      setFilter(event.detail.filterAst);
      setPage(0);
      if (event.detail.origin === 'ui')
        queueMicrotask(() => popover.current?.close());
      const version = ++filterVersion.current;
      if (!filterPlugin.current)
        void element.getPlugins().then((plugins) => {
          if (version === filterVersion.current) {
            filterPlugin.current = plugins.find(
              (plugin) => plugin instanceof AdvanceFilterPlugin,
            );
            refresh();
          }
        });
    };
    element.addEventListener('filterastchange', listener);
    return () => element.removeEventListener('filterastchange', listener);
  }, [refresh]);
  async function clearSelection() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    await plugin?.clear();
    setSelectedIds([]);
  }
  async function openFilters() {
    if (popover.current?.isOpen) {
      popover.current.close();
      return;
    }
    const plugins = await grid.current?.getPlugins();
    filterPlugin.current = plugins?.find(
      (item) => item instanceof AdvanceFilterPlugin,
    );
    popover.current = plugins?.find(
      (item) => item instanceof GridPopoverPlugin,
    );
    if (!filterPlugin.current || !popover.current || !filterButton.current)
      return;
    const host = document.createElement('div');
    if (
      !popover.current.open(filterButton.current, {
        label: 'Product filters',
        content: host,
        className: 'product-ast-filter',
        align: 'start',
        cleanup: () => {
          editor.current?.destroy();
          editor.current = undefined;
        },
      })
    )
      return;
    editor.current = filterPlugin.current.mountFilterAstEditor(host, {
      currentProp: 'status',
      onCancel: () => popover.current?.close(),
    });
  }
  async function openTargets() {
    if (popover.current?.isOpen) {
      popover.current.close();
      return;
    }
    popover.current = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof GridPopoverPlugin,
    );
    if (!popover.current || !targetsButton.current) return;
    const host = document.createElement('div');
    setPopoverHost(host);
    popover.current.open(targetsButton.current, {
      label: 'Performance targets',
      content: host,
      className: 'product-targets-popover',
      align: 'start',
      cleanup: () => setPopoverHost(null),
    });
  }
  async function showColumns() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (columnsButton.current) plugin?.toggle(columnsButton.current);
  }
  function save(draft: ProductDraft) {
    if (current) {
      const previous = updateProduct(current, draft);
      refresh();
      report('Product saved.', () => Object.assign(current, previous));
      setDialog(fromView ? 'details' : null);
    } else {
      const created = createProduct(draft, rows);
      rows.push(created);
      refresh();
      setPage(0);
      setActiveId(created.id);
      setDialog('details');
      report('Product added.', () => {
        const index = rows.indexOf(created);
        if (index >= 0) rows.splice(index, 1);
      });
    }
  }
  function remove() {
    const index = rows.findIndex((row) => row.id === activeId);
    if (index < 0) return;
    const [row] = rows.splice(index, 1);
    refresh();
    setDialog(null);
    report(`${row.label} deleted.`, () =>
      rows.splice(Math.min(index, rows.length), 0, row),
    );
  }
  function decide(value: string | null, cap: number | null) {
    if (!current) return;
    const previous = {
      decision: current.decision,
      cap: current.cap,
      activity: structuredClone(current.activity),
    };
    current.decision = value;
    current.cap = cap;
    current.activity.unshift({
      text: value
        ? `Decision set to ${formatProductDecision(current)}`
        : 'Decision cleared',
      by: 'You',
      when: 'Today',
    });
    refresh();
    report('Decision updated.', () => Object.assign(current, previous));
  }
  function selectionAction(action: string) {
    if (action === 'clear') {
      void clearSelection();
      return;
    }
    if (action === 'export') {
      exportProductSelection(selected);
      return;
    }
    if (action === 'promos' || action === 'stock') {
      const decision = action === 'stock' ? 'replenish' : 'stopPromos',
        label = action === 'stock' ? 'Review Replenishment' : 'Stop Promos';
      const changed = selected
        .filter((row) =>
          action === 'stock'
            ? needsStockReview(row)
            : row.decision !== decision,
        )
        .map((row) => ({
          row,
          decision: row.decision,
          cap: row.cap,
          activity: structuredClone(row.activity),
        }));
      changed.forEach(({ row }) => {
        row.decision = decision;
        row.cap = null;
        row.activity.unshift({
          text: `Decision set to ${label}`,
          by: 'You',
          when: 'Today',
        });
      });
      refresh();
      void clearSelection();
      report(
        `${changed.length} ${changed.length === 1 ? 'product' : 'products'} updated.`,
        () =>
          changed.forEach(({ row, decision, cap, activity }) =>
            Object.assign(row, { decision, cap, activity }),
          ),
      );
    }
    if (action === 'delete') {
      const removed = rows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) => selectedIds.includes(row.id));
      for (let i = rows.length - 1; i >= 0; i--)
        if (selectedIds.includes(rows[i].id)) rows.splice(i, 1);
      refresh();
      void clearSelection();
      report(
        `${removed.length} ${removed.length === 1 ? 'product' : 'products'} deleted.`,
        () =>
          removed.forEach(({ row, index }) =>
            rows.splice(Math.min(index, rows.length), 0, row),
          ),
      );
    }
  }
  function saveView() {
    const name = viewName.trim();
    if (!name || name === 'Current view') return;
    const saved: DecisionView = {
      name,
      weeks,
      guardrail: guardrail ?? null,
      weeklySalesTarget: targets.weeklySalesTarget,
      minimumMargin: targets.marginFloor,
      maxDiscount: targets.discountCeiling,
    };
    const next = [...savedViews.filter((item) => item.name !== name), saved];
    setSavedViews(next);
    saveDecisionViews(next);
    setView(name);
    setDialog(null);
  }
  const months = new Set(
    productCalendarDates.slots
      .slice(-weeks)
      .map((slot) => slot.date.slice(0, 7)),
  );
  const gridStyle = Object.fromEntries([
    ['--revo-grid-header-height', '32px'],
    ...productCalendarDates.labelDates.map((date) => {
      const month = date.slice(0, 7);
      return [
        `--rv-time-range-month-${month}`,
        months.has(month)
          ? 'var(--rv-ui-text, var(--demo-palette-hex-171717))'
          : 'var(--rv-ui-text-muted, var(--demo-palette-hex-737373))',
      ];
    }),
  ]);
  const actions = [
    {
      id: 'promos',
      label: 'Stop promos',
      disabled: !selected.some((row) => row.decision !== 'stopPromos'),
    },
    {
      id: 'stock',
      label: 'Review low stock',
      disabled: !selected.some(needsStockReview),
    },
    { id: 'export', label: 'Export' },
    { id: 'delete', label: 'Delete', variant: 'danger' },
    { id: 'clear', label: 'Clear' },
  ];
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--product-kpis"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>
            {weeks} weeks to Oct 11 · {projection.measured.length} products with
            sales
          </p>
        </div>
        <SegmentedSwitch
          value={weeks}
          options={periodOptions}
          role="group"
          ariaLabel="Reporting period"
          onChange={(value) => {
            if (typeof value === 'number') {
              setWeeks(value);
              setView('Current view');
              setPage(0);
            }
          }}
        />
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary primary"
          aria-label="Add Product"
          data-icon="plus"
          onClick={() => editProduct()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        {!selected.length ? (
          <div className="workbench-toolbar">
            <Dropdown
              className="rv-select"
              source={options([
                'Current view',
                ...savedViews.map((item) => item.name),
              ])}
              value={view}
              config={dropdownConfig('Decision view')}
              onChange={(value) => {
                if (typeof value !== 'string') return;
                setView(value);
                const saved = savedViews.find((item) => item.name === value);
                if (!saved) return;
                setWeeks(saved.weeks);
                setGuardrail(saved.guardrail ?? undefined);
                setTargets({
                  weeklySalesTarget: saved.weeklySalesTarget,
                  marginFloor: saved.minimumMargin,
                  discountCeiling: saved.maxDiscount,
                });
                setPage(0);
                void clearSelection();
              }}
            />
            <SearchActionBar
              value={query}
              aria-label="Search products"
              placeholder="Search products"
              type="search"
              onValueChange={(value: string) => {
                setQuery(value);
                setPage(0);
              }}
              className="workbench-search-tools"
              actions={
                <>
                  <UiButtonControl
                    ref={filterButton}
                    className="rv-btn workbench-icon"
                    aria-label={filter ? 'Filter (active)' : 'Filter'}
                    data-filter-active={String(!!filter)}
                    data-icon="filter"
                    onClick={openFilters}
                  >
                    Filter
                  </UiButtonControl>
                  <UiButtonControl
                    ref={targetsButton}
                    className="rv-btn workbench-icon"
                    aria-label="Performance targets"
                    data-icon="sliders"
                    onClick={openTargets}
                  >
                    Performance targets
                  </UiButtonControl>
                  <UiButtonControl
                    ref={columnsButton}
                    className="rv-btn workbench-icon"
                    aria-label="Columns"
                    data-icon="columns"
                    onClick={showColumns}
                  >
                    Columns
                  </UiButtonControl>
                  <UiButtonControl
                    className="rv-btn workbench-icon product-view-icon"
                    aria-label="Save view"
                    onClick={() => {
                      setViewName('');
                      setDialog('save-view');
                    }}
                    dangerouslySetInnerHTML={{
                      __html: saveIcon.replace(
                        '<svg',
                        '<svg aria-hidden="true"',
                      ),
                    }}
                  />
                  <UiButtonControl
                    className="rv-btn rv-btn-danger workbench-icon product-view-icon"
                    aria-label="Delete view"
                    disabled={view === 'Current view'}
                    onClick={() => {
                      const next = savedViews.filter(
                        (item) => item.name !== view,
                      );
                      setSavedViews(next);
                      saveDecisionViews(next);
                      setView('Current view');
                    }}
                    dangerouslySetInnerHTML={{
                      __html: deleteIcon.replace(
                        '<svg',
                        '<svg aria-hidden="true"',
                      ),
                    }}
                  />
                  {quickFilters.map((item, index) => (
                    <UiButtonControl
                      key={item.label}
                      className="rv-btn workbench-quick-filter"
                      aria-label={`${item.label}: ${projection.guardrailCounts[index].failures} of ${projection.guardrailCounts[index].eligible} products ${index === 3 ? 'with estimated cover' : 'with sales'}`}
                      aria-pressed={guardrail === index}
                      onClick={() => {
                        setGuardrail(guardrail === index ? undefined : index);
                        setView('Current view');
                        setPage(0);
                        void clearSelection();
                      }}
                    >
                      {item.short}
                      <strong className={countClass}>
                        {projection.guardrailCounts[index].failures}
                      </strong>
                    </UiButtonControl>
                  ))}
                </>
              }
            />
          </div>
        ) : (
          <div className="campaign-bulk-host">
            <ActionBar
              label="Selected products"
              count={selected.length}
              selectionLabel={`${selected.length} ${selected.length === 1 ? 'product' : 'products'} selected`}
              positioning={{ mode: 'inline' }}
              onOpenChange={(open) => {
                if (!open) void clearSelection();
              }}
            >
              {actions.map((action) => (
                <UiButtonControl
                  key={action.id}
                  className={`rv-btn${action.variant === 'danger' ? ' rv-btn-danger' : ''}`}
                  disabled={action.disabled}
                  onClick={() => selectionAction(action.id)}
                >
                  {action.label}
                </UiButtonControl>
              ))}
            </ActionBar>
          </div>
        )}
        {createPortal(
          <div className="workbench-toast-host">
            <Toaster toaster={toaster} position="top-center" visibleCount={3} />
          </div>,
          dialog && dialogElement.current
            ? dialogElement.current
            : document.body,
        )}
        <Grid
          ref={grid}
          className="workbench-grid cell-border product-column-lines"
          theme="compact"
          rowSize={51}
          frameSize={2}
          columns={allColumns}
          columnTypes={columnTypes}
          plugins={productPlugins}
          pagination={pagination}
          filter={filterConfig}
          keyedRowSelection={productSelection}
          gridStatusLine={productStatusLine}
          columnDialog={{
            ...productColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={productColumnMenu}
          tooltip={{ showDelayMs: 200, animation: true }}
          stretch={1}
          resize
          style={gridStyle}
          readonly
          hideAttribution
          onPagechange={(event: CustomEvent<{ skip: number }>) =>
            setPage(event.detail.skip)
          }
          onKeyedrowselectionchange={(
            event: CustomEvent<{ keys: unknown[] }>,
          ) =>
            setSelectedIds(
              event.detail.keys.filter(
                (key): key is string => typeof key === 'string',
              ),
            )
          }
        />
        <div className="product-page-info">
          {gridRows.length ? page * pageSize + 1 : 0} -{' '}
          {Math.min((page + 1) * pageSize, gridRows.length)} of{' '}
          {gridRows.length} products
        </div>
        <div className="workbench-field product-page-size">
          <span>Rows per page</span>
          <Dropdown
            className="rv-select"
            source={options(['10', '25', '50'])}
            value={String(pageSize)}
            config={dropdownConfig('Rows per page')}
            onChange={(value) => {
              setPageSize(Number(value));
              setPage(0);
            }}
          />
        </div>
      </div>
      {popoverHost &&
        createPortal(
          <ProductTargets
            rows={rows}
            weeks={weeks}
            targets={targets}
            portalTarget={popoverHost}
            onApply={(value) => {
              setTargets(value);
              setView('Current view');
              popover.current?.close(true);
            }}
            onCancel={() => popover.current?.close(true)}
          />,
          popoverHost,
        )}
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'details'
            ? current?.label
            : dialog === 'edit'
              ? current
                ? 'Edit Product'
                : 'New Product'
              : dialog === 'week'
                ? weekDetails?.label
                : dialog === 'save-view'
                  ? 'Save decision view'
                  : 'Delete record?'
        }
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
        onClose={() => {
          if (!dialogElement.current?.open) setDialog(null);
        }}
      >
        <UiButtonControl
          type="button"
          className="scale-drawer-close"
          style={{ zIndex: 2 }}
          aria-label="Close"
          hidden={dialog !== 'details' && dialog !== 'edit'}
          onClick={() => setDialog(null)}
        >
          ×
        </UiButtonControl>
        {dialog === 'details' && current ? (
          <ProductDetails
            product={{ ...current }}
            weeks={weeks}
            targets={targets}
            onEdit={() => editProduct(current, true)}
            onRemove={() => setDialog('delete')}
            onDecision={decide}
          />
        ) : dialog === 'edit' ? (
          <ProductEditForm
            key={activeId ?? 'new'}
            product={current}
            rows={rows}
            fromView={fromView}
            onSave={save}
            onCancel={() => setDialog(null)}
            onBack={() => setDialog('details')}
          />
        ) : dialog === 'week' && weekDetails ? (
          <>
            <h2>{weekDetails.label}</h2>
            <p className="product-week-name">{weekDetails.product}</p>
            <dl className="product-week-details">
              {weekDetails.items.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Close', onClick: () => setDialog(null) }}
              save={false}
            />
          </>
        ) : dialog === 'save-view' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              saveView();
            }}
          >
            <h2>Save decision view</h2>
            <p>
              Saves the reporting period, selected guardrail and performance
              targets. Search and advanced filters remain separate.
            </p>
            <label className="workbench-field">
              <span>View name</span>
              <UiInput
                value={viewName}
                onChange={(event) => setViewName(event.target.value)}
                aria-label="View name"
                className="rv-control"
                required
              />
            </label>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{ label: 'Save' }}
            />
          </form>
        ) : dialog === 'delete' && current ? (
          <>
            <h2>Delete record?</h2>
            <p>{current.label}</p>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label: 'Delete',
                className: 'rv-btn-danger',
                onClick: remove,
              }}
            />
          </>
        ) : null}
      </dialog>
    </section>
  );
}
