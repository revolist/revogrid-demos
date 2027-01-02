<template>
  <section
    class="spreadsheet-workbench"
    :class="{ 'is-dark': isDark }"
    data-testid="spreadsheet-workbench"
    :data-plugin-stack="pluginStack"
    ref="shellRef"
  >
    <div class="spreadsheet-ribbon">
      <span class="spreadsheet-ribbon-group">
        <IconButton
          label="Export XLSX"
          :icon="actionIcons.export"
          data-testid="spreadsheet-export"
          @click="exportWorkbook"
        />
      </span>
      <div ref="historyHostRef" class="spreadsheet-ribbon-group"></div>
      <span class="spreadsheet-collab" aria-label="Live collaborators">
        <span class="spreadsheet-live-dot" title="Live data"></span>
        <span
          v-for="user in presenceUsers"
          :key="user.id"
          class="spreadsheet-avatar spreadsheet-avatar-presence"
          :style="{ '--spreadsheet-avatar-color': user.color }"
          :title="`${user.name} - ${user.activity ?? 'viewing'}`"
        >
          <img
            v-if="getSpreadsheetCollaboratorPhoto(user.id)"
            :src="getSpreadsheetCollaboratorPhoto(user.id)"
            :alt="user.name"
          />
          <template v-else>{{ user.initials }}</template>
        </span>
      </span>
    </div>

    <div class="spreadsheet-formula-row">
      <span ref="formulaBadgeRef" class="spreadsheet-cell-badge">A1</span>
      <span
        ref="formulaHostRef"
        class="spreadsheet-formula-editor"
        data-testid="spreadsheet-formula-host"
      ></span>
    </div>

    <div class="spreadsheet-main">
      <div class="spreadsheet-grid-wrap">
        <VGrid
          ref="gridRef"
          class="spreadsheet-grid cell-border"
          :theme="gridTheme"
          :plugins="plugins"
          :columns="displayColumns"
          :pinned-bottom-source="workbook.pinnedBottomSource"
          :column-types="columnTypes"
          :filter="filterConfig"
          :event-manager.prop.camel="eventManager"
          :history.prop="history"
          :cell-flash.prop.camel="cellFlash"
          :collaborative-presence.prop.camel="collaborativePresence"
          :formula-names.prop.camel="workbook.formulaNames"
          :formula-bar.prop.camel="formulaBar"
          :formula-dependency-highlight.prop.camel="formulaDependencyHighlight"
          :data-grid-context-menu.prop.camel="dataGridContextMenu"
          :data-grid-formatting.prop.camel="dataGridFormatting"
          :export-excel.prop.camel="exportExcel"
          :row-order.prop.camel="rowOrder"
          :row-select.prop.camel="rowSelect"
          :source="workbook.rows"
          stretch="all"
          range
          :use-clipboard.prop.camel="SPREADSHEET_CLIPBOARD_CONFIG"
          :row-headers="rowHeaderConfig"
          resize
          hide-attribution
          @multirangeselectionchange="onSelectionChange"
          @beforecopyapply="onClipboardCopy"
          @beforepasteapply="onClipboardPaste"
          @rowfocus="onRowHeaderFocus"
          @beforeeditstart="onReadonlyEdit"
          @beforeedit="onBeforeEdit"
        />
      </div>
    </div>

    <div class="spreadsheet-status-row">
      <span
        class="spreadsheet-status-pill"
        data-testid="spreadsheet-workbook-status"
        >{{ workbookStatus }}</span
      >
      <span>{{ selectionStatus }}</span>
      <span>{{ clipboardStatus }}</span>
      <span>Drag the fill handle for inferred sequences.</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { IconButton } from '@revolist/ui/vue';
import '@revolist/ui/styles.css';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { DefineSetupFnComponent } from 'vue';
import type { SpreadsheetGridProps } from './spreadsheet.grid-types';
import type { DataType } from '@revolist/revogrid';
import { VGrid as GridComponent } from '@revolist/vue3-datagrid';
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
  createSpreadsheetRowHeaders,
  createSpreadsheetWorkbook,
  formatWorkbookStatus,
  getSpreadsheetGridTheme,
  getSpreadsheetPluginLabels,
  installSpreadsheetReadonlyEditGuard,
  installSpreadsheetAutofillStrategy,
  observeSpreadsheetTheme,
  preventReadonlySpreadsheetEdit,
  createSpreadsheetWorkbookFromGridSource,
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

type GridProps = InstanceType<typeof GridComponent>['$props'] &
  SpreadsheetGridProps;
const VGrid = GridComponent as DefineSetupFnComponent<GridProps>;

const actionIcons = SPREADSHEET_ACTION_ICONS;

const props = defineProps<{ isDark?: boolean }>();

const workbook = shallowRef<SpreadsheetWorkbook>(createSpreadsheetWorkbook());
let simulationWorkbook: SpreadsheetWorkbook = workbook.value;
const detectedIsDark = ref(false);
const presenceStep = ref(0);
const feedFlashActive = ref(true);
const presenceUsers = ref(createSpreadsheetPresenceUsers(0));
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const shellRef = ref<HTMLElement | null>(null);
const historyHostRef = ref<HTMLElement | null>(null);
let disposeHistory: (() => void) | void;
const formulaHostRef = ref<HTMLElement | null>(null);
const formulaBadgeRef = ref<HTMLSpanElement | null>(null);
const selectionStatus = ref('No ranges selected');
const clipboardStatus = ref('Copy ranges or paste structured data.');

const columnTypes = {
  statusDropdown: ColumnDropdown,
  departmentDropdown: ColumnDropdown,
};
const filterConfig = SPREADSHEET_FILTER_CONFIG;
const eventManager = createSpreadsheetEventManagerConfig();
const history = createSpreadsheetHistoryConfig();
const cellFlash = createSpreadsheetCellFlashConfig();
const formulaDependencyHighlight =
  createSpreadsheetFormulaDependencyHighlightConfig();
const dataGridContextMenu = SPREADSHEET_DATA_GRID_CONTEXT_MENU;
const dataGridFormatting = SPREADSHEET_DATA_GRID_FORMATTING;
const exportExcel = createSpreadsheetExportExcelConfig();
const isDark = computed(() => props.isDark ?? detectedIsDark.value);
const gridTheme = computed(() => getSpreadsheetGridTheme(isDark.value));
const displayColumns = computed(() =>
  createSpreadsheetDisplayColumns(workbook.value),
);
const formulaBar = computed(() => ({
  host: formulaHostRef.value ?? undefined,
  badgeEl: formulaBadgeRef.value ?? undefined,
  showCellBadge: true,
}));
const collaborativePresence = computed(() =>
  createSpreadsheetCollaborativePresence(presenceUsers.value),
);
const workbookStatus = computed(() => formatWorkbookStatus(workbook.value));
const pluginStack = computed(() => getSpreadsheetPluginLabels().join(','));
const rowHeaderConfig = createSpreadsheetRowHeaders();
const rowOrder = SPREADSHEET_ROW_ORDER_CONFIG;
const rowSelect = SPREADSHEET_ROW_SELECT_CONFIG;
const plugins = [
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
];

let disconnectReadonlyEditGuard: (() => void) | undefined;
let disconnectThemeObserver: (() => void) | undefined;
let presenceTimer: number | undefined;
let feedTimer: number | undefined;
let feedStep = 0;

onMounted(() => {
  disconnectThemeObserver = observeSpreadsheetTheme((nextIsDark) => {
    detectedIsDark.value = nextIsDark;
  });
  const grid = getGrid();
  if (grid) {
    if (historyHostRef.value)
      disposeHistory = defineHistoryControls(historyHostRef.value, grid);
    void installSpreadsheetAutofillStrategy(grid);
    disconnectReadonlyEditGuard = installSpreadsheetReadonlyEditGuard(
      grid,
      () => workbook.value.columns,
      (message) => {
        clipboardStatus.value = message;
      },
    );
  }
  presenceTimer = window.setInterval(() => {
    void runPresenceSimulation();
  }, 1800);
  feedStep = 0;
  void runFeedFlashStep();
  feedTimer = window.setInterval(() => {
    void runFeedFlashStep();
  }, 1400);
});

onBeforeUnmount(() => {
  if (typeof disposeHistory === 'function') disposeHistory();
  disconnectThemeObserver?.();
  disconnectReadonlyEditGuard?.();
  if (presenceTimer) {
    window.clearInterval(presenceTimer);
  }
  stopFeedFlash();
});

function getGrid(): HTMLRevoGridElement | null {
  const value = gridRef.value;
  if (!value) {
    return null;
  }
  return ('$el' in value ? value.$el : value) as HTMLRevoGridElement | null;
}

async function getPlugin<T>(
  pluginClass: new (...args: any[]) => T,
): Promise<T | undefined> {
  const grid = getGrid();
  const plugins = await grid?.getPlugins?.();
  return plugins?.find((plugin) => plugin instanceof pluginClass) as
    T | undefined;
}

function getRowsForSimulation(
  grid: HTMLRevoGridElement | null,
  fallbackRows: DataType[] = [],
) {
  if (typeof getSpreadsheetGridRowsForSimulation === 'function') {
    return getSpreadsheetGridRowsForSimulation(grid, fallbackRows);
  }
  const rows = grid?.source;
  return Array.isArray(rows) ? [...rows] : [...fallbackRows];
}

async function exportWorkbook() {
  const plugin = await getPlugin(ExportExcelPlugin);
  await plugin?.export(SPREADSHEET_EXPORT_CONFIG);
}

function stopFeedFlash(message?: string) {
  if (feedTimer) {
    window.clearInterval(feedTimer);
    feedTimer = undefined;
  }
  feedFlashActive.value = false;
  if (message) {
    clipboardStatus.value = message;
  }
}

async function runFeedFlashStep() {
  const grid = getGrid();
  if (shouldDeferSpreadsheetSimulationDataUpdate(grid, shellRef.value)) {
    clipboardStatus.value =
      'Local row interaction in progress; feed simulation paused.';
    return;
  }
  feedStep += 1;
  const sourceWorkbook = createSpreadsheetWorkbookFromGridSource(
    simulationWorkbook,
    getRowsForSimulation(grid, simulationWorkbook.rows),
  );
  const result = applySpreadsheetFeedFlashStep(sourceWorkbook, feedStep);
  if (shouldDeferSpreadsheetSimulationDataUpdate(grid, shellRef.value)) {
    clipboardStatus.value = `${result.message} Local edit in progress; feed write paused.`;
    return;
  }
  simulationWorkbook = await syncSpreadsheetSimulationResultToGrid(
    grid,
    sourceWorkbook,
    result.workbook,
    { rowType: 'rgRow' },
  );
  clipboardStatus.value = result.message;
  const plugin = await getPlugin(CellFlashPlugin);
  flashSpreadsheetFeedEdit(
    plugin as SpreadsheetFlashPlugin | undefined,
    result,
  );
}

function toggleFeedFlash() {
  if (feedTimer) {
    stopFeedFlash('Feed flash stopped.');
    return;
  }
  feedStep = 0;
  feedFlashActive.value = true;
  clipboardStatus.value = 'Feed flash started.';
  void runFeedFlashStep();
  feedTimer = window.setInterval(() => {
    void runFeedFlashStep();
  }, 1400);
}

async function runPresenceSimulation() {
  const grid = getGrid();
  if (shouldDeferSpreadsheetSimulationDataUpdate(grid, shellRef.value)) {
    clipboardStatus.value =
      'Local row interaction in progress; collaborator simulation paused.';
    return;
  }
  presenceStep.value += 1;
  const sourceWorkbook = createSpreadsheetWorkbookFromGridSource(
    simulationWorkbook,
    getRowsForSimulation(grid, simulationWorkbook.rows),
  );
  const result = applySpreadsheetPresenceSimulationStep(
    sourceWorkbook,
    presenceStep.value,
  );
  presenceUsers.value = result.users;
  clipboardStatus.value = result.message;
  if (!hasSpreadsheetSimulationDataChange(result)) {
    return;
  }
  if (shouldDeferSpreadsheetSimulationDataUpdate(grid, shellRef.value)) {
    clipboardStatus.value = `${result.message} Local edit in progress; remote write paused.`;
    return;
  }
  simulationWorkbook = await syncSpreadsheetSimulationResultToGrid(
    grid,
    sourceWorkbook,
    result.workbook,
    { rowType: 'rgRow' },
  );
  const plugin = await getPlugin(CellFlashPlugin);
  flashSpreadsheetPresenceEdit(
    plugin as SpreadsheetFlashPlugin | undefined,
    result,
  );
}

function onSelectionChange(
  event: CustomEvent<{
    ranges?: Array<{ x: number; y: number; x1: number; y1: number }>;
  }>,
) {
  selectionStatus.value = summarizeSelection(event.detail?.ranges ?? []);
}

function onRowHeaderFocus(event: Event) {
  const summary = summarizeSpreadsheetRowHeaderFocus(
    event,
    displayColumns.value,
  );
  if (summary) {
    selectionStatus.value = summary;
  }
}

function onClipboardCopy(event: CustomEvent<{ data?: unknown[][] }>) {
  clipboardStatus.value = `Copied ${summarizeClipboardMatrix(event.detail?.data)}.`;
}

function onClipboardPaste(event: CustomEvent<{ parsed?: unknown[][] }>) {
  clipboardStatus.value = `Pasted ${summarizeClipboardMatrix(event.detail?.parsed)}.`;
}

function onBeforeEdit(event: Event) {
  onReadonlyEdit(event);
}

function onReadonlyEdit(event: Event) {
  preventReadonlySpreadsheetEdit(event, workbook.value.columns, (message) => {
    clipboardStatus.value = message;
  });
}
</script>
