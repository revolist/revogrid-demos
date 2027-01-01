import { ButtonControl as UiButtonControl } from '@revolist/ui/react-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  ActionBar,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/react';
import { createToaster } from '@revolist/ui/toaster';
import { parseIsoDate } from '@revolist/ui/dates';
import {
  ColumnDialogPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { initialJobs, crewMembers, type Job } from '../data/job-schedule-data';
import { makeJobScheduleColumns } from '../job-schedule-columns';
import {
  jobSchedulePlugins,
  jobScheduleKeyedSelection,
  jobScheduleTooltip,
  jobScheduleColumnDialog,
  jobScheduleColumnMenu,
  jobSchedulePageSize,
  jobSchedulePagination,
  jobScheduleSelectionColumn,
  jobTypes,
  jobStatuses,
} from '../job-schedule-config';
import {
  crewLoad,
  filterJobs,
  planJobDays,
  scheduleDayText,
  selectedFutureHours,
  canSlideJobs,
  type JobDraft,
  type ScheduleChange,
} from '../job-schedule-model';
import { JobScheduleReactEditForm } from './JobScheduleReactEditForm';
import { JobScheduleReactSlideForm } from './JobScheduleReactSlideForm';
import { JobScheduleReactDetails } from './JobScheduleReactDetails';
import {
  JobScheduleReactDayPopover,
  JobScheduleReactMenu,
  type JobMenuAction,
} from './JobScheduleReactPopover';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/job-schedule-framework.scss';

const Grid = RevoGrid as any;
const typeOptions = ['All Types', ...jobTypes].map((value) => ({
  value,
  label: value,
}));
const statusOptions = ['All Jobs', ...jobStatuses].map((value) => ({
  value,
  label: value,
}));
type Dialog = 'details' | 'crew' | 'edit' | 'slide' | null;
type Popover = { host: HTMLElement; kind: 'day' | 'menu' } | null;

export default function JobSchedule({
  headerTitle = 'Crew Timesheets',
}: {
  headerTitle?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const grid = useRef<HTMLRevoGridElement>(null);
  const columnsButton = useRef<HTMLButtonElement>(null);
  const dialogElement = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const popoverPlugin = useRef<GridPopoverPlugin | undefined>(undefined);
  const popoverRequest = useRef(0);
  const menuAnchor = useRef<HTMLElement | undefined>(undefined);
  const [toaster] = useState(() => createToaster());
  const [dark, setDark] = useState(false);
  const [jobs, setJobs] = useState<Job[]>(() => structuredClone(initialJobs));
  const [firstDay, setFirstDay] = useState(7);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All Types');
  const [status, setStatus] = useState('All Jobs');
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [activeId, setActiveId] = useState<number>();
  const [activeDay, setActiveDay] = useState(0);
  const [slideIds, setSlideIds] = useState<number[]>([]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [popover, setPopover] = useState<Popover>(null);
  const activeJob = jobs.find((job) => job.id === activeId);
  const filtered = useMemo(
    () => filterJobs(jobs, type, status, query.trim().toLowerCase()),
    [jobs, type, status, query],
  );
  const visible = useMemo(
    () =>
      filtered
        .slice(page * jobSchedulePageSize, (page + 1) * jobSchedulePageSize)
        .map((job) => ({ ...job, days: structuredClone(job.days) })),
    [filtered, page],
  );
  const selected = jobs.filter((job) => selectedIds.includes(job.id));
  const slideJobs = jobs.filter((job) => slideIds.includes(job.id));
  useEffect(() => {
    if (root.current) applyDemoChartColors(root.current);
    return observeCurrentTheme(setDark);
  }, []);
  useEffect(() => {
    setPage(0);
  }, [query, type, status]);
  useEffect(() => {
    setPage((value) =>
      Math.min(
        value,
        Math.max(0, Math.ceil(filtered.length / jobSchedulePageSize) - 1),
      ),
    );
  }, [filtered.length]);
  useEffect(() => {
    const el = dialogElement.current;
    if (!el) return;
    if (dialog && !el.open) {
      returnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      el.showModal();
    }
    if (!dialog && el.open) {
      el.close();
      if (returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [dialog]);
  useEffect(
    () => () => {
      popoverRequest.current++;
      popoverPlugin.current?.close();
      toaster.dismiss();
      if (dialogElement.current?.open) dialogElement.current.close();
    },
    [toaster],
  );
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    const pageChange = (event: Event) =>
      setPage((event as CustomEvent).detail.skip);
    const selectionChange = (event: Event) =>
      setSelectedIds(
        (event as CustomEvent).detail.keys.filter(
          (key: unknown) => typeof key === 'number',
        ),
      );
    el.addEventListener('pagechange', pageChange);
    el.addEventListener('keyedrowselectionchange', selectionChange);
    return () => {
      el.removeEventListener('pagechange', pageChange);
      el.removeEventListener('keyedrowselectionchange', selectionChange);
    };
  }, []);
  const closePopover = useCallback((restoreFocus = false) => {
    popoverRequest.current++;
    popoverPlugin.current?.close(restoreFocus);
  }, []);
  const openPopover = useCallback(
    async (anchor: HTMLElement, kind: 'day' | 'menu', label: string) => {
      const request = ++popoverRequest.current;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const plugin = (await grid.current?.getPlugins())?.find(
        (item) => item instanceof GridPopoverPlugin,
      );
      if (request !== popoverRequest.current || !plugin || !anchor.isConnected)
        return;
      plugin.close();
      const host = document.createElement('div');
      popoverPlugin.current = plugin;
      setPopover({ host, kind });
      plugin.open(anchor, {
        label,
        content: host,
        align: kind === 'menu' ? 'end' : 'start',
        className:
          kind === 'menu'
            ? 'job-schedule__menu-shell'
            : 'job-schedule__popover-shell',
        cleanup: () =>
          setPopover((current) => (current?.host === host ? null : current)),
      });
    },
    [],
  );
  const openDay = useCallback(
    (job: Job, day: number, anchor: HTMLElement) => {
      setActiveId(job.id);
      setActiveDay(day);
      void openPopover(anchor, 'day', `Crew day for ${job.label}`);
    },
    [openPopover],
  );
  const openMenu = useCallback(
    (job: Job, anchor: HTMLElement) => {
      setActiveId(job.id);
      menuAnchor.current = anchor;
      void openPopover(anchor, 'menu', `Job menu for ${job.label}`);
    },
    [openPopover],
  );
  const showJob = useCallback(
    (job: Job) => {
      setActiveId(job.id);
      closePopover();
      setDialog('details');
    },
    [closePopover],
  );
  const columns = useMemo(
    () => [
      jobScheduleSelectionColumn,
      ...makeJobScheduleColumns(firstDay, {
        openDay,
        openJobMenu: openMenu,
        showCrewLoad: () => setDialog('crew'),
        showJob,
      }),
    ],
    [firstDay, openDay, openMenu, showJob],
  );
  async function clearSelection() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof KeyedRowSelectionPlugin,
    );
    plugin?.clear();
    setSelectedIds([]);
  }
  function notice(title: string, action?: () => void) {
    toaster.show({
      title,
      tone: 'success',
      ...(action ? { action: { label: 'Undo', onClick: action } } : {}),
    });
  }
  function editJob(job?: Job) {
    closePopover();
    setActiveId(job?.id);
    setDialog('edit');
  }
  function saveJob(values: JobDraft) {
    if (
      !values.event.trim() ||
      !values.street.trim() ||
      (!activeJob && !values.town.trim())
    )
      return;
    const editing = !!activeJob;
    const job: Job = activeJob
      ? { ...activeJob, days: { ...activeJob.days } }
      : {
          id: Math.max(-1, ...jobs.map((item) => item.id)) + 1,
          label: '',
          type: values.type,
          status: 'Not Started',
          lead: '',
          street: '',
          finish: '',
          due: '',
          days: {},
        };
    Object.assign(job, {
      label: `${values.event.trim()} ${values.type}`,
      type: values.type,
      lead: values.lead,
      street: values.street,
      phone: values.phone.trim(),
      town: values.town.trim(),
    });
    if (values.due) {
      job.dueDate = values.due;
      job.due = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(parseIsoDate(values.due));
    } else if (job.dueDate) {
      job.dueDate = undefined;
      job.due = job.finish;
    }
    if (!editing)
      Object.assign(job, planJobDays(job.type, values.start, values.due));
    setJobs((current) =>
      editing
        ? current.map((item) => (item.id === job.id ? job : item))
        : [...current, job],
    );
    setDialog(null);
    notice(editing ? 'Job updated.' : 'Job added.');
  }
  function saveDay(hours: number, remove = false) {
    if (
      !activeJob ||
      (!remove && (!Number.isFinite(hours) || hours < 1 || hours > 24))
    )
      return;
    setJobs((current) =>
      current.map((job) => {
        if (job.id !== activeJob.id) return job;
        const days = { ...job.days };
        if (remove) delete days[activeDay];
        else
          days[activeDay] = {
            ...days[activeDay],
            kind:
              days[activeDay]?.kind ?? (activeDay < 15 ? 'done' : 'planned'),
            hours,
          };
        return { ...job, days };
      }),
    );
    closePopover();
  }
  function startSlide(items: Job[]) {
    closePopover();
    setSlideIds(items.map((item) => item.id));
    setDialog('slide');
  }
  function applySlide(changes: ScheduleChange[]) {
    const previous = changes.map(({ job }) => ({
      id: job.id,
      days: structuredClone(job.days),
      finish: job.finish,
    }));
    setJobs((current) =>
      current.map((job) => {
        const change = changes.find((item) => item.job.id === job.id);
        return change
          ? {
              ...job,
              days: Object.fromEntries(change.next),
              finish: change.finish,
            }
          : job;
      }),
    );
    void clearSelection();
    setDialog(null);
    notice(
      `${changes.length} ${changes.length === 1 ? 'job' : 'jobs'} rescheduled.`,
      () =>
        setJobs((current) =>
          current.map((job) => {
            const old = previous.find((item) => item.id === job.id);
            return old ? { ...job, days: old.days, finish: old.finish } : job;
          }),
        ),
    );
  }
  function deleteJobs(items: Job[]) {
    closePopover();
    const ids = new Set(items.map((item) => item.id));
    const removed = jobs.flatMap((job, index) =>
      ids.has(job.id) ? [{ job, index }] : [],
    );
    setJobs((current) => current.filter((job) => !ids.has(job.id)));
    void clearSelection();
    setDialog(null);
    notice(
      `${removed.length} ${removed.length === 1 ? 'job' : 'jobs'} deleted.`,
      () =>
        setJobs((current) => {
          const restored = [...current];
          for (const { job, index } of removed)
            restored.splice(Math.min(index, restored.length), 0, job);
          return restored;
        }),
    );
  }
  function toggleStatus(job: Job) {
    closePopover();
    const previous = job.status;
    setJobs((current) =>
      current.map((item) =>
        item.id === job.id
          ? { ...item, status: previous === 'On Hold' ? 'On Track' : 'On Hold' }
          : item,
      ),
    );
    setDialog(null);
    notice('Job status updated.', () =>
      setJobs((current) =>
        current.map((item) =>
          item.id === job.id ? { ...item, status: previous } : item,
        ),
      ),
    );
  }
  function menuAction(action: JobMenuAction) {
    if (!activeJob) return;
    if (action === 'day' && menuAnchor.current)
      openDay(activeJob, firstDay + 8, menuAnchor.current);
    else if (action === 'slide') startSlide([activeJob]);
    else if (action === 'status') toggleStatus(activeJob);
    else if (action === 'view') showJob(activeJob);
    else if (action === 'edit') editJob(activeJob);
    else if (action === 'delete') deleteJobs([activeJob]);
  }
  async function showColumns() {
    const plugin = (await grid.current?.getPlugins())?.find(
      (item) => item instanceof ColumnDialogPlugin,
    );
    if (columnsButton.current) plugin?.toggle(columnsButton.current);
  }
  return (
    <section
      ref={root}
      className="demo-shell workbench workbench--job-schedule"
    >
      <header className="demo-shell__heading workbench-heading">
        <div>
          <div className="workbench-header-title-row">
            <h1>{headerTitle}</h1>
          </div>
          <p>
            {scheduleDayText(firstDay)} to {scheduleDayText(firstDay + 25)} ·{' '}
            {filtered.length} jobs · {crewMembers.length} crew members
          </p>
        </div>
        <UiButtonControl
          className="demo-shell__add rv-btn rv-btn-primary"
          aria-label="Add Job"
          onClick={() => editJob()}
          dangerouslySetInnerHTML={{ __html: plusIcon }}
        />
      </header>
      <div className="demo-shell__body">
        {!selected.length ? (
          <div className="workbench-toolbar">
            <div className="job-toolbar-select">
              <Dropdown
                className="rv-select"
                source={typeOptions}
                value={type}
                config={dropdownConfig('Job type')}
                onChange={(value) =>
                  typeof value === 'string' && setType(value)
                }
              />
            </div>
            <div className="job-toolbar-select">
              <Dropdown
                className="rv-select"
                source={statusOptions}
                value={status}
                config={dropdownConfig('Show jobs')}
                onChange={(value) =>
                  typeof value === 'string' && setStatus(value)
                }
              />
            </div>
            <div
              className="job-schedule__weeks"
              role="group"
              aria-label="Weeks"
            >
              <UiButtonControl
                className="rv-btn"
                aria-label="Earlier week"
                onClick={() => setFirstDay((day) => day - 7)}
              >
                ‹
              </UiButtonControl>
              <UiButtonControl
                className="rv-btn"
                disabled={firstDay === 7}
                onClick={() => setFirstDay(7)}
              >
                Today
              </UiButtonControl>
              <UiButtonControl
                className="rv-btn"
                aria-label="Later week"
                onClick={() => setFirstDay((day) => day + 7)}
              >
                ›
              </UiButtonControl>
            </div>
            <div className="workbench-toolbar-spacer" />
            <SearchActionBar
              value={query}
              aria-label="Event, venue or crew…"
              placeholder="Event, venue or crew…"
              type="search"
              onValueChange={setQuery}
              actions={
                <>
                  <UiButtonControl
                    ref={columnsButton}
                    className="rv-btn workbench-icon"
                    aria-label="Columns"
                    data-icon="columns"
                    onClick={() => void showColumns()}
                  >
                    Columns
                  </UiButtonControl>{' '}
                </>
              }
            />
          </div>
        ) : (
          <ActionBar
            label="Selected jobs"
            count={selected.length}
            selectionLabel={`${selected.length} ${selected.length === 1 ? 'job' : 'jobs'} selected  •  ${selectedFutureHours(selected)}h of crew time ahead`}
            positioning={{ mode: 'inline' }}
            onOpenChange={(open) => {
              if (!open) void clearSelection();
            }}
          >
            <UiButtonControl
              className="rv-btn"
              disabled={!canSlideJobs(selected)}
              onClick={() => startSlide(selected)}
            >
              Slide
            </UiButtonControl>
            <UiButtonControl
              className="rv-btn rv-btn-danger"
              onClick={() => deleteJobs(selected)}
            >
              Delete
            </UiButtonControl>
            <UiButtonControl className="rv-btn" onClick={() => void clearSelection()}>
              Clear
            </UiButtonControl>
          </ActionBar>
        )}
        <Toaster toaster={toaster} position="top-center" visibleCount={3} />
        <Grid
          ref={grid}
          className="workbench-grid cell-border"
          theme="compact"
          rowSize={50}
          frameSize={2}
          columns={columns}
          source={visible}
          pinnedTopSource={[crewLoad(jobs, crewMembers.length, firstDay)]}
          plugins={jobSchedulePlugins}
          pagination={jobSchedulePagination(filtered.length, page)}
          keyedRowSelection={jobScheduleKeyedSelection}
          tooltip={jobScheduleTooltip}
          columnDialog={{
            ...jobScheduleColumnDialog,
            theme: dark ? 'dark' : 'light',
          }}
          dataGridContextMenu={jobScheduleColumnMenu}
          stretch={1}
          style={{ '--revo-grid-header-height': '41px' }}
          readonly
          hideAttribution
        />
      </div>
      {popover &&
        activeJob &&
        createPortal(
          popover.kind === 'day' ? (
            <JobScheduleReactDayPopover
              key={`${activeJob.id}-${activeDay}`}
              job={activeJob}
              day={activeDay}
              onSave={saveDay}
              onRemove={() => saveDay(0, true)}
            />
          ) : (
            <JobScheduleReactMenu
              job={activeJob}
              onAction={menuAction}
              onClose={() => closePopover(true)}
            />
          ),
          popover.host,
        )}
      <dialog
        ref={dialogElement}
        className="workbench-dialog job-native-dialog"
        aria-label={
          dialog === 'edit'
            ? activeJob
              ? 'Edit Job'
              : 'Add Job'
            : dialog === 'slide'
              ? 'Slide Schedule'
              : dialog === 'crew'
                ? 'Crew Load'
                : activeJob?.label
        }
        onCancel={(event) => {
          event.preventDefault();
          setDialog(null);
        }}
        onClose={() => setDialog(null)}
      >
        {(dialog === 'details' || dialog === 'crew') && (
          <JobScheduleReactDetails
            job={dialog === 'details' ? activeJob : undefined}
            jobs={jobs}
            firstDay={firstDay}
            onEdit={editJob}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog === 'edit' && (
          <JobScheduleReactEditForm
            job={activeJob}
            onSave={saveJob}
            onCancel={() => setDialog(null)}
          />
        )}
        {dialog === 'slide' && (
          <JobScheduleReactSlideForm
            jobs={jobs}
            selected={slideJobs}
            onApply={applySlide}
            onCancel={() => setDialog(null)}
          />
        )}
      </dialog>
    </section>
  );
}
