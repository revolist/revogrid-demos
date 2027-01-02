import type { FormulaBarConfig } from '@revolist/revogrid-pro';
import type {
  createSpreadsheetCellFlashConfig,
  createSpreadsheetEventManagerConfig,
  createSpreadsheetExportExcelConfig,
  createSpreadsheetFormulaDependencyHighlightConfig,
  createSpreadsheetHistoryConfig,
  SpreadsheetWorkbook,
  SPREADSHEET_DATA_GRID_CONTEXT_MENU,
  SPREADSHEET_DATA_GRID_FORMATTING,
  SPREADSHEET_ROW_ORDER_CONFIG,
  SPREADSHEET_ROW_SELECT_CONFIG,
} from './spreadsheet.shared';
import type { createSpreadsheetCollaborativePresence } from './spreadsheet.presence';

// The installed plugins add these properties and events to the grid at runtime.
export interface SpreadsheetGridProps {
  eventManager?: ReturnType<typeof createSpreadsheetEventManagerConfig>;
  history?: ReturnType<typeof createSpreadsheetHistoryConfig>;
  cellFlash?: ReturnType<typeof createSpreadsheetCellFlashConfig>;
  collaborativePresence?: ReturnType<
    typeof createSpreadsheetCollaborativePresence
  >;
  formulaNames?: SpreadsheetWorkbook['formulaNames'];
  formulaBar?: FormulaBarConfig;
  formulaDependencyHighlight?: ReturnType<
    typeof createSpreadsheetFormulaDependencyHighlightConfig
  >;
  dataGridContextMenu?: typeof SPREADSHEET_DATA_GRID_CONTEXT_MENU;
  dataGridFormatting?: typeof SPREADSHEET_DATA_GRID_FORMATTING;
  exportExcel?: ReturnType<typeof createSpreadsheetExportExcelConfig>;
  rowOrder?: typeof SPREADSHEET_ROW_ORDER_CONFIG;
  rowSelect?: typeof SPREADSHEET_ROW_SELECT_CONFIG;
  onMultirangeselectionchange?: (
    event: CustomEvent<{
      ranges?: Array<{ x: number; y: number; x1: number; y1: number }>;
    }>,
  ) => void;
  onBeforecopyapply?: (event: CustomEvent<{ data?: unknown[][] }>) => void;
  onBeforepasteapply?: (event: CustomEvent<{ parsed?: unknown[][] }>) => void;
  onRowfocus?: (event: Event) => void;
}
