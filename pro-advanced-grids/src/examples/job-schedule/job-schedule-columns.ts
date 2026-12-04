import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { personPortrait } from '../../../../composables/demo-portraits';
import type { ColumnData, ColumnRegular } from '@revolist/revogrid';
import {
  createTimeRangeSlotHeaderFormatter,
  identityCellRenderer,
  statusActionRenderer,
  capacityDotsRenderer,
  metricStackRenderer,
  cellActionRenderer,
  renderDateSlotHeader,
} from '@revolist/revogrid-pro';
import type { Job } from './data/job-schedule-data';
import { scheduleDate } from './job-schedule-model';

const iso = (day: number) => scheduleDate(day).toISOString().slice(0, 10);

/** Shared public RevoGrid column configuration; UI actions are supplied by the host. */
export function makeJobScheduleColumns(
  firstDay: number,
  actions: {
    openDay: (job: Job, day: number, anchor: HTMLElement) => void;
    openJobMenu: (job: Job, anchor: HTMLElement) => void;
    showCrewLoad: () => void;
    showJob: (job: Job) => void;
  },
): ColumnData {
  const { openDay, openJobMenu, showCrewLoad, showJob } = actions;
  const formatHeader = createTimeRangeSlotHeaderFormatter('en');
  const dayColumns: ColumnRegular[] = Array.from({ length: 4 }, (_, week) => ({
    prop: `week-${week}`,
    size: 37,
    dateRangeColumns: {
      start: iso(firstDay + week * 7),
      end: iso(firstDay + week * 7 + 4),
      unit: 'day',
      locale: 'en',
      prop: (slot) => `day-${firstDay + week * 7 + slot.index}`,
    },
    columnTemplate: (h, column) => {
      const slot = column.dateSlot!,
        parts = formatHeader(slot);
      return renderDateSlotHeader(h, {
        day: parts.day,
        weekday: parts.weekday.slice(0, 2),
        label: slot.label,
        className: 'visit-day',
      });
    },
    cellTemplate: (h, props) =>
      props.model.footer
        ? capacityDotsRenderer!(h, props)
        : statusActionRenderer!(h, props),
    capacityDots: {
      format: (_value, model, column) => {
        const slot = column.dateSlot!;
        const day = firstDay + week * 7 + slot.index;
        const load = model[`day-${day}`] as {
          count: number;
          hours: number;
        };
        const capacity = Number(model.leadCount);
        const detail = `${load.count} of ${capacity} crew members assigned, ${load.hours}h across jobs`;
        return {
          value: load.count,
          capacity,
          text: `${load.hours}h`,
          label: `${slot.label}: ${detail}`,
          tooltip: detail,
        };
      },
    },
    statusAction: {
      format: (_value, model, column) => {
        const slot = column.dateSlot!,
          day = firstDay + week * 7 + slot.index;
        const job = model as Job,
          entry = job.days[day];
        return {
          label: entry
            ? `${job.label}, ${slot.label}, ${entry.kind}${entry.note ? `, ${entry.note}` : ''}${entry.hours ? `, ${entry.hours}h crew time` : ''}`
            : `${day < 15 ? 'Log' : 'Add'} crew day, ${job.label}, ${slot.label}`,
          tooltip:
            entry && (entry.kind === 'delivery' || entry.kind === 'inspection')
              ? (entry.note ?? entry.kind)
              : undefined,
          text:
            entry?.kind === 'delivery'
              ? '⬡'
              : entry?.kind === 'inspection'
                ? '♧'
                : entry?.hours
                  ? `${entry.hours}h`
                  : '',
          className: `job-schedule__slot job-schedule__slot--${entry?.kind ?? 'empty'}`,
          actionClassName: 'job-schedule__slot-button',
          hasPopup: 'dialog',
        };
      },
      onActivate: (model, event, column) => {
        if (!model.footer)
          openDay(
            model as Job,
            firstDay + week * 7 + column.dateSlot!.index,
            event.currentTarget as HTMLElement,
          );
      },
    },
  }));
  return [
    {
      prop: 'label',
      name: 'Job',
      size: 230,
      pin: 'colPinStart',
      sortable: true,
      cellTemplate: identityCellRenderer,
      identityCell: {
        format: (_value, model) => ({
          label: String(model.label),
          detail: model.footer
            ? `${model.leadCount} crew members across all jobs`
            : String(model.status),
          image: model.footer ? undefined : personPortrait(String(model.lead)),
          className: `job-schedule__identity ${model.footer ? 'is-footer' : `is-${String(model.status).toLowerCase().replaceAll(' ', '-')}`}`,
          actionLabel: `Open ${model.label}`,
        }),
        onActivate: (model) => {
          if (model.footer) showCrewLoad();
          else showJob(model as Job);
        },
      },
    },
    ...dayColumns,
    {
      prop: 'finish',
      name: 'Finish',
      size: 100,
      cellTemplate: (h, props) =>
        props.model.footer ? undefined : metricStackRenderer!(h, props),
      metricStack: {
        format: (_value, model) => ({
          value: String(model.finish),
          detail: `Due ${model.due}`,
        }),
      },
    },
    {
      prop: 'actions',
      columnChooser: false,
      name: '',
      size: ROW_ACTION_COLUMN_WIDTH,
      cellTemplate: cellActionRenderer,
      cellAction: {
        label: (model) => `Actions for ${model.label}`,
        visible: (model) => !model.footer,
        onActivate: (model, event) => {
          if (!model.footer)
            openJobMenu(model as Job, event.currentTarget as HTMLElement);
        },
      },
    },
  ];
}
