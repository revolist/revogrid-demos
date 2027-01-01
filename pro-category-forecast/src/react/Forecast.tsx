import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import { editNewForecastLine } from '../forecast-new-line-editor';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../composables/demo-dropdown';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import {
  PopoverController,
  TooltipController,
} from '@revolist/ui/core/popover-controller';
import { RevoGrid } from '@revolist/react-datagrid';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import filterIcon from '../../../composables/filter-icon.svg?raw';
import { applyDemoChartColors } from '../../../composables/demo-colors';
import {
  departments,
  initialLines,
  months,
  newLine,
  type Department,
} from '../forecast-data';
import { createColumns, forecastText, signed } from '../forecast-columns';
import {
  forecastPlugins,
  forecastColumnTypes,
  forecastTooltip,
  forecastColumnDialog,
  forecastColumnMenu,
} from '../forecast-config';
import { projectForecast } from '../forecast-projection';
import { mountForecastAlignment } from '../forecast-alignment';
import { renderSummary, releaseSummary } from '../forecast-summary';
import { orderedForecastLines } from '../forecast-detail';
import {
  saveForecastLine,
  removeForecastLine,
  type ForecastDraft,
} from '../forecast-editor';
import { ForecastLineForm } from './ForecastLineForm';
import { ForecastLineDetails } from './ForecastLineDetails';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../composables/demo-palette.scss';
import '../../../composables/clickup-theme.scss';
import '../../../pro-advanced-grids/src/styles/campaign-rich-options.scss';
import '../forecast.scss';

const Grid = RevoGrid as any;
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
type Dialog = 'profile' | 'edit' | 'delete' | 'growth' | null;
export default function Forecast() {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    summary = useRef<HTMLDivElement>(null),
    track = useRef<HTMLDivElement>(null),
    filterButton = useRef<HTMLButtonElement>(null),
    filterPanel = useRef<HTMLDivElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    addButton = useRef<HTMLButtonElement>(null),
    searchHost = useRef<HTMLDivElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    focusReturn = useRef<HTMLElement | null>(null),
    nextId = useRef(0);
  const [lines, setLines] = useState(() => initialLines.slice()),
    [closeMonth, setCloseMonth] = useState(7),
    [query, setQuery] = useState(''),
    [department, setDepartment] = useState(''),
    [status, setStatus] = useState(''),
    [heat, setHeat] = useState('all'),
    [compact, setCompact] = useState(false),
    [revision, setRevision] = useState(0),
    [activeId, setActiveId] = useState<string>(),
    [dialog, setDialog] = useState<Dialog>(null),
    [fromProfile, setFromProfile] = useState(false),
    [group, setGroup] = useState<Department>(),
    [growthDialog, setGrowthDialog] = useState<Department>(),
    [filterOpen, setFilterOpen] = useState(false);
  const [collapsed] = useState(() => new Set<Department>()),
    [growth] = useState(
      () =>
        new Map(departments.map((item) => [item.name, Number(item.growth)])),
    ),
    [savedGrowth] = useState(() => new Map(growth)),
    [bands] = useState(() => new Map<Department | 'all', number>()),
    [toaster] = useState(createToaster),
    [filterPopover] = useState(() => new PopoverController()),
    [addTooltip] = useState(() => new TooltipController());
  const editingRef = useRef<string | undefined>(undefined);
  const growthOriginal = useRef(0),
    growthSaved = useRef(false),
    text = forecastText;
  const refresh = () => setRevision((value) => value + 1);
  const projection = useMemo(
    () =>
      projectForecast({
        lines,
        closeMonth,
        growth,
        savedGrowth,
        collapsed,
        compact,
        query,
        department,
        status,
        totalLabel: text.total,
      }),
    [
      lines,
      closeMonth,
      growth,
      savedGrowth,
      collapsed,
      compact,
      query,
      department,
      status,
      revision,
    ],
  );
  for (const [key, value] of projection.bands) bands.set(key, value);
  const ordered = orderedForecastLines(lines, query, department, status),
    current = lines.find((line) => line.id === activeId),
    currentIndex = ordered.findIndex((line) => line.id === activeId);
  function toggleDepartment(name: Department) {
    if (collapsed.has(name)) collapsed.delete(name);
    else collapsed.add(name);
    refresh();
  }
  function toggleAll() {
    const all = projection.allFolded;
    collapsed.clear();
    if (!all) departments.forEach((item) => collapsed.add(item.name));
    refresh();
  }
  function report(title: string, undo: () => void) {
    toaster.show({
      title,
      tone: 'success',
      action: {
        label: text.undo,
        onClick: () => {
          undo();
          refresh();
        },
      },
    });
  }
  function addGridLine(name: Department) {
    if (editingRef.current) return;
    const info = departments.find((item) => item.name === name)!;
    const line = newLine(`added-${++nextId.current}`, {
      name: text.newLine,
      department: name,
      planner: info.planner,
      status: 'New',
      plan: 0,
    });
    const copy = lines.slice();
    let index = copy.length;
    for (let i = copy.length - 1; i >= 0; i--)
      if (copy[i].department === name) {
        index = i + 1;
        break;
      }
    copy.splice(index, 0, line);
    setLines(copy);
    collapsed.delete(name);
    setQuery('');
    if (department && department !== name) setDepartment('');
    if (status && status !== 'New') setStatus('');
    editingRef.current = line.id;
    refresh();
    requestAnimationFrame(() => {
      const row =
        grid.current?.source.findIndex(
          (item: any) => item.line?.id === line.id,
        ) ?? -1;
      if (row >= 0 && grid.current)
        void editNewForecastLine(grid.current, row, (value, cancel) =>
          finishNewLine(line.id, value, cancel),
        );
    });
  }
  function finishNewLine(id: string, value: string, cancel: boolean) {
    if (editingRef.current !== id) return;
    editingRef.current = undefined;
    if (cancel) setLines((items) => items.filter((item) => item.id !== id));
    else {
      const name = value.trim() || text.newLine;
      setLines((items) =>
        items.map((item) => (item.id === id ? { ...item, name } : item)),
      );
      report(text.created(name), () =>
        setLines((items) => items.filter((item) => item.id !== id)),
      );
    }
  }
  function openLine(id?: string, selectedGroup?: Department, opened = false) {
    setActiveId(id);
    setGroup(selectedGroup);
    setFromProfile(opened);
    setDialog('edit');
  }
  function openGrowth(name: Department) {
    setGrowthDialog(name);
    growthOriginal.current = growth.get(name) ?? 0;
    growthSaved.current = false;
    setDialog('growth');
  }
  const columns = createColumns({
    text,
    closeMonth,
    bands,
    heatByDepartment: heat === 'department',
    compact,
    lineWidth: compact ? 183 : 156,
    toggleAll,
    allCollapsed: () => projection.allFolded,
    toggleDepartment,
    adjust: openGrowth,
    setGrowth: (name, value) => {
      if (growth.get(name) !== value) {
        growth.set(name, value);
        refresh();
      }
    },
    hasGrowthDraft: (name) => growth.get(name) !== savedGrowth.get(name),
    saveGrowth: (name) => {
      savedGrowth.set(name, growth.get(name)!);
      refresh();
    },
    revertGrowth: (name) => {
      growth.set(name, savedGrowth.get(name)!);
      refresh();
    },
    edit: (line) => openLine(line.id),
    open: (line) => {
      setActiveId(line.id);
      setDialog('profile');
    },
    addLine: addGridLine,
  });
  function saveLine(draft: ForecastDraft) {
    const change = saveForecastLine(
      lines,
      draft,
      current?.id ?? `added-${++nextId.current}`,
      current,
    );
    setLines(change.lines);
    collapsed.delete(draft.department);
    report(current ? text.updated(draft.name) : text.created(draft.name), () =>
      setLines((items) => change.undo(items)),
    );
    setDialog(fromProfile && current ? 'profile' : null);
  }
  function deleteLine() {
    if (!current) return;
    const change = removeForecastLine(lines, current);
    if (!change) return;
    setLines(change.lines);
    setDialog(null);
    report(text.deleted(current.name), () =>
      setLines((items) => change.undo(items)),
    );
  }
  function toggleFilter() {
    if (filterPopover.isOpen) filterPopover.close(false);
    else if (root.current && filterPanel.current && filterButton.current) {
      setFilterOpen(true);
      filterPopover.open({
        anchor: filterButton.current,
        content: filterPanel.current,
        appendTo: root.current,
        display: 'grid',
        onClose: () => setFilterOpen(false),
      });
    }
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
      await plugin?.export({ workbookName: 'category-forecast' });
    } catch {
      toaster.show({ title: text.reportError, tone: 'error' });
    }
  }
  useEffect(() => {
    if (!root.current) return;
    applyDemoChartColors(root.current);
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
    if (addButton.current)
      addTooltip.bind(addButton.current, text.add, { delay: 200 });
    let dispose: (() => void) | undefined;
    const connect = () => {
      const instance =
        root.current?.querySelector<HTMLRevoGridElement>('revo-grid');
      if (!instance || !root.current || !summary.current || !track.current)
        return;
      dispose = mountForecastAlignment(
        instance,
        root.current,
        summary.current,
        track.current,
      );
      observer.disconnect();
    };
    const observer = new MutationObserver(connect);
    observer.observe(root.current, { childList: true, subtree: true });
    connect();
    return () => {
      media.removeEventListener('change', resize);
      document.removeEventListener('keydown', shortcut);
      observer.disconnect();
      dispose?.();
      filterPopover.destroy();
      addTooltip.destroy();
      if (track.current) releaseSummary(track.current);
      toaster.dismiss();
    };
  }, []);
  useEffect(() => {
    if (track.current)
      renderSummary(
        track.current,
        projection.totals,
        closeMonth,
        projection.planned,
        text,
      );
    void grid.current?.refresh('all');
  }, [projection]);
  useEffect(() => {
    const node = dialogElement.current;
    if (!node) return;
    if (dialog && !node.open) {
      focusReturn.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      node.showModal();
    } else if (!dialog && node.open) {
      node.close();
      if (focusReturn.current?.isConnected) focusReturn.current.focus();
      focusReturn.current = null;
    }
  }, [dialog]);
  const closeDialog = () => {
    if (dialog === 'growth' && growthDialog && !growthSaved.current) {
      growth.set(growthDialog, growthOriginal.current);
      refresh();
    }
    setDialog(null);
  };
  const periodOptions = months.map((month, index) => ({
    value: String(index),
    label: `${month} ${index < 2 ? 2025 : 2026}`,
  }));
  const departmentOptions = [
    { value: '', label: text.allDepartments },
    ...options(departments.map((item) => item.name)),
  ];
  const statusOptions = [
    { value: '', label: text.allStatuses },
    { value: 'Active', label: text.active },
    { value: 'New', label: text.new },
    { value: 'Exit', label: text.exit },
  ];
  const delta = projection.totals.outlook - projection.savedOutlook;
  return (
    <section ref={root} className="demo-shell forecast" aria-label={text.title}>
      <header className="demo-shell__heading forecast-heading">
        <div>
          <h1>{text.title}</h1>
          <p className="forecast-muted">
            {text.actualTo(months[closeMonth])} •{' '}
            {text.lineCount(projection.matching.length)} •{' '}
            {projection.visibleDepartments.length} departments
          </p>
        </div>
        <div className="forecast-toolbar">
          <div ref={searchHost}>
            <SearchActionBar
              value={query}
              aria-label={text.find}
              placeholder={text.find}
              type="search"
              onValueChange={setQuery}
              actions={
                <>
                  <div className="forecast-filter">
                    <UiButtonControl
                      ref={filterButton}
                      type="button"
                      className="rv-btn forecast-filter__trigger"
                      aria-label={text.filter}
                      title={text.filter}
                      aria-haspopup="dialog"
                      aria-expanded={filterOpen}
                      data-filter-active={String(!!department || !!status)}
                      onClick={toggleFilter}
                      dangerouslySetInnerHTML={{ __html: filterIcon }}
                    />
                  </div>
                  <UiButtonControl
                    ref={columnsButton}
                    className="rv-btn forecast-button forecast-icon"
                    data-icon="columns"
                    aria-label={text.columns}
                    onClick={showColumns}
                  >
                    {text.columns}
                  </UiButtonControl>
                  <UiButtonControl
                    className="rv-btn forecast-button forecast-icon"
                    data-icon="download"
                    aria-label={text.export}
                    onClick={exportGrid}
                  >
                    {text.export}
                  </UiButtonControl>{' '}
                </>
              }
            />
          </div>
        </div>
        <div data-forecast-dropdown>
          <Dropdown
            className="rv-select"
            source={periodOptions}
            value={String(closeMonth)}
            config={config(text.actualPeriod)}
            onChange={(value) => setCloseMonth(Number(value))}
          />
        </div>
        <UiButtonControl
          ref={addButton}
          className="demo-shell__add forecast-button primary rv-btn rv-btn-primary"
          aria-label={text.add}
          onClick={() =>
            addGridLine((department || departments[0].name) as Department)
          }
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div
        ref={filterPanel}
        className="forecast-filter-panel"
        hidden
        role="dialog"
        aria-label={text.filter}
      >
        <div className="forecast-field">
          <span>{text.department}</span>
          <Dropdown
            className="rv-select"
            source={departmentOptions}
            value={department}
            config={config(text.department)}
            onChange={(value) => setDepartment(String(value))}
          />
        </div>
        <div className="forecast-field">
          <span>{text.status}</span>
          <Dropdown
            className="rv-select"
            source={statusOptions}
            value={status}
            config={config(text.status)}
            onChange={(value) => setStatus(String(value))}
          />
        </div>
        <UiButtonControl
          className="forecast-button rv-btn"
          disabled={!projection.visibleDepartments.length}
          onClick={toggleAll}
        >
          {projection.allFolded ? text.expandAll : text.collapseAll}
        </UiButtonControl>
      </div>
      <div className="demo-shell__body">
        <div
          className="forecast-scenario"
          role="group"
          aria-label={text.scenarioImpact}
        >
          <span className="forecast-scenario__item">
            <span>{text.scenarioBaseline}</span>
            <strong>{money.format(projection.savedOutlook)}</strong>
          </span>
          <span className="forecast-scenario__item">
            <span>{text.scenarioRevised}</span>
            <strong>{money.format(projection.totals.outlook)}</strong>
          </span>
          <span className="forecast-scenario__item">
            <span>{text.scenarioChange}</span>
            <strong>
              {delta < 0 ? '−' : '+'}
              {money.format(Math.abs(delta))}
            </strong>
          </span>
          <span className="forecast-scenario__count">
            {text.scenarioLines(projection.affected)}
          </span>
        </div>
        <div ref={summary} className="forecast-summary">
          <div className="forecast-legend">
            <div className="forecast-field">
              <span>Heat by</span>
              <Dropdown
                className="rv-select"
                source={[
                  { value: 'all', label: text.globalHeat },
                  { value: 'department', label: text.departmentHeat },
                ]}
                value={heat}
                config={config(text.heat)}
                onChange={(value) => setHeat(String(value))}
              />
            </div>
            <p className="forecast-muted">{text.heatHint}</p>
          </div>
          <div className="forecast-summary-scroll">
            <div ref={track} className="forecast-summary-track" />
          </div>
        </div>
        {createPortal(
          <div className="forecast-toast-host">
            <Toaster toaster={toaster} position="top-center" />
          </div>,
          dialog && dialogElement.current
            ? dialogElement.current
            : (root.current ?? document.body),
        )}
        <Grid
          ref={grid}
          style={{
            '--revo-grid-header-height': '32px',
            display: projection.matching.length ? undefined : 'none',
          }}
          className="forecast-grid cell-border"
          theme="compact"
          rowSize={36}
          frameSize={2}
          columns={columns}
          columnTypes={forecastColumnTypes}
          source={projection.source}
          pinnedBottomSource={projection.pinnedBottom}
          plugins={forecastPlugins}
          cellMerge={projection.merges}
          tooltip={forecastTooltip}
          columnDialog={forecastColumnDialog(text.columns)}
          dataGridContextMenu={forecastColumnMenu}
          stretch={compact ? 0 : 1}
          canFocus={false}
          disableVirtualX
          readonly
          hideAttribution
        />
        {!projection.matching.length && (
          <p className="forecast-empty">{text.noResults}</p>
        )}
        <dialog
          ref={dialogElement}
          className={`forecast-dialog rv-dialog${dialog === 'profile' || (dialog === 'edit' && fromProfile) ? ' is-profile' : ''}`}
          aria-labelledby="forecast-dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            closeDialog();
          }}
          onClose={() => setDialog(null)}
        >
          {dialog === 'profile' && current ? (
            <ForecastLineDetails
              key={current.id}
              line={current}
              index={currentIndex}
              count={ordered.length}
              closeMonth={closeMonth}
              growth={growth.get(current.department) ?? 0}
              text={text}
              onPrevious={() => setActiveId(ordered[currentIndex - 1].id)}
              onNext={() => setActiveId(ordered[currentIndex + 1].id)}
              onEdit={() => openLine(current.id, undefined, true)}
              onRemove={() => setDialog('delete')}
              onClose={closeDialog}
            />
          ) : dialog === 'edit' ? (
            <ForecastLineForm
              key={activeId ?? 'new'}
              line={current}
              group={group}
              fromProfile={fromProfile}
              text={text}
              onSave={saveLine}
              onCancel={closeDialog}
              onBack={() => setDialog('profile')}
              onRemove={() => setDialog('delete')}
            />
          ) : dialog === 'delete' && current ? (
            <form
              className="rv-dialog__surface"
              onSubmit={(event) => {
                event.preventDefault();
                deleteLine();
              }}
            >
              <h2 id="forecast-dialog-title">{text.deletePrompt}</h2>
              <p>{current.name}</p>
              <DialogActionFooter
                cancel={{ label: text.cancel, onClick: closeDialog }}
                save={{ label: 'Delete' }}
              />
            </form>
          ) : dialog === 'growth' && growthDialog ? (
            <form
              className="rv-dialog__surface"
              onSubmit={(event) => {
                event.preventDefault();
                savedGrowth.set(growthDialog, growth.get(growthDialog)!);
                growthSaved.current = true;
                refresh();
                setDialog(null);
              }}
            >
              <h2 id="forecast-dialog-title">
                {growthDialog} · {text.growth}
              </h2>
              <label className="forecast-field">
                <span>{text.growth}</span>
                <UiInput
                  type="range"
                  className="rv-native-slider"
                  min="-20"
                  max="20"
                  value={growth.get(growthDialog)}
                  onChange={(event) => {
                    growth.set(growthDialog, Number(event.target.value));
                    refresh();
                  }}
                />
              </label>
              <output className="forecast-growth-value">
                {signed.format((growth.get(growthDialog) ?? 0) / 100)}
              </output>
              <DialogActionFooter
                cancel={{ label: text.cancel, onClick: closeDialog }}
                save={{ label: text.save }}
              />
            </form>
          ) : null}
        </dialog>
      </div>
    </section>
  );
}
