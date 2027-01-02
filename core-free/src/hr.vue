<template>
  <div ref="demoRoot" class="hr-demo">
    <div class="hr-toolbar">
      <div class="hr-field hr-field--source">
        <span>Data Source</span>
        <Dropdown
          class="rv-select"
          :source="[...options]"
          :value="currentSize"
          :disabled="loading"
          :config="{
            nativeTabNavigation: true,
            topLayer: true,
            ariaLabel: 'Data Source',
          }"
          @update:model-value="onSizeChange"
        />
      </div>
      <div class="hr-field">
        <span>Theme</span>
        <Dropdown
          class="rv-select"
          :source="themeOptions"
          :value="selectedTheme"
          :config="{
            nativeTabNavigation: true,
            topLayer: true,
            ariaLabel: 'Theme',
          }"
          @update:model-value="onThemeChange"
        />
      </div>
      <Button @click="saveView">Save view</Button>
      <Button @click="resetView">Reset view</Button>
      <span class="hr-workspace-status">{{ workspaceStatus }}</span>
      <div v-if="loading" class="text-sm opacity-50 animate-pulse ml-2">
        {{ loadingLabel }}
      </div>
    </div>

    <div class="hr-grid-wrapper">
      <VGrid
        ref="gridRef"
        class="hr-scale-grid grow h-full w-full"
        style="height: 100%; width: 100%"
        :theme="gridTheme"
        :theme-definitions="themeDefinitions"
        :source="rows"
        :columns="columns"
        :column-types="columnTypes"
        :filter="workspaceState.filter ?? true"
        :sorting="workspaceState.sorting"
        range
        resize
        row-headers
        hide-attribution
        can-move-columns
        :row-size="36"
      />
      <div v-if="loading" class="hr-loading-overlay" aria-live="polite">
        <div class="hr-loading-label">{{ loadingLabel }}</div>
      </div>
    </div>

    <section class="hr-performance" aria-label="Browser performance metrics">
      <div class="hr-performance-heading">
        <strong>Performance</strong>
        <span>Measured live in this browser</span>
      </div>
      <div class="hr-performance-metric">
        <div class="hr-performance-label">
          <span>{{ metricDefinitions.preparation.label }}</span>
          <span data-metric-help="preparation"
            ><IconButton
              :label="`About ${metricDefinitions.preparation.label}`"
              :icon="questionIcon"
          /></span>
        </div>
        <strong>{{ formatDuration(performanceState.preparationTime) }}</strong>
      </div>
      <div class="hr-performance-metric">
        <div class="hr-performance-label">
          <span>{{ metricDefinitions.grid.label }}</span>
          <span data-metric-help="grid"
            ><IconButton
              :label="`About ${metricDefinitions.grid.label}`"
              :icon="questionIcon"
          /></span>
        </div>
        <strong>{{ formatDuration(performanceState.gridRenderTime) }}</strong>
      </div>
      <div class="hr-performance-metric">
        <div class="hr-performance-label">
          <span>{{ metricDefinitions.scroll.label }}</span>
          <span data-metric-help="scroll"
            ><IconButton
              :label="`About ${metricDefinitions.scroll.label}`"
              :icon="questionIcon"
          /></span>
        </div>
        <strong>{{ formatFrameRate(performanceState.scrollFps) }}</strong>
      </div>
      <div class="hr-performance-metric">
        <div class="hr-performance-label">
          <span>{{ metricDefinitions.memory.label }}</span>
          <span data-metric-help="memory"
            ><IconButton
              :label="`About ${metricDefinitions.memory.label}`"
              :icon="questionIcon"
          /></span>
        </div>
        <strong>{{
          formatMemory(performanceState.memoryUsage?.usedJSHeapSize)
        }}</strong>
      </div>
      <div class="hr-performance-metric">
        <div class="hr-performance-label">
          <span>{{ metricDefinitions.dataset.label }}</span>
          <span data-metric-help="dataset"
            ><IconButton
              :label="`About ${metricDefinitions.dataset.label}`"
              :icon="questionIcon"
          /></span>
        </div>
        <strong
          >{{ performanceState.rowCount.toLocaleString() }} ×
          {{ performanceState.columnCount }}</strong
        >
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import questionIcon from '@fortawesome/fontawesome-free/svgs/solid/question.svg?raw';
import { Button, Dropdown, IconButton } from '@revolist/ui/vue';
import { TooltipController } from '@revolist/ui/core/popover-controller';
import '@revolist/ui/styles.css';
import { ref, onMounted, computed, onBeforeUnmount, nextTick } from 'vue';
import {
  VGrid,
  type ColumnGrouping,
  type ColumnRegular,
} from '@revolist/vue3-datagrid';
import {
  getHRColumnsCount,
  getHRData,
  getHRVisibleColumnsCount,
  HR_COMPANY_OPTIONS,
  HR_OPTIONS,
} from './sys-data/hr.data';
import {
  getBaseHRColumns,
  getExtraHRColumns,
  withHRShortDate,
} from './sys-data/hr.columns';
import {
  currentTheme,
  observeCurrentTheme,
} from '../../composables/useRandomData';
import { renderHrColorPill } from './hr-color-select';
import { renderHrCompanyCell } from './hr-company-avatar';
import { renderHrAgeCell } from './hr-age-indicator';
import {
  getInitialHRTheme,
  HR_THEME_DEFINITIONS,
  HR_THEME_OPTIONS,
} from './hr-themes';
import {
  createHRPerformanceMonitor,
  createInitialHRPerformanceState,
  formatDuration,
  formatFrameRate,
  formatMemory,
  HR_PERFORMANCE_METRICS,
  type HRPerformanceMonitor,
} from './hr-performance';
import {
  applyHRWorkspaceToColumns,
  createHRWorkspaceController,
  getHRWorkspaceRowCount,
  HR_DEFAULT_ROW_COUNT,
  loadHRWorkspace,
  type HRWorkspaceController,
  type HRWorkspaceState,
} from './hr-workspace';
import './hr.scss';

const props = defineProps<{
  isDark?: boolean;
}>();

const pageIsDark = ref(currentTheme().isDark());
const initialWorkspace = loadHRWorkspace();
const workspaceState = ref<HRWorkspaceState>(initialWorkspace);
const workspaceStatus = ref(
  Object.keys(initialWorkspace).length ? 'Saved locally' : 'View not saved',
);
const loading = ref(false);
const loadingLabel = 'Preparing rows…';
const currentSize = ref(
  getHRWorkspaceRowCount(
    initialWorkspace,
    HR_OPTIONS.map((option) => option.value),
  ),
);
const options = HR_OPTIONS;
const themeOptions = HR_THEME_OPTIONS;
const themeDefinitions = HR_THEME_DEFINITIONS;
const rows = ref<any[]>([]);
const gridRef = ref<HTMLRevoGridElement | { $el: HTMLRevoGridElement } | null>(
  null,
);
const performanceState = ref(createInitialHRPerformanceState());
const metricDefinitions = HR_PERFORMANCE_METRICS;
const defaultTheme = () =>
  getInitialHRTheme(props.isDark === true || pageIsDark.value);
const selectedTheme = ref(
  HR_THEME_OPTIONS.some((option) => option.value === initialWorkspace.theme)
    ? initialWorkspace.theme!
    : defaultTheme(),
);
const gridTheme = computed(() => selectedTheme.value);

function syncGridThemeWithPage(isDark: boolean) {
  const pairedThemes: Record<string, [string, string]> = {
    compact: ['compact', 'darkCompact'],
    darkCompact: ['compact', 'darkCompact'],
    material: ['material', 'darkMaterial'],
    darkMaterial: ['material', 'darkMaterial'],
  };
  const pair = pairedThemes[selectedTheme.value];
  if (pair) selectedTheme.value = pair[isDark ? 1 : 0];
}

let activeController: AbortController | undefined;
let disconnectTheme: (() => void) | undefined;
let performanceMonitor: HRPerformanceMonitor | undefined;
let workspaceController: HRWorkspaceController | undefined;

// column types
const columnTypes = ref<any>({});

const columns = computed(() => {
  const baseCols = getBaseHRColumns(HR_COMPANY_OPTIONS);

  // Apply Vue-specific templates
  const companyCol = (baseCols[0] as ColumnGrouping)
    .children[1] as ColumnRegular;
  companyCol.cellTemplate = renderHrCompanyCell;

  const personalGroup = baseCols[1] as ColumnGrouping;
  const ageCol = personalGroup.children[0] as ColumnRegular;
  ageCol.cellTemplate = renderHrAgeCell;

  const eyesCol = personalGroup.children[2] as ColumnRegular;
  eyesCol.cellTemplate = (h, props) => renderHrColorPill(h, props.value);

  return applyHRWorkspaceToColumns(
    [...baseCols, ...getExtraHRColumns(getHRColumnsCount(currentSize.value))],
    workspaceState.value,
  );
});

async function loadData() {
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  loading.value = true;
  const preparationStartedAt = performance.now();
  try {
    const data = await getHRData(currentSize.value, {
      signal: controller.signal,
    });
    performanceMonitor?.setPreparationResult(
      performance.now() - preparationStartedAt,
      currentSize.value,
      getHRVisibleColumnsCount(currentSize.value),
    );
    if (performanceMonitor) {
      await performanceMonitor.measureGridUpdate(() => {
        rows.value = data;
      });
    } else {
      rows.value = data;
    }
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      throw error;
    }
  } finally {
    if (activeController === controller) {
      loading.value = false;
      activeController = undefined;
    }
  }
}

function onSizeChange(value: unknown) {
  currentSize.value = Number(value);
  workspaceStatus.value = 'Unsaved changes';
  loadData();
}

function onThemeChange(value: unknown) {
  selectedTheme.value = String(value);
  workspaceStatus.value = 'Unsaved changes';
}

async function saveView() {
  if (!workspaceController) return;
  workspaceState.value = await workspaceController.save({
    rowCount: currentSize.value,
    theme: selectedTheme.value,
  });
  workspaceStatus.value = 'Saved locally';
}

function resetView() {
  workspaceController?.clear();
  workspaceState.value = { filter: { collection: {} } };
  currentSize.value = HR_DEFAULT_ROW_COUNT;
  selectedTheme.value = defaultTheme();
  workspaceStatus.value = 'View reset';
  loadData();
}

const demoRoot = ref<HTMLElement>();
const metricTooltips: TooltipController[] = [];

onMounted(async () => {
  syncGridThemeWithPage(props.isDark === true || pageIsDark.value);
  disconnectTheme = observeCurrentTheme((isDark) => {
    if (pageIsDark.value === isDark) return;
    pageIsDark.value = isDark;
    syncGridThemeWithPage(props.isDark === true || isDark);
  });

  // Load column types in parallel with data to optimize initial load time
  const [DateCol, NumeralCol, SelectCol] = await Promise.all([
    import('@revolist/revogrid-column-date'),
    import('@revolist/revogrid-column-numeral'),
    import('@revolist/revogrid-column-select'),
  ]);

  columnTypes.value = {
    date: withHRShortDate(new DateCol.default()),
    number: new NumeralCol.default(),
    select: new SelectCol.default(),
    colorSelect: new SelectCol.default(),
  };

  await nextTick();
  for (const host of demoRoot.value?.querySelectorAll<HTMLElement>(
    '[data-metric-help]',
  ) ?? []) {
    const button = host.querySelector('button');
    const metric = host.dataset
      .metricHelp as keyof typeof HR_PERFORMANCE_METRICS;
    if (!button || !HR_PERFORMANCE_METRICS[metric]) continue;
    const tooltip = new TooltipController();
    tooltip.bind(button, HR_PERFORMANCE_METRICS[metric].description, {
      delay: 200,
    });
    metricTooltips.push(tooltip);
  }

  const gridValue = gridRef.value;
  const grid = gridValue && ('$el' in gridValue ? gridValue.$el : gridValue);
  if (grid) {
    performanceMonitor = createHRPerformanceMonitor(grid, (state) => {
      performanceState.value = state;
    });
    workspaceController = createHRWorkspaceController(
      grid,
      initialWorkspace,
      () => {
        workspaceStatus.value = 'Unsaved changes';
      },
    );
  }
  loadData();
});

onBeforeUnmount(() => {
  metricTooltips.forEach((tooltip) => tooltip.destroy());
  activeController?.abort();
  performanceMonitor?.destroy();
  workspaceController?.destroy();
  disconnectTheme?.();
});
</script>
