import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  ActionBar,
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import {
  AdvanceFilterPlugin,
  ExportExcelPlugin,
  KeyedRowSelectionPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import pauseIcon from '@fortawesome/fontawesome-free/svgs/solid/pause.svg?raw';
import downloadIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import trashIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { compactMoney } from '../../../shared/workbench-values';
import {
  campaignSummaryTiles,
  campaignSummaryTone,
  exportCampaignSelection,
} from '../campaign-presentation';
import { createCampaigns, type Campaign } from '../data/campaign-fixtures';
import { createCampaignColumns } from '../campaign-columns';
import {
  campaignPlugins,
  campaignSelection,
  campaignSelectionColumn,
  campaignColumnTypes,
  campaignColumnMenu,
  campaignColumnDialog,
  createCampaignFilter,
} from '../campaign-config';
import {
  projectCampaigns,
  toGridRow,
  type CampaignDraft,
} from '../campaign-model';
import { campaignPage } from '../campaign-paging';
import { CampaignDetails } from './CampaignDetails';
import { CampaignEditForm } from './CampaignEditForm';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '@fortawesome/fontawesome-free/css/fontawesome.css';
import '@fortawesome/fontawesome-free/css/brands.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
const budgetOptions = ['All budgets', '90% or more', 'Below 90%'].map(
  (value) => ({ value, label: value }),
);
export default function CampaignPerformance({
  headerTitle = 'Ads Analytics',
  showSummary = true,
}: {
  headerTitle?: string;
  showSummary?: boolean;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    filterButton = useRef<HTMLButtonElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const [configurator, setConfigurator] = useState<HTMLElement | null>(null),
    [toaster] = useState(() => createToaster()),
    [popover] = useState(() => new PopoverController());
  const editor = useRef<FilterAstEditorHandle | undefined>(undefined),
    filterPlugin = useRef<AdvanceFilterPlugin | undefined>(undefined),
    filterVersion = useRef(0),
    nextId = useRef(1);
  const [rows] = useState(() =>
    createCampaigns().sort((a, b) => b.spend - a.spend),
  );
  const [revision, setRevision] = useState(0),
    [query, setQuery] = useState(''),
    [pacing, setPacing] = useState('All budgets'),
    [below, setBelow] = useState(false),
    [page, setPage] = useState(0),
    [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<FilterAst>(),
    [dark, setDark] = useState(false),
    [compact, setCompact] = useState(false),
    [dialog, setDialog] = useState<'details' | 'edit' | 'delete' | null>(null),
    [activeId, setActiveId] = useState<string>(),
    [fromView, setFromView] = useState(false);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  const showCampaign = useCallback((row: Campaign) => {
    setActiveId(row.id);
    setDialog('details');
  }, []);
  const columns = useMemo(
    () => createCampaignColumns(rows, showCampaign),
    [rows, showCampaign],
  );
  const gridColumns = useMemo(
    () => [
      campaignSelectionColumn,
      ...(compact
        ? [{ ...columns[0], size: 160 }, ...columns.slice(1)]
        : columns),
    ],
    [columns, compact],
  );
  const filterConfig = useMemo(() => createCampaignFilter(rows), [rows]);
  const projection = useMemo(() => {
    const compiled =
      filter && filterPlugin.current
        ? compileFilterAst(filter, {
            columns: columns as ColumnRegular[],
            operators: filterPlugin.current.filterFunctionsIndexedByType,
          })
        : undefined;
    return projectCampaigns({
      rows,
      query,
      pacing,
      belowTargetOnly: below,
      matchesGridFilter: (row) => !compiled || compiled.matches(toGridRow(row)),
    });
  }, [rows, query, pacing, below, filter, columns, revision]);
  const gridRows = useMemo(
    () =>
      projection.filtered.map((row) =>
        toGridRow({
          ...row,
          trend: [...row.trend],
          dailySpend: [...row.dailySpend],
        }),
      ),
    [projection],
  );
  const gridRowsRef = useRef(gridRows);
  gridRowsRef.current = gridRows;
  const pagination = useMemo(
    () => ({
      itemsPerPage: 10,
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
        data: campaignPage(gridRowsRef.current, skip, take, order),
        count: gridRowsRef.current.length,
      }),
    }),
    [gridRows, page],
  );
  const current = rows.find((row) => row.id === activeId),
    selected = rows.filter((row) => selectedIds.includes(row.id));
  const summary = useMemo(
    () => campaignSummaryTiles(projection.summary, projection.filtered.length),
    [projection],
  );
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const stop = observeCurrentTheme(setDark),
      viewport = window.matchMedia('(max-width: 650px)'),
      resize = () => setCompact(viewport.matches);
    resize();
    viewport.addEventListener('change', resize);
    return () => {
      filterVersion.current++;
      popover.destroy();
      editor.current?.destroy();
      stop();
      viewport.removeEventListener('change', resize);
      toaster.dismiss();
    };
  }, [popover, toaster]);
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
  async function clearSelection() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    await plugin?.clear();
    setSelectedIds([]);
  }
  function save(draft: CampaignDraft) {
    const row = rows.find((item) => item.id === activeId);
    if (row) {
      const previous = structuredClone(row);
      Object.assign(row, draft);
      refresh();
      toaster.show({
        title: 'Campaign saved.',
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () => {
            Object.assign(row, previous);
            refresh();
          },
        },
      });
      setDialog(fromView ? 'details' : null);
    } else {
      const created: Campaign = {
        ...draft,
        id: `cmp_new_${nextId.current++}`,
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        trialStarts: 0,
        previousSpend: 0,
        previousConversions: 0,
        revenue: 0,
        buyers: 0,
        trend: Array(30).fill(0),
        dailySpend: Array(30).fill(0),
        activeFrom: 30,
        activeTo: 29,
      };
      rows.push(created);
      setPage(0);
      setActiveId(created.id);
      setDialog('details');
      refresh();
      toaster.show({
        title: 'Campaign created.',
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () => {
            const index = rows.indexOf(created);
            if (index >= 0) rows.splice(index, 1);
            refresh();
          },
        },
      });
    }
  }
  function pause() {
    if (!current) return;
    const row = current,
      previous = row.status;
    row.status = previous === 'Paused' ? 'Live' : 'Paused';
    refresh();
    toaster.show({
      title: `${row.label} ${row.status === 'Paused' ? 'paused' : 'resumed'}.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          row.status = previous;
          refresh();
        },
      },
    });
  }
  function remove() {
    const index = rows.findIndex((row) => row.id === activeId);
    if (index < 0) return;
    const [row] = rows.splice(index, 1);
    setDialog(null);
    refresh();
    toaster.show({
      title: 'Campaign deleted',
      description: row.label,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          rows.splice(Math.min(index, rows.length), 0, row);
          refresh();
        },
      },
    });
  }
  function selectionAction(action: string) {
    if (action === 'clear') {
      void clearSelection();
      return;
    }
    if (action === 'export') {
      exportCampaignSelection(selected);
      return;
    }
    if (action === 'pause') {
      const changed = selected
        .filter((row) => row.status !== 'Paused' && row.status !== 'Ended')
        .map((row) => ({ row, status: row.status }));
      changed.forEach(({ row }) => (row.status = 'Paused'));
      void clearSelection();
      refresh();
      toaster.show({
        title: `${changed.length} campaigns paused.`,
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () => {
            changed.forEach(({ row, status }) => (row.status = status));
            refresh();
          },
        },
      });
    }
    if (action === 'delete') {
      const removed = rows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) => selectedIds.includes(row.id));
      for (let i = rows.length - 1; i >= 0; i--)
        if (selectedIds.includes(rows[i].id)) rows.splice(i, 1);
      void clearSelection();
      refresh();
      toaster.show({
        title: removed.length === 1 ? 'Campaign deleted' : 'Campaigns deleted',
        description:
          removed.length === 1
            ? removed[0].row.label
            : `${removed.length} campaigns removed.`,
        tone: 'success',
        action: {
          label: 'Undo',
          onClick: () => {
            removed.forEach(({ row, index }) =>
              rows.splice(Math.min(index, rows.length), 0, row),
            );
            refresh();
          },
        },
      });
    }
  }
  async function openFilters() {
    if (popover.isOpen) {
      popover.close();
      return;
    }
    const plugins = await grid.current?.getPlugins();
    filterPlugin.current = plugins?.find(
      (plugin) => plugin instanceof AdvanceFilterPlugin,
    );
    if (!filterPlugin.current || !filterButton.current) return;
    const host = document.createElement('div');
    host.className = 'campaign-ast-filter';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', 'Campaign filters');
    document.body.append(host);
    popover.open({
      anchor: filterButton.current,
      content: host,
      onClose: () => {
        editor.current?.destroy();
        editor.current = undefined;
        host.remove();
      },
    });
    editor.current = filterPlugin.current.mountFilterAstEditor(host, {
      currentProp: 'status',
      config: { presentation: { status: { preview: false } } },
      onCancel: () => popover.close(),
    });
  }
  const filterChanged = useCallback(
    (event: Event) => {
      const detail = (
        event as CustomEvent<{ filterAst?: FilterAst; origin?: string }>
      ).detail;
      setFilter(detail.filterAst);
      if (detail.origin === 'ui') queueMicrotask(() => popover.close());
      setPage(0);
      const version = ++filterVersion.current;
      if (!filterPlugin.current)
        void grid.current?.getPlugins().then((plugins) => {
          if (version === filterVersion.current) {
            filterPlugin.current = plugins.find(
              (plugin) => plugin instanceof AdvanceFilterPlugin,
            );
            refresh();
          }
        });
    },
    [popover, refresh],
  );
  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    element.addEventListener('filterastchange', filterChanged);
    return () => element.removeEventListener('filterastchange', filterChanged);
  }, [configurator, filterChanged]);
  async function exportGrid() {
    try {
      const plugin = (await grid.current?.getPlugins())?.find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'campaign-performance' });
    } catch {
      toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
  const actions = [
    {
      id: 'pause',
      label: 'Pause',
      icon: pauseIcon,
      disabled: !selected.some(
        (row) => row.status !== 'Paused' && row.status !== 'Ended',
      ),
    },
    { id: 'export', label: 'Export', icon: downloadIcon },
    {
      id: 'delete',
      label: 'Delete',
      icon: trashIcon,
      variant: 'danger' as const,
    },
    { id: 'clear', label: 'Clear' },
  ];
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--campaign-performance"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>
            {projection.filtered.length} campaigns • {projection.summary.live}{' '}
            live in view • Sep 6 to Oct 5
          </p>
        </div>
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary primary"
          aria-label="New Campaign"
          data-icon="plus"
          onClick={() => {
            setActiveId(undefined);
            setFromView(false);
            setDialog('edit');
          }}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        {showSummary && (
          <div className="workbench-stats">
            {summary.map(([label, value, description], index) => (
              <div key={label} className="workbench-stat">
                <span>{label}</span>
                <strong>{value}</strong>
                <small
                  className={campaignSummaryTone(projection.summary, index)}
                >
                  {description}
                </small>
              </div>
            ))}
          </div>
        )}
        {!selected.length ? (
          <div className="workbench-toolbar">
            <Dropdown
              className="rv-select"
              source={budgetOptions}
              value={pacing}
              config={dropdownConfig('Budget used')}
              onChange={(value) => {
                setPacing(String(value));
                setPage(0);
                void clearSelection();
              }}
            />
            <SearchActionBar
              value={query}
              aria-label="Search campaigns"
              placeholder="Search campaigns"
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
                    {filter ? 'Filter (active)' : 'Filter'}
                  </UiButtonControl>
                  <UiButtonControl
                    className="rv-btn"
                    aria-pressed={below}
                    onClick={() => {
                      setBelow((value) => !value);
                      setPage(0);
                      void clearSelection();
                    }}
                  >
                    Below target {projection.belowCount}
                  </UiButtonControl>
                  <UiButtonControl
                    className="rv-btn workbench-icon"
                    aria-label="Export"
                    data-icon="download"
                    onClick={exportGrid}
                  >
                    Export
                  </UiButtonControl>
                </>
              }
            />
            <span className="workbench-toolbar-spacer" />
          </div>
        ) : (
          <div className="campaign-bulk-host">
            <ActionBar
              label="Selected campaigns"
              count={selected.length}
              selectionLabel={`${selected.length} selected  •  ${compactMoney(selected.reduce((sum, row) => sum + row.spend, 0))} spend`}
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
                  {action.icon && (
                    <span
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: action.icon }}
                    />
                  )}{' '}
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
        <div className="campaign-grid-shell">
          {configurator && (
            <Grid
              ref={grid}
              className="workbench-grid cell-border"
              theme="compact"
              rowSize={51}
              frameSize={2}
              columns={gridColumns}
              columnTypes={campaignColumnTypes}
              plugins={campaignPlugins}
              gridConfigurator={{
                mountTo: configurator,
                miniMode: true,
                areas: ['filters'],
                theme: dark ? 'dark' : 'light',
              }}
              pagination={pagination}
              filter={filterConfig}
              keyedRowSelection={campaignSelection}
              columnDialog={{
                ...campaignColumnDialog,
                theme: dark ? 'dark' : 'light',
              }}
              dataGridContextMenu={campaignColumnMenu}
              stretch={1}
              resize
              style={{ '--revo-grid-header-height': '32px' }}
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
          )}
          <aside ref={setConfigurator} className="campaign-configurator-host" />
        </div>
      </div>
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'details'
            ? current?.label
            : dialog === 'edit'
              ? current
                ? 'Edit Campaign'
                : 'New Campaign'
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
          <CampaignDetails
            row={{ ...current }}
            onEdit={() => {
              setFromView(true);
              setDialog('edit');
            }}
            onPause={pause}
            onRemove={() => setDialog('delete')}
          />
        ) : dialog === 'edit' ? (
          <CampaignEditForm
            key={activeId ?? 'new'}
            row={current}
            rows={rows}
            fromView={fromView}
            onSave={save}
            onCancel={() => setDialog(null)}
            onBack={() => setDialog('details')}
          />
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
