import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dropdown, SearchActionBar } from '@revolist/ui/react';
import { badgeClassName } from '@revolist/ui/native';
import { createToaster, mountToaster } from '@revolist/ui/toaster';
import { RevoGrid } from '@revolist/react-datagrid';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import compactIcon from '@fortawesome/fontawesome-free/svgs/solid/bars.svg?raw';
import comfortableIcon from '@fortawesome/fontawesome-free/svgs/solid/table-list.svg?raw';
import { createWorkbenchFormHost } from '../../../shared/workbench-form-host';
import { createBudgetController } from '../budget-controller';
import { mountBudgetSummary } from '../budget-summary';
import { mountBudgetBulk } from '../budget-bulk';
import { createBudgetScheduleType } from '../budget-columns';
import {
  budgetPlugins,
  budgetColumnTypes,
  budgetSelection,
  budgetSelectionColumn,
  budgetColumnDialog,
  budgetColumnMenu,
} from '../budget-config';
import type { BudgetSortKey } from '../budget-sort';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
const filters = [
  ['All', 'All lines'],
  ['Over', 'Over budget'],
  ['Under', 'Within budget'],
  ['Late', 'Late'],
] as const;
const statusOptions = [
  { value: 'All lines', label: 'All' },
  { value: 'Over budget', label: 'Over' },
  { value: 'Within budget', label: 'Under' },
  { value: 'Late', label: 'Late' },
  { value: 'Decision open', label: 'Decision open' },
];
const groupOptions = ['Workstream', 'Vendor'].map((value) => ({
  value,
  label: value,
}));
const columnTypes = {
  ...budgetColumnTypes,
  budgetSchedule: createBudgetScheduleType(),
};
export default function ProjectBudget({
  headerTitle = 'Project Budget Tracker',
  showSummary = true,
}: {
  headerTitle?: string;
  showSummary?: boolean;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    summaryHost = useRef<HTMLDivElement>(null),
    toolbar = useRef<HTMLDivElement>(null),
    bulkHost = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    searchHost = useRef<HTMLDivElement>(null),
    summaryView = useRef<ReturnType<typeof mountBudgetSummary> | undefined>(undefined),
    bulk = useRef<ReturnType<typeof mountBudgetBulk> | undefined>(undefined);
  const [toaster] = useState(createToaster),
    [controller, setController] =
      useState<ReturnType<typeof createBudgetController>>(),
    [revision, setRevision] = useState(0),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('All lines'),
    [groupBy, setGroupBy] = useState('Workstream'),
    [rowSize, setRowSize] = useState(41),
    [compact, setCompact] = useState(false);
  const refresh = () => setRevision((value) => value + 1);
  function report(message: string, undo?: () => void) {
    toaster.show({
      title: message,
      tone: 'success',
      ...(undo
        ? {
            action: {
              label: 'Undo',
              onClick: () => {
                undo();
                refresh();
              },
            },
          }
        : {}),
    });
  }
  const projection = useMemo(
    () => controller?.projection,
    [controller, revision],
  );
  const columns = useMemo(() => {
    const items = controller?.columns ?? [];
    const sized =
      compact && items.length
        ? [{ ...items[0], size: 210 }, ...items.slice(1)]
        : items;
    return [budgetSelectionColumn, ...sized];
  }, [controller, revision, compact]);
  const menu = useMemo(
    () => ({
      ...budgetColumnMenu,
      commandHandlers: {
        ...budgetColumnMenu.commandHandlers,
        ...Object.fromEntries(
          (
            [
              ['column.sortAscending', 1],
              ['column.sortDescending', -1],
              ['column.clearSort', null],
            ] as const
          ).map(([id, direction]) => [
            id,
            async (context: any) => {
              const column = context.column;
              if (!column) return;
              if (
                ['budget', 'actual', 'spent', 'forecast', 'delta'].includes(
                  String(column.prop),
                )
              )
                controller?.setSorting(column.prop as BudgetSortKey, direction);
              else
                await grid.current?.updateColumnSorting(
                  column,
                  direction === 1
                    ? 'asc'
                    : direction === -1
                      ? 'desc'
                      : undefined,
                  false,
                );
            },
          ]),
        ),
      },
    }),
    [controller],
  );
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
  }, []);

  useEffect(() => {
    if (!dialog.current || !summaryHost.current) return;
    const toastHost = document.createElement('div');
    toastHost.className = 'workbench-toast-host';
    root.current?.append(toastHost);
    const toastView = mountToaster(toastHost, {
      toaster,
      position: 'top-center',
      visibleCount: 1,
    });
    const form = createWorkbenchFormHost(dialog.current, (open) => {
        (open ? dialog.current : root.current)?.append(toastHost);
      }),
      instance = createBudgetController({ form: form.form, report }, refresh);
    setController(instance);
    summaryView.current = mountBudgetSummary(
      summaryHost.current,
      showSummary &&
        new URLSearchParams(location.search).get('compactMetrics') !== '0',
    );
    const media = window.matchMedia('(max-width: 650px)'),
      resize = () => setCompact(media.matches);
    resize();
    media.addEventListener('change', resize);
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.isContentEditable ||
        target?.matches('input,textarea,select')
      )
        return;
      event.preventDefault();
      searchHost.current?.querySelector<HTMLInputElement>('input')?.focus();
    };
    document.addEventListener('keydown', shortcut);
    return () => {
      media.removeEventListener('change', resize);
      document.removeEventListener('keydown', shortcut);
      bulk.current?.destroy();
      summaryView.current?.destroy();
      form.destroy();
      toastView.destroy();
      toastHost.remove();
      toaster.dismiss();
    };
  }, []);
  useEffect(() => {
    if (!controller || !root.current) return;
    const connect = () => {
      const instance =
        grid.current ??
        root.current?.querySelector<HTMLRevoGridElement>('revo-grid');
      if (!instance || !toolbar.current || !bulkHost.current) return;
      bulk.current = mountBudgetBulk({
        grid: instance,
        toolbar: toolbar.current,
        bulkHost: bulkHost.current,
        rows: controller.rows,
        getVisible: () => controller.projection.visible,
        refresh,
        report,
      });
      observer.disconnect();
    };
    const observer = new MutationObserver(connect);
    observer.observe(root.current, { childList: true, subtree: true });
    connect();
    return () => observer.disconnect();
  }, [controller]);
  useEffect(() => {
    if (!projection || !controller) return;
    summaryView.current?.update(
      projection.visible,
      projection.summary,
      controller.state.reserve,
    );
    bulk.current?.update();
    void grid.current?.refresh('all');
  }, [projection]);
  async function showColumns() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (columnsButton.current) plugin?.toggle(columnsButton.current);
  }
  async function exportGrid() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'project-budget' });
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--project-budget"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <h1>{headerTitle}</h1>
          <p>Community studio buildout</p>
        </div>
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary"
          aria-label="Add Line"
          onClick={() => controller?.dialogs.edit()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div
        ref={summaryHost}
        style={{ display: showSummary ? undefined : 'none' }}
        className="workbench-stats budget-compact-metrics"
      />
      <div className="demo-shell__body">
        <div ref={toolbar} className="workbench-toolbar">
          <div className="budget-filters">
            {filters.map(([label, value]) => (
              <UiButtonControl
                key={value}
                className="rv-btn"
                data-budget-status={value}
                aria-pressed={filter === value}
                aria-label={`${label}, ${projection?.counts[value] ?? 0} lines`}
                onClick={() => {
                  setFilter(value);
                  controller?.setFilter(value);
                }}
              >
                {label}
                <span
                  aria-hidden="true"
                  className={`${badgeClassName({ variant: 'neutral', shape: 'rounded' })} demo-inline-badge`}
                >
                  {projection?.counts[value] ?? 0}
                </span>
              </UiButtonControl>
            ))}
          </div>
          <Dropdown
            className="rv-select"
            source={groupOptions}
            value={groupBy}
            config={config('Group lines by')}
            onChange={(value) => {
              setGroupBy(String(value));
              controller?.setGroupBy(String(value));
            }}
          />
          <span className="workbench-spacer" />
          <div ref={searchHost}>
            <SearchActionBar
              value={query}
              aria-label="Search"
              placeholder="Line, vendor or person…"
              type="search"
              onValueChange={(value: string) => {
                setQuery(value);
                controller?.setQuery(value);
              }}

              actions={
                <>
                  <Dropdown
                    className="rv-select budget-filter-mobile"
                    source={statusOptions}
                    value={filter}
                    config={config('Budget status')}
                    onChange={(value) => {
                      setFilter(String(value));
                      controller?.setFilter(String(value));
                    }}
                  />
                  <UiButtonControl
                    className="rv-btn budget-density"
                    aria-label="Compact rows"
                    aria-pressed={rowSize === 41}
                    onClick={() => setRowSize(41)}
                    dangerouslySetInnerHTML={{ __html: compactIcon }}
                  />
                  <UiButtonControl
                    className="rv-btn budget-density"
                    aria-label="Comfortable rows"
                    aria-pressed={rowSize === 54}
                    onClick={() => setRowSize(54)}
                    dangerouslySetInnerHTML={{ __html: comfortableIcon }}
                  />
                  <UiButtonControl
                    ref={columnsButton}
                    className="rv-btn workbench-icon"
                    data-icon="columns"
                    aria-label="Columns"
                    onClick={showColumns}
                  >
                    Columns
                  </UiButtonControl>
                  <UiButtonControl
                    className="rv-btn workbench-icon"
                    data-icon="download"
                    aria-label="Export XLSX"
                    onClick={exportGrid}
                  >
                    Export XLSX
                  </UiButtonControl>
                </>
              }
            />
          </div>
        </div>
        <div ref={bulkHost} className="campaign-bulk-host" hidden />
        {projection && (
          <Grid
            ref={grid}
            className="workbench-grid cell-border"
            theme="compact"
            rowSize={rowSize}
            frameSize={2}
            columns={columns}
            source={projection.grouped}
            pinnedBottomSource={
              projection.grouped.length
                ? [{ label: 'Total', total: true, ...projection.summary }]
                : []
            }
            plugins={budgetPlugins}
            tree={projection.tree}
            columnTypes={columnTypes}
            keyedRowSelection={budgetSelection}
            columnDialog={budgetColumnDialog}
            dataGridContextMenu={menu}
            readonly
            hideAttribution
            style={{ '--revo-grid-header-height': '32px' }}
          />
        )}
      </div>
      <dialog
        ref={dialog}
        className="workbench-dialog scale-drawer"
        aria-labelledby="workbench-dialog-title"
      />
    </section>
  );
}
