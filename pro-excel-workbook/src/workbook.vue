<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { VGrid } from '@revolist/vue3-datagrid';
import { observeCurrentTheme } from '../../composables/useRandomData';
import { createDemo, selectedFile } from './demo';
import { columnTypes, rowHeaders } from './grid';
import { workbookLinks } from './toolbar';
import './workbook.scss';

const demo = createDemo(() => {
  state.value = { ...demo.state };
});
const state = shallowRef({ ...demo.state });
const dark = ref(false);
const fileInput = ref<HTMLInputElement>();
const tabs = ref<HTMLElement>();
const formula = ref<HTMLElement>();
const history = ref<HTMLElement>();
const controlsDisabled = computed(
  () => state.value.busy || !state.value.gridReady,
);
let disconnectTheme: (() => void) | undefined;

onMounted(() => {
  if (tabs.value) demo.mountTabs(tabs.value);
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

function importFile(event: Event) {
  const file = selectedFile(event.currentTarget as HTMLInputElement);
  if (file) void demo.import(file);
}
</script>

<template>
  <section class="northstar" :data-theme="dark ? 'dark' : 'light'">
    <header class="northstar-heading">
      <div>
        <h1>{{ state.title }}</h1>
        <p v-if="state.description">{{ state.description }}</p>
      </div>
      <div class="northstar-links">
        <a
          v-for="link in workbookLinks"
          :key="link.icon"
          :data-icon="link.icon"
          :aria-label="link.label"
          :title="link.label"
          :href="link.href"
          target="_blank"
          rel="noopener"
        >
          {{
            link.icon === 'source' || link.icon === 'github' ? '' : link.label
          }}
        </a>
      </div>
    </header>
    <div class="northstar-workbook" :aria-busy="state.busy">
      <div ref="tabs" class="northstar-sheet-tabs" />
      <div class="northstar-toolbar" role="group" aria-label="Workbook tools">
        <div ref="history" :inert="controlsDisabled" />
        <div class="northstar-formatting" :inert="controlsDisabled" />
        <div class="northstar-toolgroup northstar-file-tools">
          <input
            ref="fileInput"
            type="file"
            accept=".xlsx"
            hidden
            @change="importFile"
          />
          <button
            type="button"
            class="northstar-action"
            data-icon="find"
            aria-label="Find"
            title="Find"
            :disabled="controlsDisabled"
            @click="demo.find($event.currentTarget as HTMLElement)"
          />
          <button
            type="button"
            class="northstar-action"
            data-icon="notes"
            aria-label="Notes"
            title="Notes"
            :disabled="controlsDisabled"
            @click="demo.note($event.currentTarget as HTMLElement)"
          />
          <button
            type="button"
            class="northstar-action"
            data-icon="import"
            aria-label="Import XLSX"
            title="Import XLSX"
            :disabled="controlsDisabled"
            @click="fileInput?.click()"
          />
          <button
            type="button"
            class="northstar-action"
            data-icon="export"
            aria-label="Export XLSX"
            title="Export XLSX"
            :disabled="controlsDisabled"
            @click="demo.export()"
          />
        </div>
      </div>
      <div class="northstar-formula">
        <input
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
        :data-workbook-revision="state.view.revision"
        class="northstar-grid cell-border"
        :theme="dark ? 'darkCompact' : 'compact'"
        :row-size="24"
        :col-size="state.view.grid.colSize"
        :stretch="state.view.grid.stretch"
        :row-headers="rowHeaders"
        :column-types="columnTypes"
        :columns="state.view.grid.columns"
        :source="state.view.grid.source"
        :plugins="state.view.grid.plugins"
        :filter="state.view.grid.filter"
        :inert="state.busy"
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
        <div class="northstar-legend">
          <span><b>123</b> Input</span><span><i>ƒx</i> Formula</span>
        </div>
        <a href="https://rv-grid.com/" target="_blank" rel="noopener"
          >Built with RevoGrid</a
        >
      </footer>
    </div>
  </section>
</template>
