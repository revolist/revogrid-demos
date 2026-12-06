<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, ref } from 'vue';
import { Tabs } from '@revolist/ui/vue';
import { personPortrait } from '../../../composables/demo-portraits';
import { months, sum, type Line } from '../forecast-data';
import { forecastText, type ForecastText } from '../forecast-columns';
import {
  displayForecastId,
  forecastCurrency,
  forecastCompactCurrency,
  forecastDetail,
  exportForecastLine,
} from '../forecast-detail';
const props = withDefaults(
  defineProps<{
    line: Line;
    index: number;
    count: number;
    closeMonth: number;
    growth: number;
    text?: ForecastText;
  }>(),
  { text: () => forecastText },
);
const emit = defineEmits<{
  previous: [];
  next: [];
  edit: [];
  remove: [];
  close: [];
}>();
const tab = ref('Overview');
const tabs = ['Overview', 'By Quarter', 'By Month'].map((label) => ({
  value: label,
  label,
}));
const detail = computed(() =>
  forecastDetail(props.line, props.closeMonth, props.growth, props.text),
);
const change = (value: number | null) =>
  value === null ? '—' : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;
</script>
<template>
  <div class="forecast-profile rv-dialog__surface">
    <header class="forecast-profile-header">
      <div class="forecast-profile-top">
        <span class="forecast-profile-id">{{
          displayForecastId(line.id)
        }}</span>
        <div class="forecast-profile-navigation-actions">
          <div
            class="forecast-profile-navigation"
            role="group"
            :aria-label="`${index + 1} of ${count}`"
          >
            <button v-rv-control
              class="forecast-button"
              type="button"
              aria-label="Previous line"
              :disabled="index <= 0"
              @click="emit('previous')"
            >
              ‹</button
            ><span>{{ index + 1 }} of {{ count }}</span
            ><button v-rv-control
              class="forecast-button"
              type="button"
              aria-label="Next line"
              :disabled="index >= count - 1"
              @click="emit('next')"
            >
              ›
            </button>
          </div>
          <button v-rv-control
            class="forecast-button"
            type="button"
            aria-label="Close"
            @click="emit('close')"
          >
            ×
          </button>
        </div>
      </div>
      <h2 id="forecast-dialog-title">
        {{ line.name
        }}<span
          :class="`forecast-profile-status ${line.status.toLowerCase()}`"
          >{{ line.status === 'Active' ? text.active : line.status }}</span
        >
      </h2>
      <p class="forecast-profile-meta">
        <span class="forecast-profile-dot"></span>{{ line.department }} ·
        <img
          class="forecast-profile-avatar"
          :src="personPortrait(line.planner)"
          alt=""
        />
        {{ line.planner }}
      </p>
    </header>
    <Tabs
      :value="tab"
      :options="tabs"
      aria-label="Forecast details"
      class-name="forecast-profile-tabs rv-tabs--underline"
      @change="(v: string | number) => (tab = String(v))"
    />
    <div class="forecast-profile-content">
      <section v-if="tab === 'By Quarter'" class="forecast-profile-card">
        <div class="forecast-profile-card-heading">
          <strong>By Quarter</strong
          ><small>Fiscal quarters, November to October</small>
        </div>
        <div class="forecast-profile-card-body">
          <table
            class="forecast-profile-table forecast-profile-table--quarter"
            :aria-label="`${line.name} sales by fiscal quarter, FY26 against FY25`"
          >
            <thead>
              <tr>
                <th
                  v-for="label in ['Quarter', 'FY25', 'FY26', 'Change']"
                  :key="label"
                >
                  {{ label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="quarter in detail.quarters" :key="quarter.label">
                <td>
                  {{ quarter.label }} · {{ quarter.period
                  }}<small> {{ quarter.phase }}</small>
                </td>
                <td>{{ forecastCompactCurrency.format(quarter.prior) }}</td>
                <td>{{ forecastCompactCurrency.format(quarter.current) }}</td>
                <td>{{ change(quarter.change) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section v-else-if="tab === 'By Month'" class="forecast-profile-card">
        <div class="forecast-profile-card-heading">
          <strong>By Month</strong
          ><small>FY26 against FY25, forecast after the close</small>
        </div>
        <div class="forecast-profile-card-body">
          <table
            class="forecast-profile-table"
            :aria-label="`${line.name} sales by month, FY26 against FY25`"
          >
            <thead>
              <tr>
                <th
                  v-for="label in ['Month', 'FY25', 'FY26', 'Change']"
                  :key="label"
                >
                  {{ label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(month, i) in months" :key="month">
                <td>
                  {{ month }} {{ i < 2 ? 2025 : 2026
                  }}<small v-if="i > closeMonth"> Forecast</small>
                </td>
                <td>{{ forecastCompactCurrency.format(line.prior[i]) }}</td>
                <td>
                  {{ forecastCompactCurrency.format(detail.reading.months[i]) }}
                </td>
                <td>
                  {{
                    line.prior[i]
                      ? change(detail.reading.months[i] / line.prior[i] - 1)
                      : '—'
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <template v-else
        ><section class="forecast-profile-card">
          <div class="forecast-profile-card-heading">
            <strong>Outlook vs Plan</strong
            ><small
              >Actual to {{ months[closeMonth] }}, then the forecast</small
            >
          </div>
          <div class="forecast-profile-card-body">
            <div
              :class="[
                'forecast-profile-score',
                { 'forecast-profile-no-plan': detail.ratio === null },
              ]"
            >
              {{
                detail.ratio === null
                  ? 'No FY26 plan set yet.'
                  : `${(detail.ratio * 100).toFixed(1)}%`
              }}<small v-if="detail.ratio !== null">{{
                detail.ratio >= 1 ? 'On plan' : 'Short of plan'
              }}</small
              ><button v-rv-control v-else class="forecast-button" @click="emit('edit')">
                Set Plan
              </button>
            </div>
            <template v-if="detail.ratio !== null"
              ><div class="forecast-profile-bar">
                <span
                  class="forecast-profile-bar-fill"
                  :style="{
                    width: `${Math.min(100, detail.reading.plan ? (detail.reading.actual / detail.reading.plan) * 100 : 0)}%`,
                  }"
                ></span
                ><i
                  class="forecast-profile-bar-prior"
                  :style="{
                    left: `${Math.min(100, (sum(line.prior) / detail.reading.plan) * 100)}%`,
                  }"
                ></i
                ><i class="forecast-profile-bar-plan"></i
                ><i
                  class="forecast-profile-bar-outlook"
                  :style="{
                    left: `${Math.min(110, (detail.reading.outlook / detail.reading.plan) * 100)}%`,
                  }"
                ></i>
              </div>
              <dl class="forecast-profile-list forecast-profile-outlook-list">
                <template v-for="[label, value] in detail.outlook" :key="label"
                  ><dt>{{ label }}</dt>
                  <dd>{{ value }}</dd></template
                >
              </dl></template
            >
          </div>
        </section>
        <section class="forecast-profile-card">
          <div class="forecast-profile-card-heading">
            <strong>Forecast Basis</strong
            ><small>How the open months are built</small>
          </div>
          <div class="forecast-profile-card-body">
            <dl class="forecast-profile-list">
              <template v-for="[label, value] in detail.basis" :key="label"
                ><dt>{{ label }}</dt>
                <dd>{{ value }}</dd></template
              >
            </dl>
          </div>
        </section>
        <section class="forecast-profile-card">
          <div class="forecast-profile-card-heading">
            <strong>Details</strong
            ><small>Where it sits and who plans it</small>
          </div>
          <div class="forecast-profile-card-body">
            <dl class="forecast-profile-list">
              <template v-for="[label, value] in detail.info" :key="label"
                ><dt>{{ label }}</dt>
                <dd>{{ value }}</dd></template
              >
            </dl>
          </div>
        </section></template
      >
    </div>
    <footer class="forecast-profile-footer">
      <button v-rv-control
        class="rv-btn rv-btn-danger forecast-profile-delete"
        data-icon="trash"
        @click="emit('remove')"
      >
        Delete</button
      ><button v-rv-control
        class="forecast-button"
        data-icon="download"
        @click="exportForecastLine(line, detail.reading)"
      >
        Export CSV</button
      ><button v-rv-control
        class="forecast-button primary rv-btn rv-btn-primary"
        data-icon="edit"
        @click="emit('edit')"
      >
        Edit
      </button>
    </footer>
  </div>
</template>
