import type { ConstructionTask } from '../types';

export type ConstructionHierarchyRole =
  | 'project'
  | 'summary'
  | 'task'
  | 'subtask'
  | 'milestone';

type HierarchyRow = Pick<
  ConstructionTask,
  'id' | 'parentId' | 'type' | 'department' | 'percentDone'
> & {
  taskKind?: ConstructionTask['type'];
};

export function resolveConstructionHierarchyRole(
  row: HierarchyRow,
  rowsById: ReadonlyMap<string, HierarchyRow>,
): ConstructionHierarchyRole {
  if (row.id.startsWith('project:')) return 'project';
  if (row.taskKind === 'summary' || row.type === 'summary') return 'summary';
  if (row.taskKind === 'milestone' || row.type === 'milestone')
    return 'milestone';

  const parent = row.parentId ? rowsById.get(row.parentId) : undefined;
  if (parent && parent.type !== 'summary' && !parent.id.startsWith('project:'))
    return 'subtask';
  return 'task';
}

export function constructionTaskBarVisual(
  row: HierarchyRow,
  rowsById: ReadonlyMap<string, HierarchyRow>,
  hasChildren = false,
) {
  const authoredRow = rowsById.get(row.id);
  const role = resolveConstructionHierarchyRole(
    authoredRow?.type === 'task' && hasChildren ? row : authoredRow ?? row,
    rowsById,
  );
  if (role === 'project')
    return {
      className: 'construction-gantt-bar--project',
      barColor: '#2563eb',
      progressColor: '#1d4ed8',
      borderColor: '#1d4ed8',
      textColor: '#fff',
    };
  if (role === 'summary')
    return {
      className: 'construction-gantt-bar--summary',
      barColor: '#3b82f6',
      progressColor: '#2563eb',
      borderColor: '#2563eb',
      textColor: '#fff',
    };

  if (role === 'milestone')
    return row.department === 'installation'
      ? {
          className: 'construction-gantt-bar--milestone',
          barColor: '#64748b',
          progressColor: '#475569',
          borderColor: '#475569',
          textColor: '#fff',
        }
      : {
          className: 'construction-gantt-bar--milestone',
          barColor: '#14b8a6',
          progressColor: '#0f766e',
          borderColor: '#0f766e',
          textColor: '#fff',
        };
  const percentDone = authoredRow?.percentDone ?? row.percentDone;
  const complete = Number(percentDone) >= 100;
  const barColor = complete
    ? 'light-dark(#32b889, #32b98a)'
    : 'light-dark(#65c669, #58bb68)';
  return {
    className: `construction-gantt-bar--${role}`,
    barColor,
    borderColor: barColor,
    progressColor: complete ? barColor : 'light-dark(#3eae4b, #80dc8d)',
    textColor: complete ? '#083b2a' : '#173b20',
  };
}
