import {
  renderDateSlotHeader,
  createTimeRangeSlotHeaderFormatter,
  statusActionRenderer,
  progressDetailRenderer,
  identityCellRenderer,
  cellActionRenderer,
} from '@revolist/revogrid-pro';
import type { ColumnData, ColumnRegular } from '@revolist/revogrid';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { fixedDate } from '../../shared/workbench-values';
import { visitDate as iso, visitDateLabel as dateLabel } from './visit-display';
import {
  services,
  coverage,
  type Kitchen,
  type Visit,
  type Service,
  type Status,
} from './visit-model';
export function createVisitColumns({
  firstDay,
  compact,
  bookVisit,
  showVisit,
  showKitchen,
  editKitchen,
  showMultiple,
}: {
  firstDay: number;
  compact: boolean;
  bookVisit: (preset: {
    kitchen: Kitchen;
    day?: number;
    service?: Service;
  }) => void;
  showVisit: (visit: Visit, anchor: HTMLElement) => void;
  showKitchen: (kitchen: Kitchen) => void;
  editKitchen: (kitchen: Kitchen) => void;
  showMultiple: (visits: Visit[], anchor: HTMLElement) => void;
}): ColumnData {
  const formatDateHeader = createTimeRangeSlotHeaderFormatter('en');
  const paths: Record<Status, string[]> = {
    Due: ['M12 5v14M5 12h14'],
    Booked: [
      'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
      'M8 2v4M16 2v4M3 9h18M8 15l2 2 5-5',
    ],
    Completed: ['M5 12l4 4L19 6'],
    Awaiting: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M12 7v5l3 2'],
    Missed: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M12 8v5M12 16h.01'],
  };
  const itemsFor = (model: any, day: number) =>
    (model.visits as Visit[]).filter((visit) => visit.day === day);
  const visitDescriptions = (items: Visit[]) =>
    items
      .map((item) => `${services[item.service].label} · ${item.status}`)
      .join(', ');
  const days = (offset: number): ColumnRegular => ({
    prop: 'day',
    size: compact ? 33 : 39,
    dateRangeColumns: {
      start: iso(firstDay + offset),
      end: iso(firstDay + offset + 6),
      unit: 'day',
      locale: 'en',
      prop: (slot) => `day-${firstDay + offset + slot.index}`,
    },
    columnTemplate: (h, column) => {
      const slot = column.dateSlot!,
        parts = formatDateHeader(slot);
      return renderDateSlotHeader(h, {
        day: parts.day,
        weekday: parts.weekday.slice(0, 2),
        label: slot.label,
        className: 'visit-day',
      });
    },
    excelExport: {
      columnProperties: ({ column }) => column.dateSlot?.date,
      cellProperties: ({ model, column }) => {
        if (!column.dateSlot) return null;
        const day = firstDay + offset + column.dateSlot.index;
        const items = itemsFor(model, day);
        return items.length ? visitDescriptions(items) : null;
      },
    },
    cellTemplate: statusActionRenderer,
    statusAction: {
      format: (_value, model, column) => {
        const slot = column.dateSlot!,
          day = firstDay + offset + slot.index,
          items = itemsFor(model, day);
        if (!items.length)
          return day >= 4
            ? {
                label: `Book a visit at ${model.label} on ${slot.label}`,
                text: '+',
                className: 'visit-cell visit-cell--empty',
                actionClassName: 'cell-action',
              }
            : undefined;
        const first = items[0];
        const titles = visitDescriptions(items);
        return {
          label: `${model.label} · ${slot.label} · ${titles}`,
          className: `visit-cell visit-cell--${first.status.toLowerCase()}`,
          actionClassName: 'cell-action',
          hasPopup: 'dialog',
          ...(items.length > 1
            ? { text: String(items.length) }
            : { iconPaths: paths[first.status] }),
        };
      },
      onActivate: (model, event, column) => {
        const day = firstDay + offset + column.dateSlot!.index,
          items = itemsFor(model, day),
          first = items[0];
        const anchor = event.currentTarget as HTMLElement;
        if (!first) bookVisit({ kitchen: model.kitchen as Kitchen, day });
        else if (items.length === 1)
          first.status === 'Due'
            ? bookVisit({
                kitchen: model.kitchen as Kitchen,
                day,
                service: first.service,
              })
            : showVisit(
                (first as Visit & { original?: Visit }).original ?? first,
                anchor,
              );
        else showMultiple(items, anchor);
      },
    },
  });
  return [
    {
      prop: 'label',
      name: 'Site',
      pin: 'colPinStart',
      size: compact ? 152 : 165,
      sortable: true,
      cellTemplate: identityCellRenderer,
      identityCell: {
        format: (_value, model) => ({
          label: String(model.label),
          detail: String(model.subtitle),
          className: 'cell-label',
          actionClassName: 'cell-action',
          actionLabel: `Open ${model.label}`,
        }),
        onActivate: (model) => showKitchen(model.kitchen as Kitchen),
      },
    },
    ...[0, 7, 14].map((offset) => ({
      name: `${dateLabel.format(fixedDate(firstDay + offset))} – ${dateLabel.format(fixedDate(firstDay + offset + 6))}`,
      children: [days(offset)],
    })),
    {
      prop: 'coverage',
      name: 'Coverage',
      sortable: true,
      order: 'asc',
      size: 136,
      excelExport: {
        cellProperties: ({ model }) => {
          const { onTrack, total } = model.coverage as ReturnType<
            typeof coverage
          >;
          return `${onTrack} of ${total}`;
        },
      },
      cellTemplate: progressDetailRenderer,
      progressDetail: {
        format: (_value, model) => {
          const result = model.coverage as ReturnType<typeof coverage>;
          const important = result.important;
          const note =
            !important || !result.priority
              ? 'On track'
              : `${services[important.service].short} ${result.priority === 4 ? 'missed' : result.priority === 3 ? 'lapsed' : result.priority === 2 ? `due ${dateLabel.format(fixedDate(important.due))}` : 'booked late'}`;
          return {
            value: result.onTrack,
            max: result.total,
            label: `Coverage ${result.onTrack} of ${result.total}`,
            valueText: `${result.onTrack}/${result.total}`,
            detail: note,
            className: `coverage-cell ${result.priority >= 3 ? 'bad' : result.priority ? 'warn' : 'good'}`,
          };
        },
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
        onActivate: (model) => editKitchen(model.kitchen as Kitchen),
      },
    },
  ];
}
