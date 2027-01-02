import { ButtonControl as UiButtonControl, Input as UiInput } from '@revolist/ui/react-control';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarNavigator,
  DialogActionFooter,
  Dropdown,
  MultiSelect,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { diffInCalendarDays, type ISODateString } from '@revolist/ui/dates';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { fixedDate } from '../../../shared/workbench-values';
import {
  facilitySites,
  facilityVisits,
  facilityTechnicians,
} from '../data/facility-fixtures';
import {
  services,
  effectiveStatus,
  type Kitchen,
  type Status,
  type Visit,
} from '../visit-model';
import {
  projectVisits,
  serviceLabels,
  visitStatuses,
} from '../visit-projection';
import { createVisitColumns } from '../visit-columns';
import { visitPage } from '../visit-paging';
import {
  visitDate,
  visitDateLabel,
  visitWeekday,
  visitStatusOptions,
} from '../visit-display';
import {
  visitPlugins,
  visitSelectionColumn,
  visitKeyedSelection,
  visitColumnDialog,
  visitColumnMenu,
  visitTooltip,
} from '../visit-config';
import { addVisitActivities, type VisitActivity } from '../visit-activity';
import {
  bookDueVisits,
  confirmScheduledVisits,
  removeVisitSites,
  removeScheduledVisit,
  saveVisitBooking,
  updateScheduledVisit,
  updateVisitSite,
} from '../visit-actions';
import type { VisitPreset } from '../visit-booking-editor';
import { SiteEditForm } from './SiteEditForm';
import { SiteDetails } from './SiteDetails';
import { VisitBookingForm } from './VisitBookingForm';
import { VisitPopover } from './VisitPopover';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/visit-framework.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const Grid = RevoGrid as any;
type Dialog =
  | 'site'
  | 'edit-site'
  | 'booking'
  | 'remove-site'
  | 'remove-sites'
  | 'remove-visit'
  | 'multiple'
  | null;
export default function VisitPlanner({
  headerTitle = 'Visit Planner',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null),
    grid = useRef<HTMLRevoGridElement>(null),
    columnsButton = useRef<HTMLButtonElement>(null),
    dialogElement = useRef<HTMLDialogElement>(null),
    returnFocus = useRef<HTMLElement | null>(null),
    popover = useRef<GridPopoverPlugin | undefined>(undefined),
    observer = useRef<ResizeObserver | undefined>(undefined),
    nextId = useRef(facilitySites.length);
  const [sites] = useState(() => structuredClone(facilitySites)),
    [visits] = useState(() => structuredClone(facilityVisits)),
    [activities] = useState<VisitActivity[]>([]),
    [revision, setRevision] = useState(0),
    [firstDay, setFirstDay] = useState(0),
    [service, setService] = useState('All Services'),
    [statuses, setStatuses] = useState<Status[]>([]),
    [query, setQuery] = useState(''),
    [page, setPage] = useState(0),
    [pageSize, setPageSize] = useState(10),
    [selectedIds, setSelectedIds] = useState<number[]>([]),
    [compact, setCompact] = useState(false),
    [dark, setDark] = useState(false),
    [activeId, setActiveId] = useState<number>(),
    [dialog, setDialog] = useState<Dialog>(null),
    [fromView, setFromView] = useState(false),
    [preset, setPreset] = useState<VisitPreset>(),
    [editingVisit, setEditingVisit] = useState<Visit>(),
    [activeVisit, setActiveVisit] = useState<Visit>(),
    [popoverHost, setPopoverHost] = useState<HTMLElement>(),
    [multipleVisits, setMultipleVisits] = useState<Visit[]>([]),
    [multipleAnchor, setMultipleAnchor] = useState<HTMLElement>(),
    [toaster] = useState(createToaster);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const allRows = useMemo(
    () =>
      projectVisits(
        sites,
        visits,
        firstDay,
        query.trim().toLowerCase(),
        service,
        new Set(statuses),
        false,
      ),
    [sites, visits, firstDay, query, service, statuses, revision],
  );
  const rows = useMemo(
    () =>
      statuses.length
        ? allRows.filter((row) =>
            row.visits.some((visit) => statuses.includes(visit.status)),
          )
        : allRows,
    [allRows, statuses],
  );
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const pagination = useMemo(
    () => ({
      itemsPerPage: pageSize,
      initialPage: page,
      total: rows.length,
      buttonCount: 3,
      pageSizes: false,
      info: true,
      totalInfo: true,
      locales: { items: 'sites' },
      query: false,
      loadData: async (
        skip: number,
        take: number,
        order?: Record<string, 'asc' | 'desc' | undefined>,
      ) => ({
        data: visitPage(rowsRef.current, skip, take, order),
        count: rowsRef.current.length,
      }),
    }),
    [pageSize, page, rows, revision],
  );
  const current = sites.find((site) => site.id === activeId),
    selectedRows = rows.filter((row) => selectedIds.includes(row.id)),
    selectedVisits = selectedRows.flatMap((row) => row.visits),
    selectedDue = selectedVisits.filter((visit) => visit.status === 'Due'),
    selectedAwaiting = selectedVisits.filter(
      (visit) => visit.status === 'Awaiting',
    ),
    due = rows
      .flatMap((row) => row.visits)
      .filter((visit) => visit.status === 'Due');
  const statusOptions = visitStatusOptions.map((option) => ({
    ...option,
    count: allRows
      .flatMap((row) => row.visits)
      .filter((visit) => visit.status === option.value).length,
  }));
  const subtitle = `${visitDateLabel.format(fixedDate(firstDay))} to ${visitDateLabel.format(fixedDate(firstDay + 20))} • ${rows.length} sites`;
  const live = useRef(
    {} as {
      showSite: (site: Kitchen) => void;
      editSite: (site?: Kitchen, opened?: boolean) => void;
      bookVisit: (
        value?: VisitPreset,
        editing?: Visit,
        opened?: boolean,
      ) => void;
      showVisit: (visit: Visit, anchor: HTMLElement) => void;
    },
  );
  const columns = useMemo(
    () => [
      visitSelectionColumn,
      ...createVisitColumns({
        firstDay,
        compact,
        bookVisit: (value) => live.current.bookVisit(value),
        showVisit: (visit, anchor) => live.current.showVisit(visit, anchor),
        showKitchen: (site) => live.current.showSite(site),
        editKitchen: (site) => live.current.editSite(site),
        showMultiple: (items, anchor) => {
          setMultipleVisits(items);
          setMultipleAnchor(anchor);
          setDialog('multiple');
        },
      }),
    ],
    [firstDay, compact],
  );
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
  }, []);

  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 650px)'),
      resize = () => setCompact(viewport.matches);
    resize();
    viewport.addEventListener('change', resize);
    const stopTheme = observeCurrentTheme(setDark);
    return () => {
      viewport.removeEventListener('change', resize);
      stopTheme();
      observer.current?.disconnect();
      popover.current?.close();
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
  async function clearSelected() {
    setSelectedIds([]);
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    plugin?.clear();
  }
  function changeFilter() {
    setPage(0);
    void clearSelected();
  }
  function shift(value: ISODateString) {
    setFirstDay(diffInCalendarDays(visitDate(0), value));
    void clearSelected();
  }
  function showSite(site: Kitchen) {
    setActiveId(site.id);
    setDialog('site');
  }
  function editSite(site?: Kitchen, opened = false) {
    setActiveId(site?.id);
    setFromView(opened);
    setDialog('edit-site');
  }
  function bookVisit(value?: VisitPreset, editing?: Visit, opened = false) {
    setPreset(value);
    setEditingVisit(editing);
    setFromView(opened);
    if (value) setActiveId(value.kitchen.id);
    setDialog('booking');
  }
  function report(message: string, undo?: () => void) {
    toaster.show({
      title: message,
      tone: message.includes('could not') ? 'error' : 'success',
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
  function saveSite(draft: Kitchen) {
    if (current) {
      const change = updateVisitSite(current, draft, visits, activities);
      refresh();
      report(change.message, change.undo);
      setDialog(fromView ? 'site' : null);
    } else {
      nextId.current++;
      sites.push(draft);
      const undoActivity = addVisitActivities(activities, [
        { kitchen: draft.id, title: 'Site added', detail: '' },
      ]);
      setPage(0);
      setActiveId(draft.id);
      setDialog('site');
      refresh();
      report(`Site added. ${draft.label}`, () => {
        const index = sites.indexOf(draft);
        if (index >= 0) sites.splice(index, 1);
        undoActivity();
      });
    }
  }
  function removeSites(ids: number[]) {
    const result = removeVisitSites(new Set(ids), sites, visits);
    setDialog(null);
    void clearSelected();
    refresh();
    report(
      ids.length === 1
        ? `Site removed. ${result.removedKitchens[0]?.kitchen.label} left the plan with ${result.removedVisits.length} visits.`
        : `${result.removedKitchens.length} ${result.removedKitchens.length === 1 ? 'site' : 'sites'} removed.`,
      result.undo,
    );
  }
  function saveBooking(draft: Visit) {
    const change = saveVisitBooking(
      draft,
      sites,
      visits,
      activities,
      editingVisit,
    );
    refresh();
    report(change.message, change.undo);
    setDialog(fromView ? 'site' : null);
  }
  function bookDue(dueVisits: Visit[]) {
    if (!dueVisits.length) return;
    const change = bookDueVisits(
      dueVisits,
      sites,
      visits,
      facilityTechnicians,
      activities,
    );
    refresh();
    report(change.message, change.undo);
  }
  function confirmSelected() {
    const pending = selectedAwaiting.map(
      (visit) => (visit as Visit & { original?: Visit }).original ?? visit,
    );
    if (!pending.length) return;
    const undo = confirmScheduledVisits(pending, activities);
    refresh();
    report(
      `${pending.length} ${pending.length === 1 ? 'visit' : 'visits'} confirmed.`,
      undo,
    );
  }
  async function showVisit(visit: Visit, anchor: HTMLElement) {
    const selected =
      visits.find(
        (item) =>
          item.kitchen === visit.kitchen &&
          item.day === visit.day &&
          item.service === visit.service,
      ) ?? visit;
    setActiveVisit(selected);
    popover.current = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof GridPopoverPlugin,
    );
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (!popover.current || !anchor.isConnected) return;
    const host = document.createElement('div');
    let frame = 0;
    observer.current?.disconnect();
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => popover.current?.position());
    });
    observer.current = resizeObserver;
    resizeObserver.observe(host);
    setPopoverHost(host);
    popover.current.open(anchor, {
      label: services[visit.service].label,
      content: host,
      positionAnchor: anchor.closest<HTMLElement>('.rgCell') ?? anchor,
      className: 'visit-popover',
      cleanup: () => {
        resizeObserver.disconnect();
        cancelAnimationFrame(frame);
        setPopoverHost((currentHost) =>
          currentHost === host ? undefined : currentHost,
        );
      },
    });
    requestAnimationFrame(() => popover.current?.position());
  }
  live.current = { showSite, editSite, bookVisit, showVisit };
  const visitSite = sites.find((item) => item.id === activeVisit?.kitchen);
  function updateVisit(change: Partial<Visit>, message: string) {
    if (!activeVisit) return;
    const undo = updateScheduledVisit(activeVisit, change, activities);
    popover.current?.close();
    refresh();
    report(message, undo);
  }
  function deleteVisit() {
    if (!activeVisit) return;
    const completed = effectiveStatus(activeVisit) === 'Completed',
      undo = removeScheduledVisit(activeVisit, visits, activities);
    setDialog(null);
    refresh();
    report(completed ? 'Record deleted.' : 'Visit cancelled.', undo);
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
    await plugin?.export({ workbookName: 'service-visits' });
  }
  const renderStatusOption = (option: any, selected: boolean) => (
    <div className="option-content visit-status-multiselect-option">
      <UiInput
        type="checkbox"
        checked={selected}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
      />
      <span>{option.label}</span>
      <span className="visit-status-count rv-badge--neutral rv-badge--pill">
        {option.count}
      </span>
    </div>
  );
  const dialogLabel =
    dialog === 'site'
      ? current?.label
      : dialog === 'edit-site'
        ? current
          ? 'Edit Site'
          : 'Add Site'
        : dialog === 'booking'
          ? editingVisit
            ? 'Edit Visit'
            : 'Book Visit'
          : dialog === 'remove-site'
            ? 'Remove site?'
            : dialog === 'remove-sites'
              ? 'Remove sites?'
              : dialog === 'remove-visit'
                ? activeVisit && effectiveStatus(activeVisit) === 'Completed'
                  ? 'Delete record?'
                  : 'Cancel visit?'
                : 'Visits on this day';
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--service-visits"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>{subtitle}</p>
        </div>
        <div className="visit-navigation">
          <CalendarNavigator
            value={visitDate(firstDay)}
            today={visitDate(0)}
            stepDays={7}
            labels={{
              previous: 'Previous week',
              next: 'Next week',
              today: 'Today',
              calendar: 'Start date',
              dialog: 'Choose start date',
              title: (value: ISODateString) => `Start date: ${value}`,
            }}
            calendar={{
              referenceDate: visitDate(firstDay),
              weekStartsOn: 0,
              showOutsideDays: true,
              fixedWeeks: false,
              enableYearView: false,
              formatWeekday: (value: ISODateString) =>
                visitWeekday.format(new Date(`${value}T00:00:00Z`)).slice(0, 2),
              popup: { className: 'visit-navigator-popup' },
            }}
            onChange={shift}
          />
        </div>
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary primary"
          aria-label="Add Site"
          onClick={() => editSite()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        <div className="workbench-toolbar">
          {!selectedIds.length ? (
            <div className="visit-toolbar-controls">
              <UiButtonControl
                className="rv-btn"
                data-icon="calendar-add"
                onClick={() => bookVisit()}
              >
                Book Visit
              </UiButtonControl>
              <UiButtonControl
                className="rv-btn"
                data-icon="calendar-check"
                disabled={!due.length}
                aria-label={
                  due.length
                    ? `Book all ${due.length} unbooked visits`
                    : 'Book all due visits'
                }
                onClick={() => bookDue(due)}
              >
                Book All
              </UiButtonControl>
              <Dropdown
                className="rv-select"
                source={options([
                  compact ? 'All' : 'All Services',
                  ...serviceLabels,
                ])}
                value={service === 'All Services' && compact ? 'All' : service}
                config={config('Service')}
                onChange={(value) => {
                  setService(value === 'All' ? 'All Services' : String(value));
                  changeFilter();
                }}
              />
              <div className="visit-status-controls">
                <MultiSelect
                  className="visit-status-select"
                  source={statusOptions}
                  renderOption={renderStatusOption}
                  value={statuses}
                  placeholder="Status"
                  config={{
                    ...config('Status'),
                    multiSelect: true,
                    selectedDisplay: 'count',
                  }}
                  onChange={(value) => {
                    setStatuses(
                      (Array.isArray(value) ? value : [value]).filter(
                        (item): item is Status =>
                          typeof item === 'string' &&
                          visitStatuses.includes(item as Status),
                      ),
                    );
                    changeFilter();
                  }}
                />
              </div>

              <div className="workbench-toolbar-spacer" />
              <SearchActionBar
                value={query}
                aria-label="Search sites"
                placeholder="Site, manager or technician…"
                type="search"
                onValueChange={(value: string) => {
                  setQuery(value);
                  changeFilter();
                }}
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
          ) : (
            <div
              className="visit-selection"
              role="region"
              aria-label="Selected sites"
            >
              <div className="visit-selection__summary">
                <strong>
                  {selectedIds.length}{' '}
                  {selectedIds.length === 1 ? 'site' : 'sites'} selected
                </strong>
                <span>
                  {' '}
                  • {selectedAwaiting.length} awaiting • {selectedDue.length}{' '}
                  unbooked
                </span>
              </div>
              <div className="visit-selection__actions">
                <UiButtonControl
                  className="rv-btn"
                  disabled={!selectedAwaiting.length}
                  onClick={confirmSelected}
                >
                  Confirm All
                </UiButtonControl>
                <UiButtonControl
                  className="rv-btn"
                  disabled={!selectedDue.length}
                  onClick={() => bookDue(selectedDue)}
                >
                  Book All
                </UiButtonControl>
                <UiButtonControl
                  className="rv-btn visit-selection__remove"
                  onClick={() => setDialog('remove-sites')}
                >
                  Remove
                </UiButtonControl>
                <UiButtonControl className="rv-btn" onClick={clearSelected}>
                  Clear
                </UiButtonControl>
              </div>
            </div>
          )}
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
          rowSize={51}
          frameSize={2}
          columns={columns}
          plugins={visitPlugins}
          pagination={pagination}
          keyedRowSelection={visitKeyedSelection}
          columnDialog={{
            ...visitColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={visitColumnMenu}
          tooltip={visitTooltip}
          stretch={1}
          style={{ '--revo-grid-header-height': '52px' }}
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
                (key): key is number => typeof key === 'number',
              ),
            )
          }
        />
        <div className="product-page-info">
          {rows.length ? page * pageSize + 1 : 0} -{' '}
          {Math.min((page + 1) * pageSize, rows.length)} of {rows.length} sites
        </div>
        <div className="workbench-field product-page-size">
          <span>Rows per page</span>
          <Dropdown
            className="rv-select"
            source={options(['10', '25', '50'])}
            value={String(pageSize)}
            config={config('Rows per page')}
            onChange={(value) => {
              setPageSize(Number(value));
              setPage(0);
            }}
          />
        </div>
      </div>
      {popoverHost &&
        activeVisit &&
        visitSite &&
        createPortal(
          <VisitPopover
            site={visitSite}
            visit={activeVisit}
            visits={visits}
            onClose={() => popover.current?.close()}
            onView={() => {
              popover.current?.close();
              showSite(visitSite);
            }}
            onEdit={() => {
              popover.current?.close();
              bookVisit(undefined, activeVisit);
            }}
            onRemove={() => {
              popover.current?.close();
              setDialog('remove-visit');
            }}
            onUpdate={updateVisit}
            onPosition={() => popover.current?.position()}
          />,
          popoverHost,
        )}
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={dialogLabel}
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
      >
        {(dialog === 'site' ||
          dialog === 'edit-site' ||
          dialog === 'booking') && (
          <UiButtonControl
            type="button"
            className="visit-book-close"
            aria-label="Close"
            onClick={() => setDialog(null)}
          >
            ×
          </UiButtonControl>
        )}
        {dialog === 'site' && current && (
          <SiteDetails
            site={current}
            visits={visits}
            activities={activities}
            compact={compact}
            onEdit={() => editSite(current, true)}
            onRemove={() => setDialog('remove-site')}
            onBook={(value) => bookVisit(value, undefined, true)}
            onShowVisit={showVisit}
          />
        )}
        {dialog === 'edit-site' && (
          <SiteEditForm
            key={activeId ?? 'new'}
            site={current}
            sites={sites}
            nextId={nextId.current}
            onSave={saveSite}
            onCancel={() => setDialog(null)}
            onRemove={() => setDialog('remove-site')}
          />
        )}
        {dialog === 'booking' && (
          <VisitBookingForm
            sites={sites}
            visits={visits}
            preset={preset}
            editing={editingVisit}
            fromView={fromView}
            onSave={saveBooking}
            onCancel={() => setDialog(null)}
            onBack={() => setDialog('site')}
          />
        )}
        {dialog === 'remove-site' && current && (
          <>
            <h2>Remove site?</h2>
            <p>
              {current.label} and its{' '}
              {visits.filter((item) => item.kitchen === current.id).length}{' '}
              visits will leave the plan.
            </p>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label: 'Remove Site',
                onClick: () => removeSites([current.id]),
              }}
            />
          </>
        )}
        {dialog === 'remove-sites' && (
          <>
            <h2>Remove sites?</h2>
            <p>
              {selectedIds.length} {selectedIds.length === 1 ? 'site' : 'sites'}{' '}
              and{' '}
              {
                visits.filter((item) => selectedIds.includes(item.kitchen))
                  .length
              }{' '}
              visits will leave the plan.
            </p>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label: 'Remove Sites',
                onClick: () => removeSites(selectedIds),
              }}
            />
          </>
        )}
        {dialog === 'remove-visit' && activeVisit && (
          <>
            <h2>
              {effectiveStatus(activeVisit) === 'Completed'
                ? 'Delete record?'
                : 'Cancel visit?'}
            </h2>
            <p>
              {services[activeVisit.service].label} at {visitSite?.label}
            </p>
            <DialogActionFooter
              className="workbench-actions"
              cancel={{ label: 'Cancel', onClick: () => setDialog(null) }}
              save={{
                label:
                  effectiveStatus(activeVisit) === 'Completed'
                    ? 'Delete Record'
                    : 'Cancel Visit',
                onClick: deleteVisit,
              }}
            />
          </>
        )}
        {dialog === 'multiple' && (
          <>
            <h2>Visits on this day</h2>
            {multipleVisits.map((item, index) => (
              <UiButtonControl
                key={index}
                className="rv-btn"
                onClick={() => {
                  setDialog(null);
                  if (multipleAnchor)
                    void showVisit(
                      (item as Visit & { original?: Visit }).original ?? item,
                      multipleAnchor,
                    );
                }}
              >
                {services[item.service].label} · {item.status}
              </UiButtonControl>
            ))}
          </>
        )}
      </dialog>
    </section>
  );
}
