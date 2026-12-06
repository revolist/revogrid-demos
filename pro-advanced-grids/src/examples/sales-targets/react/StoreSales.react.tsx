import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  SegmentedSwitch,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { compactMoney } from '../../../shared/workbench-values';
import {
  months,
  regions,
  createStores,
  storeStanding,
  filterStores,
  projectStoreRows,
  summarizeStores,
  type Region,
  type Store,
} from '../sales-model';
import { createSalesColumns } from '../sales-columns';
import { createSalesLegend } from '../sales-legend';
import {
  installSalesHeader,
  salesPlugins,
  salesColumnTypes,
  salesColumnDialog,
  salesColumnMenu,
} from '../sales-config';
import {
  createStore,
  storeDraftValues,
  type StoreDraft,
} from '../sales-editor';
import { StoreDetails } from './StoreDetails';
import { StoreEditForm } from './StoreEditForm';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
const monthOptions = months.map((label, index) => ({
  value: `${label} ${index < 2 ? 2025 : 2026}`,
  label: `${label} ${index < 2 ? 2025 : 2026}`,
}));
const sortOptions = [
  'Region order',
  'Store name',
  'Monthly sales',
  'Monthly attainment',
].map((value) => ({ value, label: value }));
export default function StoreSales({
  headerTitle = 'Store Sales vs. Targets',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    legend = useRef<HTMLSpanElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const [rows] = useState(createStores),
    [month, setMonth] = useState(10),
    [query, setQuery] = useState(''),
    [status, setStatus] = useState('Behind'),
    [sort, setSort] = useState('Region order'),
    [regionValue, setRegionValue] = useState('Jump to region'),
    [revision, setRevision] = useState(0),
    [compact, setCompact] = useState(false),
    [dark, setDark] = useState(false),
    [dialog, setDialog] = useState<'details' | 'edit' | 'delete' | null>(null),
    [activeId, setActiveId] = useState<string>(),
    [fromView, setFromView] = useState(false),
    [toaster] = useState(createToaster);
  const folded = useRef(new Set<Region>()),
    monthRef = useRef(month);
  monthRef.current = month;
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const toggleAll = useCallback(() => {
    if (folded.current.size === regions.length) folded.current.clear();
    else regions.forEach((region) => folded.current.add(region));
    refresh();
  }, [refresh]);
  const showStore = useCallback((store: Store) => {
    setActiveId(store.id);
    setDialog('details');
  }, []);
  const editStore = useCallback((store?: Store, opened = false) => {
    setActiveId(store?.id);
    setFromView(opened);
    setDialog('edit');
  }, []);
  const { columns, compactColumns } = useMemo(
    () =>
      createSalesColumns({
        getMonth: () => monthRef.current,
        folded: folded.current,
        toggleAll,
        refresh,
        showStore,
        edit: (row) => editStore(row),
      }),
    [toggleAll, refresh, showStore, editStore],
  );
  const filtered = useMemo(
    () => filterStores(rows, query, month, status),
    [rows, query, month, status, revision],
  );
  const projection = useMemo(
    () => projectStoreRows(filtered.list, month, sort, folded.current),
    [filtered, month, sort, revision],
  );
  const summary = useMemo(
    () => summarizeStores(filtered.list, month),
    [filtered, month],
  );
  const current = rows.find((row) => row.id === activeId),
    peers = [...filtered.list];
  if (current && !peers.includes(current)) peers.push(current);
  const peerIndex = peers.findIndex((row) => row.id === activeId);
  const statusOptions = ['Behind', 'Close', 'On target', 'No comparison'].map(
    (value) => ({
      value,
      label: `${value === 'On target' ? 'On Target' : value}  ${filtered.matching.filter((row) => storeStanding(row, month) === value).length}`,
      buttonAttributes: { 'data-status': value },
    }),
  );
  const subtitle = `${months[month]} ${month < 2 ? 2025 : 2026} closed • ${filtered.list.length} co-op stores${compact ? '' : ` • ${summary.regionCount} regions`}`;
  const shortfall = summary.largestShortfall
    ? `Largest gap: ${summary.largestShortfall.label} (−${compactMoney(summary.largestShortfall.gap)})`
    : 'No sales shortfall in view';
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    const scale = createSalesLegend(document);
    legend.current?.append(scale);
    const viewport = window.matchMedia('(max-width: 650px)'),
      resize = () => setCompact(viewport.matches);
    resize();
    viewport.addEventListener('change', resize);
    const stopTheme = observeCurrentTheme(setDark);
    const stopHeader = grid.current
      ? installSalesHeader(grid.current, () => monthRef.current)
      : undefined;
    return () => {
      scale.remove();
      stopHeader?.();
      stopTheme();
      viewport.removeEventListener('change', resize);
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
  function report(title: string, undo: () => void) {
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
  }
  function save(draft: StoreDraft) {
    if (current) {
      const previous = structuredClone(current);
      Object.assign(current, storeDraftValues(draft, current));
      folded.current.delete(current.region);
      refresh();
      report('Store saved.', () => Object.assign(current, previous));
      setDialog(fromView ? 'details' : null);
    } else {
      const created = createStore(draft, rows);
      rows.push(created);
      folded.current.delete(created.region);
      setActiveId(created.id);
      setDialog('details');
      refresh();
      report('Store created.', () => {
        const index = rows.indexOf(created);
        if (index >= 0) rows.splice(index, 1);
      });
    }
  }
  function remove() {
    if (!current) return;
    const index = rows.indexOf(current);
    rows.splice(index, 1);
    setDialog(null);
    refresh();
    report(`${current.label} deleted.`, () =>
      rows.splice(Math.min(index, rows.length), 0, current),
    );
  }
  function navigate(value: unknown) {
    if (typeof value !== 'string' || !regions.includes(value as Region)) return;
    setRegionValue(value);
    folded.current.delete(value as Region);
    refresh();
    requestAnimationFrame(() => {
      const index = projectStoreRows(
        filtered.list,
        month,
        sort,
        folded.current,
      ).data.findIndex((row) => row.regionLabel === value);
      if (index >= 0) void grid.current?.scrollToRow(index);
    });
  }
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
    await plugin?.export({ workbookName: 'sales-to-target' });
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--sales-to-target"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>{subtitle}</p>
        </div>
        <Dropdown
          className="rv-select"
          source={monthOptions}
          value={monthOptions[month].value}
          config={config('Reporting month')}
          onChange={(value) => {
            if (typeof value === 'string')
              setMonth(monthOptions.findIndex((item) => item.value === value));
          }}
        />
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary primary"
          aria-label="Add Store"
          data-icon="plus"
          onClick={() => editStore()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        <div className="workbench-toolbar">
          <div
            className="sales-status-tools"
            onClickCapture={(event) => {
              const button = (
                event.target as Element
              ).closest<HTMLButtonElement>('button[data-status]');
              if (button?.dataset.status === status) {
                event.stopPropagation();
                setStatus('All stores');
              }
            }}
          >
            <SegmentedSwitch
              value={status}
              options={statusOptions}
              role="group"
              ariaLabel="Store attainment"
              onChange={(value) => {
                if (typeof value === 'string')
                  setStatus(value === status ? 'All stores' : value);
              }}
            />
            <span>{shortfall}</span>
            <div className="sales-legend">
              <span>% to target</span>
              <span>Behind</span>
              <span ref={legend} />
              <span>Ahead</span>
            </div>
          </div>
          <Dropdown
            className="rv-select"
            source={sortOptions}
            value={sort}
            config={config('Sort stores')}
            onChange={(value) => {
              if (typeof value === 'string') setSort(value);
            }}
          />
          <UiButtonControl className="rv-btn" onClick={toggleAll}>
            {folded.current.size === regions.length
              ? 'Expand regions'
              : 'Collapse regions'}
          </UiButtonControl>
          <Dropdown
            className="rv-select"
            source={summary.navigation}
            value={regionValue}
            config={config('Jump to region')}
            onChange={navigate}
          />
          <div className="workbench-toolbar-spacer" />
          <SearchActionBar
            value={query}
            aria-label="Search stores"
            placeholder="Search stores"
            type="search"
            onValueChange={(value: string) => setQuery(value)}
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
        </div>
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
          className="workbench-grid cell-border"
          theme="compact"
          rowSize={36}
          frameSize={2}
          columns={compact ? compactColumns : columns}
          columnTypes={salesColumnTypes}
          source={projection.data}
          pinnedBottomSource={filtered.list.length ? [projection.grand] : []}
          plugins={salesPlugins}
          cellMerge={compact ? [] : projection.ranges}
          columnDialog={{
            ...salesColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={salesColumnMenu}
          style={{ '--revo-grid-header-height': '40px' }}
          readonly
          hideAttribution
        />
      </div>
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'details'
            ? current?.label
            : dialog === 'edit'
              ? current
                ? 'Edit Store'
                : 'New Store'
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
          aria-label="Close"
          hidden={dialog !== 'details' && dialog !== 'edit'}
          onClick={() => setDialog(null)}
        >
          ×
        </UiButtonControl>
        {dialog === 'details' && current ? (
          <StoreDetails
            key={current.id}
            store={current}
            month={month}
            index={peerIndex}
            count={peers.length}
            onPrevious={() => showStore(peers[peerIndex - 1])}
            onNext={() => showStore(peers[peerIndex + 1])}
            onEdit={() => editStore(current, true)}
            onRemove={() => setDialog('delete')}
          />
        ) : dialog === 'edit' ? (
          <StoreEditForm
            key={activeId ?? 'new'}
            store={current}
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
