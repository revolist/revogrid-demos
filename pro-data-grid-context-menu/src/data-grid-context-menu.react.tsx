import { useEffect, useMemo, useState, type ComponentProps, type ComponentType } from 'react';
import { RevoGrid as RevoGridComponent } from '@revolist/react-datagrid';
import {
  AutoSizeColumnPlugin,
  ColumnCollapsePlugin,
  DataGridContextMenuPlugin,
  DialogPlugin,
  ExportExcelPlugin,
  GridNotesPlugin,
  HistoryPlugin,
  MultiRangeSelectionPlugin,
  RowSelectPlugin,
} from '@revolist/revogrid-pro';
import {
  currentTheme,
  observeCurrentTheme,
} from '../../composables/useRandomData';
import {
  DATA_GRID_CONTEXT_MENU_ROW_SIZE,
  createContextMenuColumns,
  createContextMenuRowHeaders,
  createDataGridFormattingPresets,
  createDataGridContextMenuConfig,
  createDataGridContextMenuNotes,
  createTeamRows,
  getDataGridContextMenuTheme,
  type TeamRow,
} from './data-grid-context-menu.shared';
import './data-grid-context-menu.scss';

// The installed plugins register these properties on the grid at runtime.
type GridProps = ComponentProps<typeof RevoGridComponent> & {
  gridNotes?: ReturnType<typeof createDataGridContextMenuNotes>;
  history?: { clearOnSourceChange: boolean };
};
const RevoGrid = RevoGridComponent as ComponentType<GridProps>;

export default function DataGridContextMenu({ rows }: { rows?: TeamRow[] }) {
  const source = useMemo(
    () => (rows?.length ? rows : createTeamRows()),
    [rows],
  );
  const columns = useMemo(() => createContextMenuColumns(), []);
  const rowHeaders = useMemo(() => createContextMenuRowHeaders(), []);
  const dataGridFormatting = useMemo(
    () => createDataGridFormattingPresets(),
    [],
  );
  const plugins = useMemo(
    () => [
      DataGridContextMenuPlugin,
      HistoryPlugin,
      DialogPlugin,
      AutoSizeColumnPlugin,
      RowSelectPlugin,
      ColumnCollapsePlugin,
      MultiRangeSelectionPlugin,
      ExportExcelPlugin,
      GridNotesPlugin,
    ],
    [],
  );
  const dataGridContextMenu = useMemo(
    () => createDataGridContextMenuConfig(),
    [],
  );
  const gridNotes = useMemo(() => createDataGridContextMenuNotes(), []);
  const history = useMemo(() => ({ clearOnSourceChange: false }), []);
  const [darkTheme, setDarkTheme] = useState(() => currentTheme().isDark());

  useEffect(() => observeCurrentTheme(setDarkTheme), []);

  return (
    <section
      className="data-grid-context-menu-showcase"
      aria-label="Data Grid Context Menu & Formatting workspace"
    >
      <RevoGrid
        className="data-grid-context-menu-grid"
        theme={getDataGridContextMenuTheme(darkTheme)}
        source={source}
        columns={columns}
        rowSize={DATA_GRID_CONTEXT_MENU_ROW_SIZE}
        plugins={plugins}
        dataGridFormatting={dataGridFormatting}
        dataGridFormattingPanel
        dataGridContextMenu={dataGridContextMenu}
        gridNotes={gridNotes}
        history={history}
        rowHeaders={rowHeaders}
        range
        resize
        hideAttribution
      />
    </section>
  );
}
