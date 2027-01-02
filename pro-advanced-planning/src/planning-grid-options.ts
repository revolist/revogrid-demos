import type {
  AdvancedFilterConfig,
  ColumnHideConfig,
} from '@revolist/revogrid-pro';
import type {
  createKanbanConfig,
  createPlanningDataGridContextMenu,
  planningDataGridFormatting,
  planningRowOrder,
} from './data';

// The installed plugins register these bindings on the grid at runtime.
export interface PlanningGridOptions {
  filter?: AdvancedFilterConfig;
  stretch?: HTMLRevoGridElement['stretch'] | number;
  rowOrder?: typeof planningRowOrder | false;
  hideColumns?: ColumnHideConfig;
  kanban?: ReturnType<typeof createKanbanConfig>;
  dataGridFormatting?: typeof planningDataGridFormatting;
  dataGridContextMenu?: ReturnType<typeof createPlanningDataGridContextMenu>;
}
