<template>
  <section class="tree-showcase" aria-label="Tree Data organization explorer">
    <div ref="toolbarRef"></div>
    <RevoGrid
      ref="gridRef"
      class="tree-grid"
      :theme="darkTheme ? 'darkMaterial' : 'material'"
      :plugins="plugins"
      :columns="columns"
      :source="rows"
      :column-types="columnTypes"
      :row-order.prop="TREE_ROW_ORDER_CONFIG"
      :row-select.prop="TREE_ROW_SELECT_CONFIG"
      :tree.prop="treeConfig"
      :sticky-cells.prop="TREE_STICKY_CELLS_CONFIG"
      :range="true"
      :readonly="true"
      :resize="true"
      :filter="filterConfig"
      :data-grid-formatting.prop="TREE_DATA_GRID_FORMATTING"
      :data-grid-context-menu.prop="TREE_DATA_GRID_CONTEXT_MENU"
      @tree-state-changed="handleTreeState"
      :stretch="true"
      hide-attribution
    />
  </section>
</template>

<script setup lang="ts">
import '@revolist/ui/styles.css';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import RevoGridComponent from '@revolist/vue3-datagrid';
import type { DefineSetupFnComponent } from 'vue';
import {
  ExportExcelPlugin,
  TREE_COLLAPSE_ALL_EVENT,
  TREE_EXPAND_ALL_EVENT,
} from '@revolist/revogrid-pro';
import { currentTheme, observeCurrentTheme } from '../../composables/useRandomData';
import {
  createTreeColumns,
  createTreeConfig,
  createTreeFilterConfig,
  createTreeRows,
  TREE_COLUMN_TYPES,
  TREE_DATA_GRID_CONTEXT_MENU,
  TREE_DATA_GRID_FORMATTING,
  TREE_EXPORT_CONFIG,
  TREE_PLUGINS,
  TREE_ROW_ORDER_CONFIG,
  TREE_ROW_SELECT_CONFIG,
  TREE_STICKY_CELLS_CONFIG,
} from './tree.shared';
import { mountTreeToolbar } from './tree.toolbar';
import './tree.scss';

// The installed plugins add props and events to the grid at runtime.
type PluginGridProps = InstanceType<typeof RevoGridComponent>['$props'] & {
  rowOrder?: typeof TREE_ROW_ORDER_CONFIG;
  rowSelect?: typeof TREE_ROW_SELECT_CONFIG;
  stickyCells?: typeof TREE_STICKY_CELLS_CONFIG;
  dataGridFormatting?: typeof TREE_DATA_GRID_FORMATTING;
  dataGridContextMenu?: typeof TREE_DATA_GRID_CONTEXT_MENU;
  onTreeStateChanged?: typeof handleTreeState;
};
const RevoGrid = RevoGridComponent as DefineSetupFnComponent<PluginGridProps>;

const toolbarRef = ref<HTMLElement | null>(null);
const gridRef = ref<{ $el: HTMLRevoGridElement } | HTMLRevoGridElement | null>(null);
const rows = ref(createTreeRows());
const stickyParents = ref(true);
const expandedRowIds = ref<Set<string> | undefined>();
const columns = computed(() => createTreeColumns(rows.value, stickyParents.value));
const filterConfig = computed(() => createTreeFilterConfig(rows.value));
const plugins = [...TREE_PLUGINS];
const columnTypes = TREE_COLUMN_TYPES;
const darkTheme = ref(typeof window !== 'undefined' && currentTheme().isDark());
const treeConfig = computed(() => createTreeConfig(rows.value, {
  expandedRowIds: expandedRowIds.value,
  stickyParents: stickyParents.value,
}));
let unmountToolbar: (() => void) | undefined;
let disconnectTheme: (() => void) | undefined;

onMounted(() => {
  if (toolbarRef.value) {
    unmountToolbar = mountTreeToolbar(toolbarRef.value, {
      expandAll, collapseAll, exportToExcel,
      setStickyParents: checked => { stickyParents.value = checked; },
    });
  }
  disconnectTheme = observeCurrentTheme((isDark) => {
    darkTheme.value = isDark;
  });
});

onUnmounted(() => {
  unmountToolbar?.();
  disconnectTheme?.();
});

function getGrid() {
  const current = gridRef.value;
  return current && '$el' in current ? current.$el : current ?? undefined;
}

function expandAll() {
  getGrid()?.dispatchEvent(new CustomEvent(TREE_EXPAND_ALL_EVENT));
}

function collapseAll() {
  getGrid()?.dispatchEvent(new CustomEvent(TREE_COLLAPSE_ALL_EVENT));
}

function handleTreeState(event: CustomEvent<{ expandedRowIds: Set<string> }>) {
  expandedRowIds.value = new Set(event.detail.expandedRowIds);
}

async function exportToExcel() {
  const grid = getGrid();
  if (!grid) return;
  const gridPlugins = await grid.getPlugins();
  const exportPlugin = gridPlugins.find((plugin) => plugin instanceof ExportExcelPlugin) as ExportExcelPlugin | undefined;
  await exportPlugin?.export(TREE_EXPORT_CONFIG);
}
</script>
