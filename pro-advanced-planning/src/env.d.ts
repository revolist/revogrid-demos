/// <reference types="vite/client" />

import type {
  DataGridContextMenuConfig,
  EventManagerEvent,
  RowOrderAppliedEvent,
  RowOrderPluginConfig,
  RowSelectConfig,
  RangeSelectionLimitConfig,
} from '@revolist/revogrid-pro';
import type {
  KanbanCardEditorDialogOptions,
  KanbanConfig,
} from '@revolist/kanban';
import type { GanttTaskEditorDialogOptions } from '@revolist/gantt';
import type { PlanningTask } from './data';

// The installed Trial packages expose these bindings at runtime.
declare module '@revolist/revogrid' {
  namespace JSX {
    interface RevoGrid {
      kanbanCardEditorDialog?: KanbanCardEditorDialogOptions | false;
      rangeSelectionLimit?: RangeSelectionLimitConfig;
      ganttTaskEditorDialog?: GanttTaskEditorDialogOptions;
      dataGridContextMenu?: false | DataGridContextMenuConfig;
      rowOrder?: RowOrderPluginConfig | false;
      rowSelect?: RowSelectConfig;
      kanban?: KanbanConfig<PlanningTask>;
      onGridedit?: (event: CustomEvent<EventManagerEvent>) => void;
      onRoworderapplied?: (event: CustomEvent<RowOrderAppliedEvent>) => void;
    }
  }
}
