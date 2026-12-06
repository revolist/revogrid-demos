<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Tabs, SegmentedSwitch } from '@revolist/ui/vue';
import { personPortrait } from '../../../../../composables/demo-portraits';
import { number } from '../../../shared/workbench-values';
import { safeRatio } from '../campaign-detail-model';
import {
  campaignDetailPresentation,
  campaignDollars as money,
  campaignDate as date,
  campaignCurrency as currency,
} from '../campaign-detail-presentation';
import { campaignTrendChart } from '../campaign-trend-chart';
import { flags, marks } from '../campaign-model';
import type { Campaign } from '../data/campaign-fixtures';
const props = defineProps<{ row: Campaign }>();
const emit = defineEmits<{ edit: []; pause: []; remove: [] }>();
const tab = ref('Overview');
const metric = ref<'Conversions' | 'Spend'>('Conversions');
const plot = ref<HTMLElement>();
const options = ['Overview', 'Performance', 'Audience'].map((value) => ({
  value,
  label: value,
}));
const metrics = ['Conversions', 'Spend'].map((value) => ({
  value,
  label: value,
}));
const detail = computed(() => campaignDetailPresentation(props.row));
const cpa = computed(() => detail.value.cpa);
const stats = computed(() => detail.value.stats);
const weeks = computed(() => detail.value.weeks);
const buyers = computed(() => detail.value.buyers);
const definitions = computed(() =>
  tab.value === 'Overview' ? detail.value.overview : detail.value.audience,
);
let chart: ReturnType<typeof campaignTrendChart> | undefined;
let generation = 0;
watch(
  () => [tab.value, metric.value, props.row],
  async () => {
    const request = ++generation;
    chart?.destroy();
    chart = undefined;
    await nextTick();
    if (request !== generation || tab.value !== 'Performance' || !plot.value)
      return;
    chart = campaignTrendChart(
      metric.value === 'Spend' ? props.row.dailySpend : props.row.trend,
      `${props.row.label} daily ${metric.value.toLowerCase()}`,
      metric.value === 'Spend' ? money : number,
    );
    plot.value.replaceChildren(chart.element);
  },
  { immediate: true, flush: 'post' },
);
onBeforeUnmount(() => {
  generation++;
  chart?.destroy();
});
</script>
<template>
  <div class="scale-profile campaign-profile">
    <div class="campaign-profile__heading">
      <span class="scale-profile__id">{{ row.id }}</span>
      <div class="campaign-profile__identity">
        <span
          :class="`campaign-profile__icon fa-brands ${marks[row.channel] ?? ''}`"
          aria-hidden="true"
        ></span>
        <div>
          <div class="campaign-profile__title">
            <strong>{{ row.label }}</strong
            ><span
              :class="`pill ${row.status === 'Live' ? 'good' : row.status === 'Limited' ? 'warn' : row.status === 'Learning' ? 'info' : ''}`"
              >{{ row.status }}</span
            >
          </div>
          <p>
            {{ row.channel }} • {{ row.audience }} •
            {{ flags[row.market] ?? '' }} {{ row.market }}
          </p>
        </div>
      </div>
      <div class="campaign-profile__header-actions">
        <button v-rv-control class="rv-btn" data-icon="edit" @click="emit('edit')">
          Edit</button
        ><button v-rv-control class="rv-btn" @click="emit('pause')">
          {{ row.status === 'Paused' ? 'Resume' : 'Pause' }}</button
        ><button v-rv-control
          class="rv-btn rv-btn-danger"
          data-icon="trash"
          @click="emit('remove')"
        >
          Delete campaign
        </button>
      </div>
    </div>
    <Tabs
      class-name="scale-profile__tabs rv-tabs--underline"
      :value="tab"
      :options="options"
      v-bind="{ ariaLabel: 'Campaign details' }"
      @change="
        (value: string | number) => {
          if (typeof value === 'string') {
            tab = value;
            metric = 'Conversions';
          }
        }
      "
    />
    <div class="scale-profile__content" role="tabpanel">
      <section
        v-if="tab === 'Overview'"
        class="scale-profile__section"
        role="region"
        aria-label="Last 30 Days"
      >
        <div class="scale-profile__section-heading">
          <h3>Last 30 Days</h3>
          <span>Sep 6 to Oct 5</span>
        </div>
        <div class="scale-profile__section-content">
          <div class="campaign-profile__stats">
            <div v-for="[label, value, detail] in stats" :key="label">
              <small>{{ label }}</small
              ><strong>{{ value }}</strong
              ><small
                :class="
                  (label === 'Conversions' && detail.startsWith('-')) ||
                  (label === 'CPA' && detail.startsWith('+'))
                    ? 'campaign-change-bad'
                    : (label === 'Conversions' && detail.startsWith('+')) ||
                        (label === 'CPA' && detail.startsWith('-'))
                      ? 'campaign-change-good'
                      : ''
                "
                >{{ detail }}</small
              >
            </div>
          </div>
        </div>
      </section>
      <template v-if="tab === 'Performance'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Daily Trend"
        >
          <div
            class="scale-profile__section-heading campaign-profile__trend-heading"
          >
            <h3>Daily Trend</h3>
            <span>Sep 6 to Oct 5</span>
            <div class="campaign-profile__trend-controls">
              <SegmentedSwitch
                :value="metric"
                :options="metrics"
                role="group"
                v-bind="{ ariaLabel: 'Daily trend metric' }"
                @change="
                  (value: string | number) => {
                    if (value === 'Conversions' || value === 'Spend')
                      metric = value;
                  }
                "
              />
            </div>
          </div>
          <div class="scale-profile__section-content">
            <div ref="plot"></div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Weekly Breakdown"
        >
          <div class="scale-profile__section-heading">
            <h3>Weekly Breakdown</h3>
            <span>Weeks sum to the totals</span>
          </div>
          <div class="scale-profile__section-content">
            <table
              class="campaign-profile__table"
              :aria-label="`${row.label} weekly performance`"
            >
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Spend</th>
                  <th>Conv.</th>
                  <th>CPA</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="week in weeks" :key="week.start">
                  <td>{{ date(week.start) }} to {{ date(week.end) }}</td>
                  <td>{{ money(week.spend) }}</td>
                  <td>{{ number(week.conversions) }}</td>
                  <td>
                    {{
                      safeRatio(week.spend, week.conversions) === null
                        ? '–'
                        : currency.format(
                            safeRatio(week.spend, week.conversions)!,
                          )
                    }}
                  </td>
                </tr>
                <tr class="campaign-profile__total">
                  <td>30 days</td>
                  <td>{{ money(row.spend) }}</td>
                  <td>{{ number(row.conversions) }}</td>
                  <td>{{ cpa === null ? '–' : currency.format(cpa) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section></template
      >
      <section
        v-if="tab === 'Audience'"
        class="scale-profile__section"
        role="region"
        aria-label="Member Mix"
      >
        <div class="scale-profile__section-heading">
          <h3>Member Mix</h3>
          <span>{{ number(row.conversions) }} conversions, last 30 days</span>
        </div>
        <div class="scale-profile__section-content">
          <div class="campaign-profile__buyer-bar">
            <i
              :style="{ width: `${Math.max(0, Math.min(100, row.buyers))}%` }"
            ></i>
          </div>
          <div class="campaign-profile__buyer-row">
            <span>New members</span><strong>{{ number(buyers) }}</strong
            ><small>{{
              row.conversions ? `${Math.round(row.buyers)}%` : '–'
            }}</small>
          </div>
          <div class="campaign-profile__buyer-row">
            <span>Returning members</span
            ><strong>{{ number(Math.max(0, row.conversions - buyers)) }}</strong
            ><small>{{
              row.conversions ? `${Math.round(100 - row.buyers)}%` : '–'
            }}</small>
          </div>
        </div>
      </section>
      <template v-if="tab !== 'Performance'"
        ><section
          v-for="section in definitions"
          :key="section.title"
          class="campaign-profile__definitions"
          :aria-label="section.title"
        >
          <small>{{ section.title }}</small>
          <dl class="scale-profile__details">
            <template v-for="[name, value] in section.items" :key="name"
              ><dt>{{ name }}</dt>
              <dd>
                <img
                  v-if="name === 'Owner' && value !== 'Unassigned'"
                  class="campaign-owner-photo"
                  :src="personPortrait(value)"
                  alt=""
                />{{ value }}
              </dd></template
            >
          </dl>
        </section></template
      >
    </div>
  </div>
</template>
