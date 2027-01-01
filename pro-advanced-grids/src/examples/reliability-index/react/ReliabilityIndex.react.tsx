import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  SegmentedSwitch,
  Tabs,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  RowChartHoverPlugin,
  createCategoryRowHoverLink,
} from '@revolist/revogrid-pro';
import type { createLollipopChart } from '@revolist/charts/lollipop';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  initialSlos,
  projectReliability,
  type Slo,
  type SloDraft,
  type ViewRow,
  type ReliabilitySort,
} from '../reliability-model';
import { createReliabilityColumns } from '../reliability-columns';
import {
  reliabilityPlugins,
  reliabilityColumnTypes,
  reliabilityColumnDialog,
  reliabilityColumnMenu,
  reliabilityTabCountClass,
  reliabilityScopes,
  reliabilityTeams,
  reliabilityWindows,
} from '../reliability-config';
import { ReliabilityChart } from './ReliabilityChart';
import { ReliabilityDetails } from './ReliabilityDetails';
import { ReliabilityEditForm } from './ReliabilityEditForm';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
type Chart = Awaited<ReturnType<typeof createLollipopChart>>;
const dropdown = (ariaLabel: string, values: readonly string[]) => ({
  source: values.map((value) => ({ value, label: value })),
  config: { ariaLabel, topLayer: true, nativeTabNavigation: true },
});
const scopes = dropdown('Measure at objective', reliabilityScopes);
const teams = dropdown('Team', ['All teams', ...reliabilityTeams]);
const windows = reliabilityWindows.map((value) => ({ value, label: value }));
const tabCountClass =
  reliabilityTabCountClass;
export default function ReliabilityIndex({
  headerTitle = 'Service Health',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null),
    activeChart = useRef<Chart | undefined>(undefined);
  const [toaster] = useState(() => createToaster());
  const [data, setData] = useState<Slo[]>(() => structuredClone(initialSlos));
  const [scope, setScope] = useState('Own objective'),
    [team, setTeam] = useState('All teams'),
    [windowValue, setWindowValue] = useState('Own'),
    [query, setQuery] = useState('');
  const [tab, setTab] = useState<'All' | ViewRow['status']>('All');
  const [sorting, setSorting] = useState<{
    sort: ReliabilitySort;
    ascending: boolean;
  }>({ sort: 'triage', ascending: true });
  const [selectedId, setSelectedId] = useState(''),
    [activeId, setActiveId] = useState<string>();
  const [dialog, setDialog] = useState<'details' | 'edit' | 'delete' | null>(
      null,
    ),
    [dark, setDark] = useState(false);
  const projection = useMemo(
    () =>
      projectReliability({
        data,
        scope,
        team,
        windowValue,
        query: query.trim().toLowerCase(),
        tab,
        ...sorting,
      }),
    [data, scope, team, windowValue, query, tab, sorting],
  );
  const visible = useMemo(
    () => projection.visible.map((row) => ({ ...row, trend: [...row.trend] })),
    [projection],
  );
  const activeRow = projection.all.find((row) => row.id === activeId);
  const tabs = (['All', 'Exhausted', 'At Risk', 'Healthy'] as const).map(
    (name) => ({
      value: name,
      label: name,
      count:
        name === 'All'
          ? projection.all.length
          : projection.all.filter((row) => row.status === name).length,
    }),
  );
  const hoverLink = useMemo(
    () =>
      createCategoryRowHoverLink({
        getChart: () => activeChart.current,
        getRowPlugin: async () =>
          (await grid.current?.getPlugins())?.find(
            (plugin) => plugin instanceof RowChartHoverPlugin,
          ),
        highlightChartOnChartHover: true,
      }),
    [],
  );
  const rowHover = useMemo(
    () => ({ key: 'id', onHover: hoverLink.onRowHover }),
    [hoverLink],
  );
  const chartReady = useCallback((chart?: Chart) => {
    activeChart.current = chart;
  }, []);
  const showDetails = useCallback((row: ViewRow) => {
    setSelectedId(row.id);
    setActiveId(row.id);
    setDialog('details');
  }, []);
  const measurement = useRef({ scope, windowValue });
  measurement.current = { scope, windowValue };
  const columns = useMemo(
    () =>
      createReliabilityColumns({
        getMeasurement: () => measurement.current,
        sortBy: (key) =>
          setSorting((current) =>
            current.sort === key
              ? { sort: key, ascending: !current.ascending }
              : { sort: key, ascending: true },
          ),
        showDetails,
      }),
    [showDetails],
  );
  useEffect(() => {
    hoverLink.reset();
    setSelectedId((current) =>
      visible.some((row) => row.id === current)
        ? current
        : (visible[0]?.id ?? ''),
    );
  }, [visible, hoverLink]);
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const stop = observeCurrentTheme(setDark);
    return () => {
      stop();
      hoverLink.destroy();
      toaster.dismiss();
    };
  }, [hoverLink, toaster]);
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
  function save(draft: SloDraft) {
    if (
      !draft.name.trim() ||
      !draft.service.trim() ||
      !Number.isFinite(draft.objective) ||
      draft.objective < 90 ||
      draft.objective >= 100
    )
      return;
    const active = data.find((item) => item.id === activeId),
      values = {
        ...draft,
        name: draft.name.trim(),
        service: draft.service.trim(),
      };
    const row: Slo = active
      ? { ...active, ...values }
      : {
          ...values,
          id: `slo-${Date.now()}`,
          budget: 100,
          days: 0,
          alert: 'Quiet',
          kind: 'Availability',
          trend: Array(30).fill(100),
        };
    setData(
      active
        ? data.map((item) => (item.id === active.id ? row : item))
        : [...data, row],
    );
    setDialog(null);
    toaster.show({
      title: active ? 'SLO updated.' : 'SLO created.',
      tone: 'success',
    });
  }
  function remove() {
    const index = data.findIndex((item) => item.id === activeId);
    if (index < 0) return;
    const row = data[index];
    setData((current) => current.filter((item) => item.id !== row.id));
    setDialog(null);
    toaster.show({
      title: `${row.name} deleted.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          setData((current) => {
            const next = [...current];
            next.splice(Math.min(index, next.length), 0, row);
            return next;
          }),
      },
    });
  }
  async function showColumns() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (columnsButton.current) plugin?.toggle(columnsButton.current);
  }
  async function exportGrid() {
    try {
      const plugin = (await grid.current?.getPlugins())?.find(
        (item) => item instanceof ExportExcelPlugin,
      );
      await plugin?.export({ workbookName: 'reliability-index' });
    } catch {
      toaster.show({
        title: 'The workbook could not be exported.',
        tone: 'error',
      });
    }
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--reliability-index"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>
            {projection.all.length} SLOs •{' '}
            {projection.all.filter((row) => row.status === 'Exhausted').length}{' '}
            exhausted •{' '}
            {projection.all.filter((row) => row.alert === 'Paging').length}{' '}
            paging
          </p>
        </div>
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary"
          aria-label="New SLO"
          onClick={() => {
            setActiveId(undefined);
            setDialog('edit');
          }}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="workbench-summary">
        <Tabs
          className="reliability-tabs rv-tabs--underline"
          countClassName={tabCountClass}
          options={tabs}
          value={tab}
          ariaLabel="Reliability status"
          onChange={(value) => setTab(value as typeof tab)}
        />
      </div>
      <div className="demo-shell__body">
        <div className="workbench-toolbar">
          <SearchActionBar
            value={query}
            aria-label="Search SLOs"
            placeholder="Search SLOs"
            type="search"
            onValueChange={setQuery}
            actions={
              <>
                <UiButtonControl
                  ref={columnsButton}
                  className="rv-btn workbench-icon"
                  onClick={showColumns}
                  aria-label="Columns"
                  data-icon="columns"
                >
                  Columns
                </UiButtonControl>
                <UiButtonControl
                  className="rv-btn workbench-icon"
                  onClick={exportGrid}
                  aria-label="Export XLSX"
                  data-icon="download"
                >
                  Export XLSX
                </UiButtonControl>{' '}
              </>
            }
          />
          <div className="workbench-toolbar-spacer" />
          <Dropdown
            className="rv-select"
            {...scopes}
            value={scope}
            onChange={(value) => setScope(String(value))}
          />
          <div className="reliability-windows">
            <SegmentedSwitch
              value={windowValue}
              role="group"
              ariaLabel="Rolling window"
              options={windows}
              onChange={(value) => setWindowValue(String(value))}
            />
          </div>
          <Dropdown
            className="rv-select"
            {...teams}
            value={team}
            onChange={(value) => setTeam(String(value))}
          />
        </div>
        <Toaster toaster={toaster} position="top-center" visibleCount={3} />
        <div className="reliability-grid-shell">
          <Grid
            ref={grid}
            className="workbench-grid cell-border"
            theme="compact"
            rowSize={52}
            frameSize={2}
            columns={columns}
            columnTypes={reliabilityColumnTypes}
            source={visible}
            plugins={reliabilityPlugins}
            rowChartHover={rowHover}
            columnDialog={{
              ...reliabilityColumnDialog,
              theme: dark ? 'dark' : 'light',
            }}
            dataGridContextMenu={reliabilityColumnMenu}
            stretch={0}
            style={{ '--revo-grid-header-height': '32px' }}
            readonly
            hideAttribution
          />
          <ReliabilityChart
            rows={visible}
            selectedId={selectedId}
            onChartReady={chartReady}
            onChartHover={hoverLink.onChartHover}
            onSelect={setSelectedId}
            onDetails={showDetails}
          />
        </div>
      </div>
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'edit'
            ? activeRow
              ? 'Edit SLO'
              : 'New SLO'
            : dialog === 'delete'
              ? 'Delete SLO?'
              : activeRow?.name
        }
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
      >
        {dialog === 'details' && activeRow ? (
          <ReliabilityDetails
            row={activeRow}
            onClose={() => setDialog(null)}
            onEdit={(row) => {
              setActiveId(row.id);
              setDialog('edit');
            }}
            onRemove={() => setDialog('delete')}
          />
        ) : dialog === 'edit' ? (
          <ReliabilityEditForm
            key={activeId ?? 'new'}
            row={activeRow}
            onSave={save}
            onCancel={() => setDialog(null)}
          />
        ) : dialog === 'delete' && activeRow ? (
          <>
            <h2>Delete SLO?</h2>
            <p>Delete {activeRow.name}?</p>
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
