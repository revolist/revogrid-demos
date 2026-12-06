<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, ref } from 'vue';
import { SegmentedSwitch, Tabs } from '@revolist/ui/vue';
import { number } from '../../../shared/workbench-values';
import {
  decisions,
  brandMarks,
  brandPct,
  brandCurrency,
  monthLabels,
  metrics,
  type Brand,
} from '../brand-model';
import {
  buyers,
  callNotes,
  metricValue,
  exportBrandCsv,
  brandDetail,
} from '../brand-details';
import { styleProfit } from '../brand-style-model';
import { monthlyMetric } from '../brand-month-model';
const props = defineProps<{
  brand: Brand;
  brands: Brand[];
  visible: Brand[];
  index: number;
  count: number;
}>();
const emit = defineEmits<{
  previous: [];
  next: [];
  edit: [];
  remove: [];
  decision: [value: string];
}>();
const tab = ref('Overview');
const tabs = ['Overview', 'Styles', 'Months', 'Details'].map((value) => ({
  value,
  label: value,
}));
const choices = decisions.map((value) => ({ value, label: value }));
const mark = computed(
  () =>
    brandMarks[
      Math.max(0, props.brands.indexOf(props.brand)) % brandMarks.length
    ],
);
const detail = computed(() => brandDetail(props.brand, props.visible));
const signed = (value: number) =>
  `${value < 0 ? '−' : ''}${brandCurrency(Math.abs(value))}`;
const info = computed(() => [
  ['Brand code', props.brand.referenceId],
  ['Tier', props.brand.tier],
  ['Status', props.brand.status],
  ['Buy call', props.brand.decision],
  ['Buyer', buyers[props.brand.buyerId] ?? ''],
  ['Stocked since', String(props.brand.since)],
  ['Styles', `${props.brand.styleRecords.length} styles`],
  ['Categories', detail.value.categories.join(', ') || 'None'],
  [
    'Last year',
    props.brand.isNew
      ? 'New'
      : `${props.brand.change > 0 ? '+' : ''}${brandPct(props.brand.change)} on net sales`,
  ],
]);
function monthValue(
  index: number,
  key: 'sales' | 'change' | 'margin' | 'markdown',
) {
  const value = monthlyMetric(
    [props.brand.monthData[index]],
    key,
    props.brand.styles,
  );
  const metric = metrics.find((item) => item.key === key)!;
  return value === null ? '–' : metricValue(metric, value);
}
</script>
<template>
  <div class="scale-profile brand-profile">
    <div class="scale-profile__heading">
      <div class="scale-profile__meta">
        <span class="scale-profile__id">{{ brand.referenceId }}</span>
        <div class="scale-profile__navigation">
          <button v-rv-control
            class="rv-btn"
            type="button"
            aria-label="Previous brand"
            :disabled="index <= 0"
            @click="emit('previous')"
          >
            ‹</button
          ><span>{{ index + 1 }} of {{ count }}</span
          ><button v-rv-control
            class="rv-btn"
            type="button"
            aria-label="Next brand"
            :disabled="index >= count - 1"
            @click="emit('next')"
          >
            ›
          </button>
        </div>
      </div>
      <div class="scale-profile__name">
        <svg
          class="brand-profile__mark"
          :viewBox="mark.viewBox"
          :style="{ color: brand.color }"
          aria-hidden="true"
        >
          <path :d="mark.path" /></svg
        ><strong>{{ brand.label }}</strong
        ><span class="scale-profile__stage">{{ brand.status }}</span
        ><span
          :class="`scale-profile__stage ${brand.decision === 'Grow' ? 'active' : ''}`"
          >{{ brand.decision }}</span
        >
      </div>
      <p class="scale-profile__location">
        {{ brand.tier }} • {{ buyers[brand.buyerId] ?? '' }} • Since
        {{ brand.since }}
      </p>
    </div>
    <Tabs
      class-name="scale-profile__tabs rv-tabs--underline"
      :value="tab"
      :options="tabs"
      v-bind="{ ariaLabel: 'Brand details' }"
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
          aria-label="Buy Call"
        >
          <div class="scale-profile__section-heading">
            <h3>Buy Call</h3>
            <span>Next season's buy</span>
          </div>
          <div class="scale-profile__section-content">
            <SegmentedSwitch
              role="group"
              class-name="brand-profile__calls"
              v-bind="{ ariaLabel: 'Next season call' }"
              :value="brand.decision"
              :options="choices"
              @change="
                (v: string | number) => {
                  if (typeof v === 'string') emit('decision', v);
                }
              "
            /><small class="brand-profile__call-note">{{
              callNotes[brand.decision]
            }}</small>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Against the Portfolio"
        >
          <div class="scale-profile__section-heading">
            <h3>Against the Portfolio</h3>
            <span>Oct 2025 to Sep 2026, brands in view</span>
          </div>
          <div class="scale-profile__section-content">
            <table
              class="brand-profile__table"
              :aria-label="`${brand.label} against the portfolio on every line`"
            >
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Brand</th>
                  <th>Portfolio</th>
                  <th>Standing</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="group in detail.groups" :key="group.group"
                  ><tr class="brand-profile__group-row">
                    <td colspan="4">{{ group.group }}</td>
                  </tr>
                  <tr v-for="item in group.metrics" :key="item.metric.key">
                    <td>{{ item.metric.label }}</td>
                    <td>{{ item.value }}</td>
                    <td>{{ item.portfolio }}</td>
                    <td :class="item.tone">{{ item.standing }}</td>
                  </tr></template
                >
              </tbody>
            </table>
          </div>
        </section></template
      >
      <template v-else-if="tab === 'Styles'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Profit by Style"
        >
          <div class="scale-profile__section-heading">
            <h3>Profit by Style</h3>
            <span
              >{{ brand.styleRecords.length }} styles, {{ detail.losses }} at a
              loss, sized by orders</span
            >
          </div>
          <div class="scale-profile__section-content">
            <p v-if="!brand.styleRecords.length" class="brand-profile__empty">
              No styles yet.
            </p>
            <template v-else
              ><div
                v-for="item in detail.chart"
                :key="item.category"
                class="brand-profile__category"
              >
                <span>{{ item.category }}</span
                ><small>{{ item.minimum }}</small>
                <div
                  class="brand-profile__category-track"
                  :style="{ '--zero': `${item.zero}%` }"
                >
                  <i
                    v-for="point in item.points"
                    :key="point.name"
                    :class="point.profit < 0 ? 'loss' : 'profit'"
                    :style="{
                      left: `${point.left}%`,
                      width: `${point.size}px`,
                      height: `${point.size}px`,
                    }"
                    :title="point.title"
                  ></i>
                </div>
                <strong>{{ item.maximum }}</strong>
              </div>
              <div class="brand-profile__legend">
                Loses money Makes money
              </div></template
            >
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Every Style"
        >
          <div class="scale-profile__section-heading">
            <h3>Every Style</h3>
            <span>Contribution, best first</span>
          </div>
          <div class="scale-profile__section-content">
            <table
              class="brand-profile__table"
              :aria-label="`${brand.label} styles`"
            >
              <thead>
                <tr>
                  <th>Style</th>
                  <th>Net Sales</th>
                  <th>Orders</th>
                  <th>Profit</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="style in detail.sortedStyles" :key="style.name">
                  <td>
                    <span>{{ style.name }}</span
                    ><small>{{ style.category }}</small>
                  </td>
                  <td>{{ brandCurrency(style.net) }}</td>
                  <td>{{ number(Math.round(style.orders)) }}</td>
                  <td :class="styleProfit(style) < 0 ? 'behind' : ''">
                    {{ signed(styleProfit(style)) }}
                  </td>
                </tr>
              </tbody>
            </table>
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
          <span>Oct 2025 to Sep 2026</span>
        </div>
        <div class="scale-profile__section-content">
          <p
            v-if="!brand.monthData.length || !detail.sold"
            class="brand-profile__empty"
          >
            No sales yet.
          </p>
          <table
            v-else
            class="brand-profile__table"
            :aria-label="`${brand.label} by month`"
          >
            <thead>
              <tr>
                <th>Month</th>
                <th>Net Sales</th>
                <th>Growth on LY</th>
                <th>Gross Margin</th>
                <th>Markdown</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(_, index) in brand.monthData" :key="index">
                <td>{{ monthLabels[index] }} {{ index < 3 ? 2025 : 2026 }}</td>
                <td
                  v-for="key in [
                    'sales',
                    'change',
                    'margin',
                    'markdown',
                  ] as const"
                  :key="key"
                >
                  {{ monthValue(index, key) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section
        v-else
        class="scale-profile__section"
        role="region"
        aria-label="Details"
      >
        <div class="scale-profile__section-heading">
          <h3>Details</h3>
          <span>Who buys it and what it sells</span>
        </div>
        <div class="scale-profile__section-content">
          <dl class="scale-profile__details">
            <template v-for="[label, value] in info" :key="label"
              ><dt>{{ label }}</dt>
              <dd>{{ value }}</dd></template
            >
          </dl>
        </div>
      </section>
    </div>
    <div class="workbench-actions">
      <div class="scale-profile__footer-extra">
        <button v-rv-control
          class="rv-btn rv-btn-danger scale-profile__delete"
          data-icon="trash"
          @click="emit('remove')"
        >
          Remove</button
        ><button v-rv-control
          class="rv-btn"
          data-icon="download"
          @click="exportBrandCsv(brand, visible)"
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
