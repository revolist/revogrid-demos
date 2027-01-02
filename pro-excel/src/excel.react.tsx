import '@revolist/ui/styles.css';
import { IconButton } from '@revolist/ui/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps, ComponentType } from 'react';
import type { SpreadsheetGridProps } from './spreadsheet.grid-types';
import type { DataType } from '@revolist/revogrid';
import { RevoGrid as GridComponent } from '@revolist/react-datagrid';
import {
  AdvanceFilterPlugin,
  AutoFillPlugin,
  AutoFillPreviewPlugin,
  CellFlashPlugin,
  CellValidatePlugin,
  CollaborativePresencePlugin,
  ColumnCollapsePlugin,
  ColumnDropdown,
  ColumnMoveAdvancedPlugin,
  ColumnStretchPlugin,
  DataGridFormattingPlugin,
  EventManagerPlugin,
  ExportExcelPlugin,
  FilterHeaderPlugin,
  FormulaBarPlugin,
  FormulaDependencyHighlightPlugin,
  FormulaPlugin,
  HistoryPlugin,
  defineHistoryControls,
  NamedRangesPlugin,
  RowOrderPlugin,
  SelectionPlugin,
} from '@revolist/revogrid-pro';
import './spreadsheet.scss';
import {
  SPREADSHEET_ACTION_ICONS,
  SPREADSHEET_CLIPBOARD_CONFIG,
  SPREADSHEET_DATA_GRID_CONTEXT_MENU,
  SPREADSHEET_DATA_GRID_FORMATTING,
  SPREADSHEET_EXPORT_CONFIG,
  SPREADSHEET_FILTER_CONFIG,
  SPREADSHEET_ROW_ORDER_CONFIG,
  SPREADSHEET_ROW_SELECT_CONFIG,
  createSpreadsheetCellFlashConfig,
  createSpreadsheetDisplayColumns,
  createSpreadsheetEventManagerConfig,
  createSpreadsheetExportExcelConfig,
  createSpreadsheetFormulaDependencyHighlightConfig,
  createSpreadsheetHistoryConfig,
  createSpreadsheetWorkbookFromGridSource,
  createSpreadsheetRowHeaders,
  createSpreadsheetWorkbook,
  formatWorkbookStatus,
  getSpreadsheetGridTheme,
  getSpreadsheetPluginLabels,
  installSpreadsheetReadonlyEditGuard,
  installSpreadsheetAutofillStrategy,
  preventReadonlySpreadsheetEdit,
  summarizeClipboardMatrix,
  summarizeSpreadsheetRowHeaderFocus,
  summarizeSelection,
  type SpreadsheetFlashPlugin,
  type SpreadsheetWorkbook,
} from './spreadsheet.shared';
import {
  getSpreadsheetGridRowsForSimulation,
  hasSpreadsheetSimulationDataChange,
  shouldDeferSpreadsheetSimulationDataUpdate,
  syncSpreadsheetSimulationResultToGrid,
} from './spreadsheet.simulation';
import {
  applySpreadsheetPresenceSimulationStep,
  createSpreadsheetCollaborativePresence,
  createSpreadsheetPresenceUsers,
  flashSpreadsheetPresenceEdit,
} from './spreadsheet.presence';
import { getSpreadsheetCollaboratorPhoto } from './spreadsheet.presence';
import {
  applySpreadsheetFeedFlashStep,
  flashSpreadsheetFeedEdit,
} from './spreadsheet.feed';

type GridProps = ComponentProps<typeof GridComponent> & SpreadsheetGridProps;
const RevoGrid = GridComponent as ComponentType<GridProps>;

export default function SpreadsheetWorkbench({
  isDark = false,
}: {
  isDark?: boolean;
}) {
  const gridRef = useRef<HTMLRevoGridElement>(null);
  const shellRef = useRef<HTMLElement | null>(null);
  const historyHostRef = useRef<HTMLDivElement>(null);
  const formulaHostRef = useRef<HTMLSpanElement>(null);
  const formulaBadgeRef = useRef<HTMLSpanElement>(null);
  const feedTimerRef = useRef<number | undefined>(undefined);
  const feedStepRef = useRef(0);
  const presenceStepRef = useRef(0);
  const [formulaReady, setFormulaReady] = useState(false);
  const [workbook] = useState<SpreadsheetWorkbook>(() =>
    createSpreadsheetWorkbook(),
  );
  const workbookRef = useRef(workbook);
  const [presenceStep, setPresenceStep] = useState(0);
  const [feedFlashActive, setFeedFlashActive] = useState(true);
  const [presenceUsers, setPresenceUsers] = useState(() =>
    createSpreadsheetPresenceUsers(0),
  );
  const [selectionStatus, setSelectionStatus] = useState('No ranges selected');
  const [clipboardStatus, setClipboardStatus] = useState(
    'Copy ranges or paste structured data.',
  );

  const columnTypes = useMemo(
    () => ({
      statusDropdown: ColumnDropdown,
      departmentDropdown: ColumnDropdown,
    }),
    [],
  );
  const filterConfig = useMemo(() => SPREADSHEET_FILTER_CONFIG, []);
  const eventManager = useMemo(() => createSpreadsheetEventManagerConfig(), []);
  const history = useMemo(() => createSpreadsheetHistoryConfig(), []);
  const cellFlash = useMemo(() => createSpreadsheetCellFlashConfig(), []);
  const collaborativePresence = useMemo(
    () => createSpreadsheetCollaborativePresence(presenceUsers),
    [presenceUsers],
  );
  const formulaDependencyHighlight = useMemo(
    () => createSpreadsheetFormulaDependencyHighlightConfig(),
    [],
  );
  const dataGridContextMenu = useMemo(
    () => SPREADSHEET_DATA_GRID_CONTEXT_MENU,
    [],
  );
  const dataGridFormatting = useMemo(
    () => SPREADSHEET_DATA_GRID_FORMATTING,
    [],
  );
  const exportExcel = useMemo(() => createSpreadsheetExportExcelConfig(), []);
  const rowOrder = useMemo(() => SPREADSHEET_ROW_ORDER_CONFIG, []);
  const rowSelect = useMemo(() => SPREADSHEET_ROW_SELECT_CONFIG, []);
  const gridTheme = useMemo(() => getSpreadsheetGridTheme(isDark), [isDark]);
  const pluginStack = useMemo(() => getSpreadsheetPluginLabels().join(','), []);
  const displayColumns = useMemo(
    () => createSpreadsheetDisplayColumns(workbook),
    [workbook],
  );
  const formulaBar = useMemo(
    () => ({
      host: formulaHostRef.current ?? undefined,
      badgeEl: formulaBadgeRef.current ?? undefined,
      showCellBadge: true,
    }),
    [formulaReady],
  );
  const rowHeaderConfig = useMemo(() => createSpreadsheetRowHeaders(), []);
  const plugins = useMemo(
    () => [
      EventManagerPlugin,
      HistoryPlugin,
      CellFlashPlugin,
      CollaborativePresencePlugin,
      FormulaBarPlugin,
      FormulaDependencyHighlightPlugin,
      NamedRangesPlugin,
      FormulaPlugin,
      DataGridFormattingPlugin,
      AutoFillPlugin,
      AutoFillPreviewPlugin,
      SelectionPlugin,
      RowOrderPlugin,
      ColumnMoveAdvancedPlugin,
      ColumnCollapsePlugin,
      ExportExcelPlugin,
      AdvanceFilterPlugin,
      FilterHeaderPlugin,
      CellValidatePlugin,
      ColumnStretchPlugin,
    ],
    [],
  );

  useEffect(() => {
    if (!historyHostRef.current || !gridRef.current) return;
    const dispose: unknown = defineHistoryControls(
      historyHostRef.current,
      gridRef.current,
    );
    return () => {
      if (typeof dispose === 'function') dispose();
    };
  }, []);

  useEffect(() => {
    setFormulaReady(true);
  }, []);

  useEffect(() => {
    workbookRef.current = workbook;
  }, [workbook]);

  useEffect(() => {
    presenceStepRef.current = presenceStep;
  }, [presenceStep]);

  useEffect(() => {
    requestAnimationFrame(() => {
      void installSpreadsheetAutofillStrategy(gridRef.current);
    });
  }, []);

  useEffect(() => {
    if (!gridRef.current) {
      return;
    }
    return installSpreadsheetReadonlyEditGuard(
      gridRef.current,
      () => workbook.columns,
      setClipboardStatus,
    );
  }, [workbook.columns]);

  const getPlugin = useCallback(
    async <T,>(
      pluginClass: new (...args: any[]) => T,
    ): Promise<T | undefined> => {
      const plugins = await gridRef.current?.getPlugins?.();
      return plugins?.find((plugin) => plugin instanceof pluginClass) as
        T | undefined;
    },
    [],
  );

  const getGridRowsForSimulation = useCallback(
    (grid: HTMLRevoGridElement | null, fallbackRows: DataType[] = []) => {
      if (typeof getSpreadsheetGridRowsForSimulation === 'function') {
        return getSpreadsheetGridRowsForSimulation(grid, fallbackRows);
      }
      const sourceRows = grid?.source;
      return Array.isArray(sourceRows) ? [...sourceRows] : [...fallbackRows];
    },
    [],
  );

  const runPresenceSimulation = useCallback(async () => {
    if (
      shouldDeferSpreadsheetSimulationDataUpdate(
        gridRef.current,
        shellRef.current,
      )
    ) {
      setClipboardStatus(
        'Local row interaction in progress; collaborator simulation paused.',
      );
      return;
    }
    const nextStep = presenceStepRef.current + 1;
    presenceStepRef.current = nextStep;
    setPresenceStep(nextStep);
    const sourceWorkbook = createSpreadsheetWorkbookFromGridSource(
      workbookRef.current,
      getGridRowsForSimulation(gridRef.current, workbookRef.current.rows),
    );
    const result = applySpreadsheetPresenceSimulationStep(
      sourceWorkbook,
      nextStep,
    );
    setPresenceUsers(result.users);
    setClipboardStatus(result.message);
    if (!hasSpreadsheetSimulationDataChange(result)) {
      return;
    }
    if (
      shouldDeferSpreadsheetSimulationDataUpdate(
        gridRef.current,
        shellRef.current,
      )
    ) {
      setClipboardStatus(
        `${result.message} Local edit in progress; remote write paused.`,
      );
      return;
    }
    const syncedWorkbook = await syncSpreadsheetSimulationResultToGrid(
      gridRef.current,
      sourceWorkbook,
      result.workbook,
      { rowType: 'rgRow' },
    );
    workbookRef.current = syncedWorkbook;
    const plugin = await getPlugin(CellFlashPlugin);
    flashSpreadsheetPresenceEdit(
      plugin as SpreadsheetFlashPlugin | undefined,
      result,
    );
  }, [getPlugin]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void runPresenceSimulation();
    }, 1800);
    return () => window.clearInterval(timer);
  }, [runPresenceSimulation]);

  const exportWorkbook = useCallback(async () => {
    const plugin = await getPlugin(ExportExcelPlugin);
    await plugin?.export(SPREADSHEET_EXPORT_CONFIG);
  }, [getPlugin]);

  const stopFeedFlash = useCallback((message?: string) => {
    if (feedTimerRef.current) {
      window.clearInterval(feedTimerRef.current);
      feedTimerRef.current = undefined;
    }
    setFeedFlashActive(false);
    if (message) {
      setClipboardStatus(message);
    }
  }, []);

  useEffect(
    () => () => {
      stopFeedFlash();
    },
    [stopFeedFlash],
  );

  const runFeedFlashStep = useCallback(async () => {
    if (
      shouldDeferSpreadsheetSimulationDataUpdate(
        gridRef.current,
        shellRef.current,
      )
    ) {
      setClipboardStatus(
        'Local row interaction in progress; feed simulation paused.',
      );
      return;
    }
    feedStepRef.current += 1;
    const sourceWorkbook = createSpreadsheetWorkbookFromGridSource(
      workbookRef.current,
      getGridRowsForSimulation(gridRef.current, workbookRef.current.rows),
    );
    const result = applySpreadsheetFeedFlashStep(
      sourceWorkbook,
      feedStepRef.current,
    );
    if (
      shouldDeferSpreadsheetSimulationDataUpdate(
        gridRef.current,
        shellRef.current,
      )
    ) {
      setClipboardStatus(
        `${result.message} Local edit in progress; feed write paused.`,
      );
      return;
    }
    const syncedWorkbook = await syncSpreadsheetSimulationResultToGrid(
      gridRef.current,
      sourceWorkbook,
      result.workbook,
      { rowType: 'rgRow' },
    );
    workbookRef.current = syncedWorkbook;
    setClipboardStatus(result.message);
    const plugin = await getPlugin(CellFlashPlugin);
    flashSpreadsheetFeedEdit(
      plugin as SpreadsheetFlashPlugin | undefined,
      result,
    );
  }, [getPlugin]);

  const toggleFeedFlash = useCallback(() => {
    if (feedTimerRef.current) {
      stopFeedFlash('Feed flash stopped.');
      return;
    }
    feedStepRef.current = 0;
    setFeedFlashActive(true);
    setClipboardStatus('Feed flash started.');
    runFeedFlashStep();
    feedTimerRef.current = window.setInterval(runFeedFlashStep, 1400);
  }, [runFeedFlashStep, stopFeedFlash]);

  useEffect(() => {
    feedStepRef.current = 0;
    void runFeedFlashStep();
    feedTimerRef.current = window.setInterval(runFeedFlashStep, 1400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSelectionChange = useCallback(
    (
      event: CustomEvent<{
        ranges?: Array<{ x: number; y: number; x1: number; y1: number }>;
      }>,
    ) => {
      setSelectionStatus(summarizeSelection(event.detail?.ranges ?? []));
    },
    [],
  );

  const onRowHeaderFocus = useCallback(
    (event: Event) => {
      const summary = summarizeSpreadsheetRowHeaderFocus(event, displayColumns);
      if (summary) {
        setSelectionStatus(summary);
      }
    },
    [displayColumns],
  );

  const onClipboardCopy = useCallback(
    (event: CustomEvent<{ data?: unknown[][] }>) => {
      setClipboardStatus(
        `Copied ${summarizeClipboardMatrix(event.detail?.data)}.`,
      );
    },
    [],
  );

  const onClipboardPaste = useCallback(
    (event: CustomEvent<{ parsed?: unknown[][] }>) => {
      setClipboardStatus(
        `Pasted ${summarizeClipboardMatrix(event.detail?.parsed)}.`,
      );
    },
    [],
  );

  const onReadonlyEdit = useCallback(
    (event: Event) => {
      preventReadonlySpreadsheetEdit(
        event,
        workbook.columns,
        setClipboardStatus,
      );
    },
    [workbook.columns],
  );

  const onBeforeEdit = useCallback(
    (event: Event) => {
      preventReadonlySpreadsheetEdit(
        event,
        workbook.columns,
        setClipboardStatus,
      );
    },
    [workbook.columns],
  );

  const gridElement = useMemo(
    () => (
      <RevoGrid
        ref={gridRef}
        className="spreadsheet-grid cell-border"
        theme={gridTheme}
        plugins={plugins}
        columns={displayColumns}
        pinnedBottomSource={workbook.pinnedBottomSource}
        columnTypes={columnTypes}
        filter={filterConfig}
        eventManager={eventManager}
        history={history}
        cellFlash={cellFlash}
        collaborativePresence={collaborativePresence}
        formulaNames={workbook.formulaNames}
        formulaBar={formulaBar}
        formulaDependencyHighlight={formulaDependencyHighlight}
        dataGridContextMenu={dataGridContextMenu}
        dataGridFormatting={dataGridFormatting}
        exportExcel={exportExcel}
        rowOrder={rowOrder}
        rowSelect={rowSelect}
        source={workbook.rows}
        stretch="all"
        range
        useClipboard={SPREADSHEET_CLIPBOARD_CONFIG}
        rowHeaders={rowHeaderConfig}
        resize
        hideAttribution
        onMultirangeselectionchange={onSelectionChange as any}
        onBeforecopyapply={onClipboardCopy as any}
        onBeforepasteapply={onClipboardPaste as any}
        onRowfocus={onRowHeaderFocus as any}
        onBeforeeditstart={onReadonlyEdit as any}
        onBeforeedit={onBeforeEdit as any}
      />
    ),
    [
      cellFlash,
      collaborativePresence,
      columnTypes,
      dataGridContextMenu,
      dataGridFormatting,
      displayColumns,
      eventManager,
      exportExcel,
      filterConfig,
      formulaBar,
      formulaDependencyHighlight,
      gridTheme,
      history,
      onClipboardCopy,
      onClipboardPaste,
      onBeforeEdit,
      onReadonlyEdit,
      onRowHeaderFocus,
      onSelectionChange,
      plugins,
      rowOrder,
      rowSelect,
      rowHeaderConfig,
      workbook,
    ],
  );

  return (
    <section
      ref={shellRef}
      className={`spreadsheet-workbench ${isDark ? 'is-dark' : ''}`}
      data-testid="spreadsheet-workbench"
      data-plugin-stack={pluginStack}
    >
      <div className="spreadsheet-ribbon">
        <span className="spreadsheet-ribbon-group">
          <IconButton
            label="Export XLSX"
            icon={SPREADSHEET_ACTION_ICONS.export}
            data-testid="spreadsheet-export"
            onClick={exportWorkbook}
          />
        </span>
        <div ref={historyHostRef} className="spreadsheet-ribbon-group" />
        <span className="spreadsheet-collab" aria-label="Live collaborators">
          <span className="spreadsheet-live-dot" title="Live data" />
          {presenceUsers.map((user) => (
            <span
              key={user.id}
              className="spreadsheet-avatar spreadsheet-avatar-presence"
              style={
                {
                  '--spreadsheet-avatar-color': user.color,
                } as ComponentProps<'span'>['style']
              }
              title={`${user.name} - ${user.activity ?? 'viewing'}`}
            >
              {getSpreadsheetCollaboratorPhoto(user.id) ? (
                <img
                  src={getSpreadsheetCollaboratorPhoto(user.id)}
                  alt={user.name}
                />
              ) : (
                user.initials
              )}
            </span>
          ))}
        </span>
      </div>

      <div className="spreadsheet-formula-row">
        <span ref={formulaBadgeRef} className="spreadsheet-cell-badge">
          A1
        </span>
        <span
          ref={formulaHostRef}
          className="spreadsheet-formula-editor"
          data-testid="spreadsheet-formula-host"
        />
      </div>

      <div className="spreadsheet-main">
        <div className="spreadsheet-grid-wrap">{gridElement}</div>
      </div>

      <div className="spreadsheet-status-row">
        <span
          className="spreadsheet-status-pill"
          data-testid="spreadsheet-workbook-status"
        >
          {formatWorkbookStatus(workbook)}
        </span>
        <span>{selectionStatus}</span>
        <span>{clipboardStatus}</span>
        <span>Drag the fill handle for inferred sequences.</span>
      </div>
    </section>
  );
}
