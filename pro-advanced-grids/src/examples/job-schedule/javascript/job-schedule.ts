import { jobTypes, jobStatuses, slideReasons } from '../job-schedule-config';
import { jobScheduleIcons } from '../job-schedule-icons';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Menu,
  MenuItem,
  MenuSeparator,
  NumberStepper,
  StatusBadge,
} from '@revolist/ui/react';
import { mountActionBar } from '@revolist/ui/action-bar';
import { calendarField } from '../../../shared/ui-calendar-field';
import type { ColumnData } from '@revolist/revogrid';
import {
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
import { parseIsoDate } from '@revolist/ui/dates';
import {
  button,
  deleteButton,
  field,
  fixedDate,
  input,
  make,
  select,
  personSelect,
  type Example,
} from '../../../shared/workbench-ui';

import { makeJobScheduleColumns } from '../job-schedule-columns';
import {
  calculateScheduleChanges,
  hasScheduleDoubleBooking,
  scheduleCapacityChanges,
  selectedFutureHours,
  canSlideJobs,
  createJobDraft,
  crewMemberHours,
  filterJobs,
  crewLoad,
  planJobDays,
} from '../job-schedule-model';

import {
  crewMembers,
  initialJobs,
  type Job,
  type JobType,
  type JobStatus,
} from '../data/job-schedule-data';

const dateLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const iso = (day: number) => fixedDate(day).toISOString().slice(0, 10);
const dayText = (day: number) => dateLabel.format(fixedDate(day));

export const jobSchedule: Example = {
  id: 'job-schedule',
  title: 'Crew Timesheets',
  description: 'Crew assignments for community venue events',
  setup(bench) {
    const jobs = structuredClone(initialJobs);
    let firstDay = 7;
    const type = select(
      'Job type',
      ['All Types', ...jobTypes],
      'All Types',
      () => {
        bench.resetPage();
        refresh();
      },
    );
    const status = select(
      'Show jobs',
      ['All Jobs', ...jobStatuses],
      'All Jobs',
      () => {
        bench.resetPage();
        refresh();
      },
    );
    const earlier = button('Earlier week', () => shift(-7));
    const today = button('Today', () => shift(7 - firstDay));
    const later = button('Later week', () => shift(7));
    earlier.classList.add('job-schedule__week-arrow');
    earlier.textContent = '‹';
    earlier.setAttribute('aria-label', 'Earlier week');
    later.classList.add('job-schedule__week-arrow');
    later.textContent = '›';
    later.setAttribute('aria-label', 'Later week');
    const weeks = make('div', '', 'job-schedule__weeks');
    weeks.setAttribute('role', 'group');
    weeks.setAttribute('aria-label', 'Weeks');
    weeks.append(earlier, today, later);
    const add = button('Add Job', () => editJob(), true);
    bench.heading.append(weeks, add);
    bench.toolbar.append(type, status);
    const actionHost = make('div', '', 'campaign-bulk-host job-bulk-host');
    actionHost.hidden = true;
    bench.toolbar.insertAdjacentElement('afterend', actionHost);
    let selectedIds = new Set<number>();
    const selectedJobs = () => jobs.filter((job) => selectedIds.has(job.id));
    const clearSelection = () => {
      void bench.grid
        .getPlugins()
        .then((plugins) =>
          plugins
            .find((plugin) => plugin instanceof KeyedRowSelectionPlugin)
            ?.clear(),
        );
    };
    const actionBar = mountActionBar(actionHost, {
      label: 'Selected jobs',
      count: 0,
      selectionLabel: '',
      positioning: { mode: 'inline' },
    });
    const icon = (paths: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
    function renderSelection() {
      const selected = selectedJobs();
      const active = selected.length > 0;
      actionHost.hidden = !active;
      bench.toolbar.hidden = active;
      const hours = selectedFutureHours(selected);
      actionBar.update({
        label: 'Selected jobs',
        count: selected.length,
        selectionLabel: `${selected.length} ${selected.length === 1 ? 'job' : 'jobs'} selected  •  ${hours}h of crew time ahead`,
        positioning: { mode: 'inline' },
        actions: [
          {
            id: 'slide',
            label: 'Slide',
            icon: icon('<path d="M4 7h14m-4-4 4 4-4 4M20 17H6m4-4-4 4 4 4"/>'),
            disabled: !canSlideJobs(selected),
          },
          {
            id: 'delete',
            label: 'Delete',
            icon: icon(
              '<path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',
            ),
            variant: 'danger',
          },
          { id: 'clear', label: 'Clear' },
        ],
        onAction: (action) => {
          if (action === 'clear') {
            clearSelection();
            return;
          }
          if (action === 'delete') {
            const removed = jobs.flatMap((job, index) =>
              selectedIds.has(job.id) ? [{ job, index }] : [],
            );
            for (const { index } of [...removed].reverse())
              jobs.splice(index, 1);
            clearSelection();
            refresh();
            bench.report(
              `${removed.length} ${removed.length === 1 ? 'job' : 'jobs'} deleted.`,
              () => {
                for (const { job, index } of removed)
                  jobs.splice(Math.min(index, jobs.length), 0, job);
                refresh();
              },
            );
          }
          if (action === 'slide') openSlide(selected);
        },
      });
    }
    bench.grid.addEventListener('keyedrowselectionchange', (event) => {
      selectedIds = new Set(
        event.detail.keys.filter(
          (key): key is number => typeof key === 'number',
        ),
      );
      renderSelection();
    });
    bench.onDispose(() => actionBar.destroy());
    bench.onSearch(() => {
      bench.resetPage();
      refresh();
    });
    const makeColumns = () =>
      makeJobScheduleColumns(firstDay, {
        openDay,
        openJobMenu,
        showCrewLoad,
        showJob,
      });
    let columns: ColumnData = makeColumns();
    function shift(amount: number) {
      firstDay += amount;
      columns = makeColumns();
      refresh();
    }
    function visible() {
      return filterJobs(jobs, type.value, status.value, bench.currentQuery());
    }
    function refresh() {
      const rows = visible();
      const leadCount = crewMembers.length;
      today.disabled = firstDay === 7;
      bench.setSubtitle(
        `${dayText(firstDay)} to ${dayText(firstDay + 25)}  •  ${rows.length} jobs  •  ${leadCount} crew members`,
      );
      const totals = crewLoad(jobs, leadCount, firstDay);
      bench.render(columns, rows, [totals]);
    }
    function openSlide(selected: Job[]) {
      const from = calendarField('From', iso(15));
      let amount = 1;
      const reason = select('Reason', [...slideReasons], 'Schedule adjustment');
      const preview = make('div', '', 'job-slide__preview');
      const warning = make('p', '', 'job-slide__warning');
      const changes = () =>
        calculateScheduleChanges(selected, from.value, amount);
      function updatePreview() {
        const result = changes();
        preview.replaceChildren();
        if (!result) {
          warning.textContent =
            'Choose a start date and a non-zero workday adjustment.';
          return;
        }
        for (const item of result)
          preview.append(
            make(
              'p',
              `${item.job.label} · Finish ${item.job.finish} to ${item.finish}`,
            ),
          );
        const affected = scheduleCapacityChanges(jobs, result);
        if (affected.length) {
          const table = make('table', '', 'job-slide__capacity');
          const caption = make('caption', 'Crew hours across all jobs');
          const head = make('thead');
          const headers = make('tr');
          for (const label of ['Day', 'Current', 'Proposed'])
            headers.append(make('th', label));
          head.append(headers);
          const body = make('tbody');
          for (const { day, before, after } of affected) {
            const row = make('tr');
            row.append(
              make('th', dayText(day)),
              make('td', `${before}h`),
              make('td', `${after}h`),
            );
            body.append(row);
          }
          table.append(caption, head, body);
          preview.append(table);
        }
        const doubleBooked = hasScheduleDoubleBooking(jobs, result);
        warning.textContent = result.some((item) => item.collision)
          ? 'A moved entry overlaps an existing entry on the same job.'
          : doubleBooked
            ? 'Crew booked twice: check the affected days after the slide.'
            : '';
      }
      from.addEventListener('input', updatePreview);
      from.addEventListener('change', updatePreview);
      const offsetRow = make('div', '', 'job-slide__stepper');
      const stepper = createRoot(offsetRow);
      const renderStepper = () =>
        stepper.render(
          createElement(NumberStepper, {
            label: 'Workdays',
            decreaseLabel: 'Decrease workdays',
            increaseLabel: 'Increase workdays',
            value: amount,
            min: -60,
            max: 60,
            onChange: (value: number) => {
              amount = value;
              renderStepper();
              updatePreview();
            },
          }),
        );
      renderStepper();
      updatePreview();
      bench.form(
        'Slide Schedule',
        [
          make(
            'p',
            selected.length === 1
              ? selected[0].label
              : `${selected.length} jobs selected`,
          ),
          field('From', from),
          field('Workdays', offsetRow),
          make('small', 'Below 0 pulls the work in'),
          field('Reason', reason),
          make('small', 'What moves'),
          preview,
          warning,
        ],
        () => {
          const result = changes();
          if (!result || result.some((item) => item.collision)) {
            updatePreview();
            return false;
          }
          const previous = selected.map((job) => ({
            job,
            days: structuredClone(job.days),
            finish: job.finish,
          }));
          for (const item of result) {
            item.job.days = Object.fromEntries(item.next);
            item.job.finish = item.finish;
          }
          clearSelection();
          refresh();
          bench.report(
            `${selected.length} ${selected.length === 1 ? 'job' : 'jobs'} rescheduled.`,
            () => {
              for (const { job, days, finish } of previous) {
                job.days = days;
                job.finish = finish;
              }
              refresh();
            },
          );
        },
        undefined,
        'Slide jobs',
        () => stepper.unmount(),
      );
    }
    function openJobMenu(job: Job, anchor: HTMLElement) {
      void bench.grid.getPlugins().then((plugins) => {
        const popover = plugins.find(
          (plugin) => plugin instanceof GridPopoverPlugin,
        );
        if (!popover || !anchor.isConnected) return;
        const host = make('div');
        const root = createRoot(host);
        const action = (label: string, icon: string, callback: () => void) =>
          createElement(
            MenuItem,
            {
              key: label,
              onClick: () => {
                popover.close();
                callback();
              },
            },
            createElement('span', {
              className: 'job-schedule__menu-icon',
              'aria-hidden': true,
              dangerouslySetInnerHTML: { __html: icon },
            }),
            label,
          );
        root.render(
          createElement(
            Menu,
            { label: `Actions for ${job.label}` },
            action('Add Crew Day', jobScheduleIcons.calendarPlus, () => {
              const day = firstDay + 8;
              openDay(job, day, anchor);
            }),
            action('Slide Schedule', jobScheduleIcons.arrows, () =>
              openSlide([job]),
            ),
            action(
              job.status === 'On Hold' ? 'Resume Job' : 'Put On Hold',
              job.status === 'On Hold'
                ? jobScheduleIcons.play
                : jobScheduleIcons.pause,
              () => {
                const previous = job.status;
                job.status = job.status === 'On Hold' ? 'On Track' : 'On Hold';
                refresh();
                bench.report('Job status updated.', () => {
                  job.status = previous;
                  refresh();
                });
              },
            ),
            createElement(MenuSeparator, { key: 'separator' }),
            action('View Job', jobScheduleIcons.eye, () => showJob(job)),
            action('Edit Job', jobScheduleIcons.pen, () => editJob(job)),
            action('Delete Job', jobScheduleIcons.trash, () => {
              const index = jobs.indexOf(job);
              if (index < 0) return;
              jobs.splice(index, 1);
              refresh();
              bench.report('Job deleted.', () => {
                jobs.splice(Math.min(index, jobs.length), 0, job);
                refresh();
              });
            }),
          ),
        );
        popover.open(anchor, {
          label: `Job menu for ${job.label}`,
          content: host,
          align: 'end',
          className: 'job-schedule__menu-shell',
          cleanup: () => root.unmount(),
        });
      });
    }
    function openDay(job: Job, day: number, anchor: HTMLElement) {
      void bench.grid.getPlugins().then((plugins) => {
        const popover = plugins.find((p) => p instanceof GridPopoverPlugin);
        if (!popover || !anchor.isConnected) return;
        const content = make('div', '', 'job-schedule__popover');
        const entry = job.days[day];
        content.append(
          make('strong', `${job.label} · ${dayText(day)}`),
          make(
            'p',
            entry
              ? `${entry.note ?? entry.kind}${entry.hours ? ` · ${entry.hours}h crew time` : ''}`
              : 'No crew scheduled',
          ),
        );
        const hours = input('Crew hours', String(entry?.hours ?? 8), 'number');
        hours.min = '1';
        hours.max = '24';
        content.append(
          field('Crew hours', hours),
          button(entry ? 'Update crew day' : 'Add crew day', () => {
            const value = Number(hours.value);
            if (!Number.isFinite(value) || value < 1 || value > 24) return;
            job.days[day] = {
              ...entry,
              kind: entry?.kind ?? (day < 15 ? 'done' : 'planned'),
              hours: value,
            };
            popover.close();
            refresh();
          }),
          ...(entry
            ? [
                deleteButton('Remove', () => {
                  delete job.days[day];
                  popover.close();
                  refresh();
                }),
              ]
            : []),
        );
        popover.open(anchor, {
          label: `Crew day for ${job.label}`,
          content,
          align: 'start',
          className: 'job-schedule__popover-shell',
        });
      });
    }
    function showCrewLoad() {
      const content = make('section', '', 'job-detail');
      content.append(
        make('p', `${dayText(firstDay)} to ${dayText(firstDay + 25)}`),
      );
      const details = make('dl', '', 'job-detail__fields');
      for (const member of crewMembers) {
        const hours = crewMemberHours(jobs, member, firstDay);
        const item = make('div');
        item.append(make('dt', member), make('dd', `${hours}h`));
        details.append(item);
      }
      content.append(details);
      bench.details('Crew Load', [content]);
    }
    function showJob(job: Job) {
      const content = make('section', '', 'job-detail');
      const summary = make('div', '', 'job-detail__summary');
      const statusHost = make('span');
      const statusRoot = createRoot(statusHost);
      const tone =
        job.status === 'Late'
          ? 'danger'
          : job.status === 'On Hold'
            ? 'warning'
            : job.status === 'Complete' || job.status === 'On Track'
              ? 'success'
              : 'neutral';
      statusRoot.render(
        createElement(StatusBadge, { label: job.status, tone }),
      );
      summary.append(make('span', job.type, 'job-detail__type'), statusHost);
      const heading = make('h3', 'Job details');
      const details = make('dl', '', 'job-detail__fields');
      for (const [label, value] of [
        ['Location', [job.street, job.town].filter(Boolean).join(', ') || '—'],
        ['Crew lead', job.lead || 'Unassigned'],
        ['Planned finish', job.finish || '—'],
        ['Due date', job.due || '—'],
      ]) {
        const item = make('div');
        item.append(make('dt', label), make('dd', value));
        details.append(item);
      }
      const actions = make('div', '', 'job-detail__actions');
      actions.append(button('Edit Job', () => editJob(job)));
      content.append(summary, heading, details, actions);
      bench.details(job.label, [content], () => statusRoot.unmount());
    }
    function editJob(job?: Job) {
      const draft = createJobDraft(job, crewMembers[0]);
      const client = input('Event', draft.event);
      const phone = input('Phone', draft.phone);
      const street = input('Venue', draft.street);
      const town = input('City', draft.town);
      const kind = select('Job Type', [...jobTypes], draft.type);
      const lead = personSelect('Lead', crewMembers, draft.lead);
      const start = calendarField('Start', draft.start);
      const due = calendarField('Due Date', draft.due);
      client.required = true;
      street.required = true;
      town.required = !job || !!job.town;
      bench.form(
        job ? 'Edit Job' : 'Add Job',
        [
          make('p', 'Crew days are planned from the job type.'),
          field('Event', client),
          field('Phone', phone),
          field('Venue', street),
          field('City', town),
          field('Job Type', kind),
          field('Lead', lead),
          ...(!job ? [field('Start', start)] : []),
          field('Due Date', due),
        ],
        () => {
          if (
            !client.value.trim() ||
            !street.value.trim() ||
            (town.required && !town.value.trim())
          )
            return false;
          const target: Job = job ?? {
            id: Math.max(-1, ...jobs.map((j) => j.id)) + 1,
            label: '',
            type: 'Lighting' as JobType,
            status: 'Not Started' as JobStatus,
            lead: '',
            street: '',
            finish: 'Nov 13',
            due: 'Nov 13',
            days: {},
          };
          target.label = `${client.value.trim()} ${kind.value}`;
          target.type = kind.value as JobType;
          target.lead = lead.value;
          target.street = street.value;
          target.phone = phone.value.trim();
          target.town = town.value.trim();
          if (due.value) {
            target.dueDate = due.value;
            target.due = dateLabel.format(parseIsoDate(due.value));
          } else if (target.dueDate) {
            target.dueDate = undefined;
            target.due = target.finish;
          }
          if (!job) {
            const plan = planJobDays(target.type, start.value, due.value);
            target.days = plan.days;
            target.finish = plan.finish;
            target.due = plan.due;
            jobs.push(target);
          }
          refresh();
          bench.report(job ? 'Job updated.' : 'Job added.');
        },
        undefined,
        job ? 'Save' : 'Add Job',
      );
    }
    refresh();
  },
};
