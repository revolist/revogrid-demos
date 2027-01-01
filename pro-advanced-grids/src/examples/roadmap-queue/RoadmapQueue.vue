<script setup lang="ts">
import { computed, ref } from 'vue';
import { VGrid } from '@revolist/vue3-datagrid';
import { Dropdown, Popover, SearchActionBar, SvgIcon } from '@revolist/ui/vue';
import { vRvControl } from '@revolist/ui/vue-control';
import { ColumnStretchPlugin } from '@revolist/revogrid-pro';
import {
  initialTasks,
  stages,
  signalOptions,
  signalDropdownConfig,
  displayOptions,
  displayDropdownConfig,
  initialDisplay,
  type Signal,
  type Task,
} from './data';
import { createColumns, createGrouping, groupToggle } from './roadmap';
import './roadmap.css';

const source = ref<Task[]>(initialTasks.map((task) => ({ ...task })));
const query = ref('');
const selectedSignals = ref<Signal[]>([]);
const visible = ref(new Set(initialDisplay));
const dense = ref(true);
const context = ref(false);
const expanded = ref(true);
const groupAction = computed(() => groupToggle(expanded.value));
const gridRef = ref<{ $el: HTMLRevoGridElement } | null>(null);
const toggleGroups = async () => {
  const grid = gridRef.value?.$el;
  const plugins = await grid?.getPlugins();
  const groupingPlugin = plugins?.find(
    (plugin) => 'setAllGroupsExpanded' in plugin,
  ) as { setAllGroupsExpanded(value: boolean): void } | undefined;
  if (!groupingPlugin) return;
  expanded.value = !expanded.value;
  groupingPlugin.setAllGroupsExpanded(expanded.value);
};
const popup = ref<'action' | 'new' | null>(null);
const anchor = ref<HTMLElement | null>(null);
const selectedTask = ref<Task | null>(null);
const draft = ref('');
const plugins = [ColumnStretchPlugin];
const displaySelection = ref([...initialDisplay]);
const setDisplay = (value: unknown) => {
  const values = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
  displaySelection.value = values;
  dense.value = values.includes('compact');
  context.value = values.includes('context');
  visible.value = new Set(values);
};
function setSignals(value: unknown) {
  const choices = Array.isArray(value) ? value : [];
  selectedSignals.value = choices.filter((item): item is Signal =>
    signalOptions.some((option) => option.value === item),
  );
}
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase();
  return source.value.filter(
    (task) =>
      (!term ||
        [task.title, task.id, task.label, ...task.owners].some((value) =>
          value.toLowerCase().includes(term),
        )) &&
      (!selectedSignals.value.length ||
        selectedSignals.value.includes(task.signal)),
  );
});
const grouping = computed(() => createGrouping(filtered.value, expanded.value));
const columns = computed(() =>
  createColumns(
    (task, target) => {
      selectedTask.value = task;
      anchor.value = target;
      popup.value = 'action';
    },
    visible.value,
    context.value,
  ),
);
const counts = computed(() =>
  Object.fromEntries(
    stages.map((stage) => [
      stage,
      filtered.value.filter((task) => task.stage === stage).length,
    ]),
  ),
);
const open = (name: 'new', event: MouseEvent) => {
  anchor.value = event.currentTarget as HTMLElement;
  popup.value = popup.value === name ? null : name;
};
const move = (stage: Task['stage']) => {
  if (selectedTask.value)
    source.value = source.value.map((task) =>
      task.id === selectedTask.value?.id
        ? { ...task, stage, signal: stage === 'Ready' ? 'Ready' : task.signal }
        : task,
    );
  popup.value = null;
};
const addTask = () => {
  const title = draft.value.trim();
  if (!title) return;
  source.value = [
    ...source.value,
    {
      id: `EXH-${Date.now()}`,
      title,
      owners: [],
      label: 'Interpretation',
      due: '—',
      progress: null,
      signal: 'Pending',
      stage: 'Proposed',
    },
  ];
  draft.value = '';
  popup.value = null;
};
</script>

<template>
  <section class="roadmap-demo">
    <div class="roadmap-toolbar">
      <div class="roadmap-toolbar-summary">
        <button
          v-rv-control
          class="rv-btn rv-btn-primary rv-btn-icon"
          type="button"
          aria-label="New work item"
          @click="open('new', $event)"
        >
          +
        </button>
        <div class="roadmap-stats">
          <span
            >Items <b>{{ source.length }}</b></span
          ><span
            >Delayed
            <b>{{
              source.filter((t) => t.signal === 'Delayed').length
            }}</b></span
          ><span
            >Needs review
            <b>{{
              source.filter((t) => t.signal === 'Needs review').length
            }}</b></span
          ><span
            >Ready
            <b
              >{{ source.filter((t) => t.stage === 'Ready').length }} /
              {{ source.length }}</b
            ></span
          >
        </div>
      </div>
      <SearchActionBar
        :value="query"
        placeholder="Search exhibition..."
        aria-label="Search exhibition work"
        @value-change="query = $event"
      >
        <template #actions>
          <button
            v-rv-control
            class="rv-btn-icon"
            type="button"
            :aria-label="groupAction.label"
            :title="groupAction.label"
            @click="toggleGroups"
          >
            <SvgIcon :svg="groupAction.icon" />
          </button>
          <Dropdown
            class="rv-multi-select roadmap-display-filter"
            :source="displayOptions"
            :config="displayDropdownConfig"
            :value="displaySelection"
            placeholder="Display"
            @change="setDisplay"
          />
          <Dropdown
            :value="selectedSignals"
            @change="setSignals"
            class="rv-multi-select roadmap-signal-filter"
            :source="signalOptions"
            :config="signalDropdownConfig"
            placeholder="Readiness"
          />
        </template>
      </SearchActionBar>
    </div>
    <VGrid
      ref="gridRef"
      class="roadmap-grid"
      :source="filtered"
      :columns="columns"
      :grouping="grouping"
      :plugins="plugins"
      :row-size="dense ? 42 : 56"
      stretch="all"
      theme="compact"
      :hide-attribution="true"
    />
    <footer class="roadmap-footer">
      <div class="roadmap-stage-mix">
        <span v-for="stage in stages" :key="stage"
          ><i
            :class="`roadmap-stage-dot roadmap-stage-dot--${stage.toLowerCase().replaceAll(' ', '-')}`"
          />{{ stage }}: {{ counts[stage] }}</span
        >
      </div>
      <span>{{ filtered.length }} visible of {{ source.length }} items</span>
    </footer>
    <Popover
      :open="!!popup"
      :anchor="anchor"
      label="Exhibition options"
      @close="popup = null"
      ><div class="roadmap-popover">
        <template v-if="popup === 'action'"
          ><strong>Move to</strong
          ><button
            v-for="stage in stages"
            :key="stage"
            v-rv-control
            type="button"
            @click="move(stage)"
          >
            {{ stage }}
          </button></template
        >
        <form v-else @submit.prevent="addTask">
          <label
            >Work item <input v-rv-control v-model="draft" required /></label
          ><button v-rv-control class="rv-btn rv-btn-primary" type="submit">
            Add work item
          </button>
        </form>
      </div></Popover
    >
  </section>
</template>
