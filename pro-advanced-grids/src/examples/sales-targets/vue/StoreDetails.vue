<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, ref } from 'vue';
import { Tabs } from '@revolist/ui/vue';
import { number } from '../../../shared/workbench-values';
import { months, storeMoney, type Store } from '../sales-model';
import { attainment } from '../sales-periods';
import {
  dollar,
  managers,
  periodLabel,
  signedVariance,
  exportStoreCsv,
  storeDetail,
  storeStandingLabel,
} from '../sales-details';
const props = defineProps<{
  store: Store;
  month: number;
  index: number;
  count: number;
}>();
const emit = defineEmits<{ previous: []; next: []; edit: []; remove: [] }>();
const tab = ref('Overview');
const tabs = ['Overview', 'Months', 'Details'].map((value) => ({
  value,
  label: value,
}));
const detail = computed(() => storeDetail(props.store, props.month));
const targets = computed(() => detail.value.targets);
const periodRows = computed(() => detail.value.periods);
const chartMax = computed(() => detail.value.chartMax);
const opened = computed(() => detail.value.opened);
const state = storeStandingLabel;
function ratio(index: number) {
  return props.store.missingSales[index]
    ? null
    : attainment(props.store.sales[index], targets.value[index]);
}
</script>
<template>
  <div class="scale-profile sales-profile">
    <div class="scale-profile__heading">
      <div class="scale-profile__meta">
        <span class="scale-profile__id">{{ store.id }}</span>
        <div class="scale-profile__navigation">
          <button v-rv-control
            class="rv-btn"
            type="button"
            aria-label="Previous store"
            :disabled="index <= 0"
            @click="emit('previous')"
          >
            ‹</button
          ><span>{{ index + 1 }} of {{ count }}</span
          ><button v-rv-control
            class="rv-btn"
            type="button"
            aria-label="Next store"
            :disabled="index >= count - 1"
            @click="emit('next')"
          >
            ›
          </button>
        </div>
      </div>
      <div class="scale-profile__name">
        <strong>{{ store.label }}</strong
        ><span
          :class="`scale-profile__stage ${store.status === 'Trading' ? 'active' : ''}`"
          >{{ store.status }}</span
        >
      </div>
      <p class="scale-profile__location">
        {{ store.flag ?? '' }} {{ store.country ?? '' }} • {{ store.format }} •
        {{ managers[store.managerId] ?? '' }}
      </p>
    </div>
    <Tabs
      class-name="scale-profile__tabs rv-tabs--underline"
      :value="tab"
      :options="tabs"
      v-bind="{ ariaLabel: 'Store details' }"
      @change="
        (v: string | number) => {
          if (typeof v === 'string') tab = v;
        }
      "
    />
    <div class="scale-profile__content" role="tabpanel">
      <template v-if="tab === 'Overview'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Against Target"
        >
          <div class="scale-profile__section-heading">
            <h3>Against Target</h3>
            <span>Three periods to {{ periodLabel(month) }}</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              v-for="[
                title,
                label,
                actual,
                target,
                variance,
                value,
              ] in periodRows"
              :key="title"
              class="sales-profile__period"
            >
              <div class="sales-profile__period-heading">
                <span
                  ><strong>{{ title }}</strong
                  ><small>{{ label }}</small></span
                ><span
                  :class="`sales-profile__standing ${state(value).toLowerCase().replace(' ', '-')}`"
                  >{{ state(value) }}</span
                >
              </div>
              <progress
                :aria-label="`${title} attainment`"
                :value="value ?? 0"
                max="100"
              ></progress>
              <div class="sales-profile__period-summary">
                <span
                  ><strong>{{
                    value == null ? '—' : `${Math.round(value)}%`
                  }}</strong
                  ><small>{{
                    value == null
                      ? 'No comparable sales and target'
                      : `${storeMoney(actual)} comparable sales / ${storeMoney(target)} target`
                  }}</small></span
                ><span :class="variance < 0 ? 'negative' : 'positive'">{{
                  value == null
                    ? ''
                    : `${variance < 0 ? '▼' : '▲'} ${signedVariance(variance)}`
                }}</span>
              </div>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="By Month"
        >
          <div class="scale-profile__section-heading">
            <h3>By Month</h3>
            <span>FY26 sales, a tick at each month's target</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              class="sales-profile__chart"
              :aria-label="`${store.label}, FY26 sales against target by month`"
            >
              <div
                v-for="(name, index) in months"
                :key="name"
                class="sales-profile__chart-column"
              >
                <div class="sales-profile__plot">
                  <span
                    :class="`sales-profile__bar ${index === month ? 'current' : ''} ${store.missingSales[index] ? 'empty' : ''}`"
                    :style="{
                      height: `${Math.max(0, ((store.missingSales[index] ? targets[index] : store.sales[index]) / chartMax) * 100)}%`,
                    }"
                  ></span
                  ><i
                    v-if="!store.missingSales[index]"
                    :style="{ bottom: `${(targets[index] / chartMax) * 100}%` }"
                  ></i>
                </div>
                <small>{{ name }}</small>
              </div>
            </div>
          </div>
        </section></template
      >
      <section
        v-else-if="tab === 'Months'"
        class="scale-profile__section"
        role="region"
        aria-label="Every Month"
      >
        <div class="scale-profile__section-heading">
          <h3>Every Month</h3>
          <span>FY26, November to October</span>
        </div>
        <div class="scale-profile__section-content">
          <table
            class="sales-profile__table"
            :aria-label="`${store.label}, FY26 sales against target by month`"
          >
            <thead>
              <tr>
                <th>Month</th>
                <th>Actual</th>
                <th>Target</th>
                <th>Variance</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(name, index) in months" :key="name">
                <td>
                  {{ periodLabel(index)
                  }}<small v-if="index > month"> Open</small>
                </td>
                <td>
                  {{
                    store.missingSales[index]
                      ? 'None'
                      : storeMoney(store.sales[index])
                  }}
                </td>
                <td>
                  {{ targets[index] ? storeMoney(targets[index]) : 'None' }}
                </td>
                <td
                  :class="
                    store.missingSales[index] || !targets[index]
                      ? 'muted'
                      : store.sales[index] < targets[index]
                        ? 'negative'
                        : 'positive'
                  "
                >
                  {{
                    store.missingSales[index] || !targets[index]
                      ? 'No variance'
                      : `${store.sales[index] < targets[index] ? '▼' : '▲'} ${signedVariance(store.sales[index] - targets[index])}`
                  }}
                </td>
                <td>
                  <span
                    :class="`sales-profile__rate ${ratio(index) == null ? '' : ratio(index)! >= 108 ? 'ahead' : ratio(index)! >= 100 ? 'good' : ratio(index)! < 95 ? 'bad' : 'warn'}`"
                    >{{
                      ratio(index) == null
                        ? '—'
                        : `${Math.round(ratio(index)!)}%`
                    }}</span
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <template v-else
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Details"
        >
          <div class="scale-profile__section-heading">
            <h3>Details</h3>
            <span>Where it trades and who runs it</span>
          </div>
          <div class="scale-profile__section-content">
            <dl class="scale-profile__details">
              <template
                v-for="[label, value] in [
                  ['Store code', store.id],
                  ['Region', store.region],
                  ['Country', `${store.flag ?? ''} ${store.country ?? ''}`],
                  ['Format', store.format],
                  ['Status', store.status],
                  ['Manager', managers[store.managerId] ?? ''],
                  ['Active memberships', number(store.members)],
                  ['Opened', opened],
                ]"
                :key="label"
                ><dt>{{ label }}</dt>
                <dd>{{ value }}</dd></template
              >
            </dl>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Targets"
        >
          <div class="scale-profile__section-heading">
            <h3>Targets</h3>
            <span>Net sales per fiscal year</span>
          </div>
          <div class="scale-profile__section-content">
            <dl class="scale-profile__details">
              <dt>FY26 target</dt>
              <dd>{{ store.target ? dollar(store.target) : 'None' }}</dd>
              <dt>FY25 target</dt>
              <dd>
                {{ store.priorTarget ? dollar(store.priorTarget) : 'None' }}
              </dd>
              <dt>Refit closure</dt>
              <dd>
                {{
                  store.status === 'Refit' && store.missingSales[10]
                    ? 'Sep 2026'
                    : 'None'
                }}
              </dd>
            </dl>
          </div>
        </section></template
      >
    </div>
    <div class="workbench-actions">
      <div class="scale-profile__footer-extra">
        <button v-rv-control
          class="rv-btn rv-btn-danger scale-profile__delete"
          data-icon="trash"
          @click="emit('remove')"
        >
          Delete</button
        ><button v-rv-control
          class="rv-btn"
          data-icon="download"
          @click="exportStoreCsv(store)"
        >
          Export CSV
        </button>
      </div>
      <button v-rv-control
        class="rv-btn rv-btn-primary primary"
        data-icon="edit"
        @click="emit('edit')"
      >
        Edit
      </button>
    </div>
  </div>
</template>
