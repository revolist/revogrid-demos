import { renderControl } from '@revolist/ui';
import { avatarWithTextTemplate } from '@revolist/ui/avatar/index';
import '@revolist/ui/styles.css';
import folderIcon from '@fortawesome/fontawesome-free/svgs/regular/folder.svg?raw';
import folderOpenIcon from '@fortawesome/fontawesome-free/svgs/regular/folder-open.svg?raw';
import { createDefaultTaskTableColumn } from '@revolist/gantt';
import {
  FIlTER_SELECTION,
  FIlTER_SLIDER,
  renderBadgeValue,
} from '@revolist/revogrid-pro';
import '../../../composables/pro-compact-badges';
import { workingDurationDays } from './data/duration';
import { constructionResourceForName } from './data/model';
import { resolveConstructionHierarchyRole } from './services/presentation';
import type { ConstructionTask, ConstructionView } from './types';

interface ConstructionColumnOptions {
  view: ConstructionView;
  expandedRowIds: ReadonlySet<string>;
  openProject: (projectRef: string) => void;
}

const DATE_COLUMN_SIZE = 130;

const durationFormat = new Intl.NumberFormat(undefined, {
  style: 'unit',
  unit: 'day',
  unitDisplay: 'long',
});

const statusTones: Record<string, string> = {
  Blocked: 'danger',
  Confirmed: 'info',
  Done: 'success',
  Progress: 'info',
};

function departmentLabel(department: unknown): string {
  const value = String(department ?? '').trim();
  const labels: Record<string, string> = {
    project: 'Project',
    projects: 'Project',
    fabrication: 'Fabrication',
    installation: 'Installation',
    procurement: 'Procurement',
    external: 'External',
  };
  return labels[value.toLowerCase()] ?? value;
}

export function createConstructionColumns(
  source: ConstructionTask[],
  { view, expandedRowIds, openProject }: ConstructionColumnOptions,
): any[] {
  const rowsById = new Map(source.map((row) => [row.id, row]));

  const projectNameTemplate = (h: any, model: ConstructionTask) => {
    if (!model.id?.startsWith('project:')) {
      return h(
        'span',
        { class: 'construction-fabrication__activity-name' },
        model.name,
      );
    }

    const folderState = expandedRowIds.has(model.id) ? 'open' : 'closed';
    const content = [
      h('span', {
        class: 'construction-fabrication__project-icon',
        'aria-hidden': 'true',
        'data-folder-state': folderState,
        innerHTML: folderState === 'open' ? folderOpenIcon : folderIcon,
      }),
      h(
        'span',
        { class: 'construction-fabrication__project-name' },
        model.name,
      ),
    ];

    if (view !== 'master') {
      return h(
        'span',
        { class: 'construction-fabrication__project-root' },
        content,
      );
    }

    return renderControl(
      h,
      'button',
      {
        class: 'rv-btn-ghost construction-fabrication__project-link',
        title: `Open ${model.name} schedule`,
        onClick: (event: Event) => {
          event.stopPropagation();
          openProject(model.projectRef);
        },
      },
      content,
    );
  };

  const withHierarchyStyle = (column: any) => {
    const authoredCellProperties = column.cellProperties;
    return {
      ...column,
      cellProperties: (props: any) => {
        const authored = authoredCellProperties?.(props) ?? {};
        const authoredClass =
          typeof authored.class === 'string'
            ? authored.class
            : Object.entries(authored.class ?? {})
                .filter(([, enabled]) => enabled)
                .map(([name]) => name)
                .join(' ');
        const role = resolveConstructionHierarchyRole(props.model, rowsById);
        return {
          ...authored,
          class:
            `${authoredClass} construction-fabrication__task-cell construction-fabrication__task-cell--${role}`.trim(),
        };
      },
    };
  };

  const nameColumn = {
    ...createDefaultTaskTableColumn('name'),
    name: view === 'master' ? 'Project / schedule' : 'Activity',
    filter: ['string', FIlTER_SELECTION],
    size: view === 'lookahead' ? 340 : view === 'project' ? 320 : 300,
    rowDrag: false,
    columnProperties: () => ({
      class: 'construction-fabrication__activity-header',
    }),
    cellTemplate: (h: any, { model }: { model: ConstructionTask }) => {
      const role = resolveConstructionHierarchyRole(model, rowsById);
      return h(
        'span',
        {
          class: `construction-fabrication__activity construction-fabrication__activity--${role}`,
          title: String(model.name),
        },
        [projectNameTemplate(h, model)],
      );
    },
  };
  const departmentColumn = {
    prop: 'departmentLabel',
    name: 'Department',
    size: 136,
    readonly: true,
    filter: [FIlTER_SELECTION],
    cellTemplate: (h: any, { value, model }: any) =>
      renderBadgeValue(h, {
        value: departmentLabel(value ?? model?.departmentLabel),
        classes: {
          'construction-fabrication__badge': true,
          'badge-cell--compact': true,
          'badge-cell--dot': true,
        },
      }),
  };
  const resourceColumn = {
    prop: 'resourceName',
    name: 'Resource',
    size: 166,
    readonly: true,
    filter: [FIlTER_SELECTION],
    cellTemplate: (h: any, { value, model }: any) => {
      const name = String(value ?? model?.resourceName ?? '');
      const resource = constructionResourceForName(name);
      if (!resource?.avatarUrl) return name;

      return avatarWithTextTemplate(h, {
        value: resource.avatarUrl,
        label:
          name.toLowerCase() === resource.name.toLowerCase()
            ? resource.name
            : name,
        size: 20,
      });
    },
  };
  const durationColumn = {
    prop: 'duration',
    name: 'Duration',
    size: 116,
    filter: [FIlTER_SLIDER],
    min: 0,
    step: 1,
    cellParser: (model: ConstructionTask) => workingDurationDays(model),
    cellTemplate: (_h: unknown, { model }: { model: ConstructionTask }) =>
      durationFormat.format(workingDurationDays(model)),
  };
  const progressColumn = {
    prop: 'percentDone',
    name: 'Progress',
    size: 116,
    filter: ['number', FIlTER_SLIDER],
    min: 0,
    max: 100,
    step: 1,
  };
  const statusColumn = {
    prop: 'statusLabel',
    name: 'Status',
    size: 108,
    readonly: true,
    filter: [FIlTER_SELECTION],
    cellTemplate: (h: any, { value, model }: any) => {
      const status = String(value ?? model?.statusLabel ?? '');
      const label =
        status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
      return renderBadgeValue(h, {
        value: label,
        classes: {
          'construction-fabrication__badge': true,
          'badge-cell--compact': true,
          [`badge-cell--${statusTones[label] ?? 'neutral'}`]: true,
        },
      });
    },
  };
  const startColumn = {
    prop: 'startDate',
    name: 'Start',
    size: DATE_COLUMN_SIZE,
  };
  const finishColumn = {
    prop: 'endDate',
    name: 'Finish',
    size: DATE_COLUMN_SIZE,
  };

  if (view === 'master') {
    return [
      nameColumn,
      departmentColumn,
      startColumn,
      finishColumn,
      progressColumn,
      statusColumn,
    ].map(withHierarchyStyle);
  }
  if (view === 'lookahead') {
    return [
      nameColumn,
      resourceColumn,
      {
        prop: 'workArea',
        name: 'Work area',
        size: 126,
        readonly: true,
        filter: [FIlTER_SELECTION],
      },
      departmentColumn,
      startColumn,
      finishColumn,
      durationColumn,
      progressColumn,
      statusColumn,
    ].map(withHierarchyStyle);
  }
  return [
    { prop: 'wbs', name: 'WBS', size: 90, readonly: true },
    nameColumn,
    durationColumn,
    startColumn,
    finishColumn,
    resourceColumn,
    progressColumn,
  ].map(withHierarchyStyle);
}
