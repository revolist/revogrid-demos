<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { VGrid } from '@revolist/vue3-datagrid';
import { observeCurrentTheme } from '../../composables/useRandomData';
import { createDemo } from './demo';
import { columnTypes, rowHeaders } from './grid';
import './workbook.scss';

const demo = createDemo(() => {
  state.value = { ...demo.state };
});
const state = shallowRef({ ...demo.state });
const dark = ref(false);
const workbook = ref<HTMLElement>();
const formula = ref<HTMLElement>();
const history = ref<HTMLElement>();
const controlsDisabled = computed(
  () => state.value.busy || !state.value.gridReady,
);
let disconnectTheme: (() => void) | undefined;

onMounted(() => {
  if (workbook.value) demo.mount(workbook.value);
  disconnectTheme = observeCurrentTheme((value) => {
    dark.value = value;
  });
});
onBeforeUnmount(() => {
  demo.destroy();
  disconnectTheme?.();
});

function connect(event: Event) {
  const grid = event.currentTarget as HTMLRevoGridElement;
  if (formula.value && history.value)
    demo.connect(
      grid,
      Number(grid.dataset.workbookRevision),
      formula.value,
      history.value,
    );
}
</script>

<template>
  <section ref="workbook" class="northstar" :data-rv-color-scheme="dark ? 'dark' : 'light'">
    <header class="northstar-heading">
      <div>
        <h1>{{ state.title }}</h1>
        <p v-if="state.description">{{ state.description }}</p>
      </div>
      <div class="workbench-header-host-actions"></div>
    </header>
    <div class="northstar-workbook" :aria-busy="state.busy">
      <div class="northstar-sheet-tabs" />
      <div class="northstar-toolbar" role="group" aria-label="Workbook tools">
        <div ref="history" :inert="controlsDisabled" />
        <div class="northstar-formatting" :inert="controlsDisabled" />
        <div class="northstar-toolgroup northstar-file-tools">
          <button
            v-rv-control
            type="button"
            class="northstar-action"
            data-icon="find"
            aria-label="Find"
            :disabled="controlsDisabled"
            @click="demo.find($event.currentTarget as HTMLElement)"
          />
          <button
            v-rv-control
            type="button"
            class="northstar-action"
            data-icon="notes"
            aria-label="Notes"
            :disabled="controlsDisabled"
            @click="demo.note($event.currentTarget as HTMLElement)"
          />
          <button
            v-rv-control
            type="button"
            class="northstar-action"
            data-icon="export"
            aria-label="Export XLSX"
            :disabled="controlsDisabled"
            @click="demo.export()"
          />
        </div>
      </div>
      <div class="northstar-formula">
        <input
          v-rv-control
          name="address"
          aria-label="Cell address"
          :value="state.addressDraft ?? state.address"
          :aria-invalid="Boolean(state.addressError)"
          :disabled="controlsDisabled"
          spellcheck="false"
          @focus="
            demo.beginAddress(($event.currentTarget as HTMLInputElement).value)
          "
          @input="
            demo.setAddressDraft(
              ($event.currentTarget as HTMLInputElement).value,
            )
          "
          @keydown.stop
          @keydown.enter.prevent="
            demo.navigate(($event.currentTarget as HTMLInputElement).value)
          "
          @keydown.esc="demo.cancelAddress()"
        />
        <div
          ref="formula"
          class="northstar-formula-host"
          :inert="controlsDisabled || state.navigating"
        />
        <span
          v-if="state.kind"
          class="northstar-badge"
          :data-kind="state.kind"
          >{{ state.kind }}</span
        >
      </div>
      <VGrid
        :key="state.view.revision"
        v-bind="{ 'data-workbook-revision': state.view.revision, inert: state.busy }"
        class="northstar-grid cell-border"
        :theme="dark ? 'darkCompact' : 'compact'"
        :row-size="24"
        :col-size="state.view.grid.colSize"
        :disable-virtual-y="state.view.grid.disableVirtualY"
        :stretch="state.view.grid.stretch"
        :row-headers="rowHeaders"
        :column-types="columnTypes"
        :columns="state.view.grid.columns"
        :source="state.view.grid.source"
        :plugins="state.view.grid.plugins"
        :filter="state.view.grid.filter"
        :history.prop="state.view.grid.history"
        :sorting="state.view.grid.sorting"
        :formulaWorkbook.prop="state.view.grid.formulaWorkbook"
        :formulaNames.prop="state.view.grid.formulaNames"
        :dataGridFormatting.prop="state.view.grid.dataGridFormatting"
        :dataGridContextMenu.prop="state.view.grid.dataGridContextMenu"
        :gridFind.prop="state.view.grid.gridFind"
        :gridNotes.prop="state.view.grid.gridNotes"
        resize
        range
        hide-attribution
        @aftergridrender="connect"
      />
      <footer
        class="northstar-status"
        role="status"
        :data-error="state.error || Boolean(state.addressError)"
      >
        <span>{{ state.addressError || state.status }}</span>
      </footer>
    </div>
  </section>
</template>
