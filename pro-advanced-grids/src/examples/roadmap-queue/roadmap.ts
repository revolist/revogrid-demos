import { renderControl } from '@revolist/ui/control-presentation';
import type { ColumnRegular, GroupingOptions } from '@revolist/revogrid';
import {
  completionRenderer,
  createAssigneeAvatarColumnType,
  renderBadgeValue,
} from '@revolist/revogrid-pro';
import { portraits } from './avatars';
import landmark from '@fortawesome/fontawesome-free/svgs/solid/landmark.svg?raw';
import brush from '@fortawesome/fontawesome-free/svgs/solid/brush.svg?raw';
import book from '@fortawesome/fontawesome-free/svgs/solid/book-open.svg?raw';
import comment from '@fortawesome/fontawesome-free/svgs/solid/comment.svg?raw';
import shield from '@fortawesome/fontawesome-free/svgs/solid/shield-halved.svg?raw';
import truck from '@fortawesome/fontawesome-free/svgs/solid/truck.svg?raw';
import hammer from '@fortawesome/fontawesome-free/svgs/solid/hammer.svg?raw';
import calendar from '@fortawesome/fontawesome-free/svgs/regular/calendar.svg?raw';
import ellipsis from '@fortawesome/fontawesome-free/svgs/solid/ellipsis.svg?raw';
import chevron from '@fortawesome/fontawesome-free/svgs/solid/chevron-right.svg?raw';
import expandIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-down.svg?raw';
import collapseIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-up.svg?raw';

import {
  descriptions,
  signalTone,
  type Signal,
  type Stage,
  type Task,
} from './data';

export function groupToggle(expanded: boolean) {
  return expanded
    ? { label: 'Collapse groups', icon: collapseIcon }
    : { label: 'Expand groups', icon: expandIcon };
}

const icons: Record<string, string> = {
  Loans: landmark,
  Conservation: brush,
  Research: book,
  Interpretation: comment,
  Access: shield,
  Transport: truck,
  Installation: hammer,
};
const images: Record<string, string> = {
  'Maya Bennett': portraits.lena,
  'Leonie Park': portraits.esme,
  'Tomas Ibarra': portraits.marcus,
  'Nadia Benali': portraits.violet,
  'Elias Reed': portraits.theo,
  'Mika Solis': portraits.jules,
};
const avatarColumn = createAssigneeAvatarColumnType({
  source: Object.entries(images).map(([name, avatarUrl]) => ({
    value: name,
    label: name,
    name,
    avatarUrl,
  })),
  addLabel: 'Edit coordinators',
  overflowLabel: (count) => `${count} more coordinators`,
});
export function createColumns(
  onAction: (task: Task, anchor: HTMLElement) => void,
  visible: Set<string>,
  context: boolean,
): ColumnRegular[] {
  const columns: ColumnRegular[] = [
    {
      prop: 'title',
      name: 'Work item',
      size: 420,
      cellTemplate: (h, { model }) =>
        h('div', { class: 'roadmap-task' }, [
          h('span', {
            class: 'roadmap-task-icon',
            'aria-hidden': 'true',
            innerHTML: icons[model.label] ?? landmark,
          }),
          h('span', { class: 'roadmap-task-text' }, [
            h('span', {}, model.title),
            context ? h('small', {}, model.id) : null,
          ]),
        ]),
    },
    {
      prop: 'owners',
      name: 'Coordinator',
      size: 105,
      readonly: true,
      ...avatarColumn,
      cellTemplate: (h, props) => {
        const owners = props.model.owners as string[];
        if (!owners.length)
          return h(
            'span',
            {
              class: 'roadmap-avatar-empty',
              'aria-label': 'Unassigned coordinator',
            },
            '···',
          );
        return avatarColumn.cellTemplate!(h, {
          ...props,
          value: owners.map((value) => ({ value, units: 0 })),
        });
      },
    },
    {
      prop: 'label',
      name: 'Collection area',
      size: 150,
      cellTemplate: (h, { value }) =>
        renderBadgeValue(h, {
          value,
          classes: {
            'badge-cell--compact': true,
            'badge-cell--dot': true,
          },
        }),
    },
    {
      prop: 'due',
      name: 'Target date',
      size: 120,
      cellTemplate: (h, { value }) =>
        h('span', { class: 'roadmap-date' }, [
          h('span', {
            class: 'roadmap-date-icon',
            innerHTML: calendar,
            'aria-hidden': 'true',
          }),
          h('span', {}, String(value)),
        ]),
    },
    {
      prop: 'progress',
      name: 'Readiness',
      size: 105,
      cellTemplate: completionRenderer,
      minValue: 0,
      maxValue: 100,
      thresholds: [
        { value: 0, className: 'low' },
        { value: 40, className: 'medium' },
        { value: 80, className: 'high' },
      ],
      completion: {
        format: (value) => ({
          display: `${value}%`,
          label: `${value}% complete`,
        }),
        missing: '–',
      },
    },
    {
      prop: 'signal',
      name: 'Status',
      size: 160,
      minSize: 150,
      cellTemplate: (h, { value }) =>
        renderBadgeValue(h, {
          value,
          classes: {
            'badge-cell--compact': true,
            [`badge-cell--${signalTone[value as Signal] ?? 'neutral'}`]: true,
          },
        }),
    },
    {
      prop: 'action',
      name: 'Actions',
      size: 48,
      cellTemplate: (h, { model }) =>
        renderControl(h, 'button', {
          class: 'roadmap-action rv-btn-icon',
          type: 'button',
          'aria-label': `Actions for ${model.id}`,
          innerHTML: ellipsis,
          onMouseDown: (event: MouseEvent) => event.stopPropagation(),
          onClick: (event: MouseEvent) => {
            event.stopPropagation();
            onAction(model as Task, event.currentTarget as HTMLElement);
          },
        }),
    },
  ];
  return columns.filter(
    (c) =>
      ['title', 'action'].includes(String(c.prop)) ||
      visible.has(String(c.prop)),
  );
}
export function createGrouping(
  items: Task[],
  expandedAll = true,
): GroupingOptions {
  return {
    props: ['stage'],
    expandedAll,
    groupLabelTemplate: (h, props) => {
      const name = String(props.name) as Stage;
      const count = items.filter((task) => task.stage === name).length;
      return h('div', { class: 'roadmap-group' }, [
        renderControl(h, 'button', {
          type: 'button',
          class: 'roadmap-group-toggle',
          'aria-expanded': String(props.expanded),
          'aria-label': `${props.expanded ? 'Collapse' : 'Expand'} ${name}`,
          innerHTML: chevron,
        }),
        h('span', {
          class: `roadmap-stage-dot roadmap-stage-dot--${name.toLowerCase().replaceAll(' ', '-')}`,
        }),
        h('span', { class: 'roadmap-group-name' }, name),
        h('span', { class: 'roadmap-count' }, String(count)),
        h(
          'span',
          { class: 'roadmap-group-description' },
          descriptions[name] ?? '',
        ),
      ]);
    },
  };
}
