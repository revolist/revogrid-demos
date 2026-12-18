<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { computed, ref } from 'vue';
import { Dropdown, Legend, SegmentedSwitch, Tabs } from '@revolist/ui/vue';
import { demoColors } from '../../../../../composables/demo-colors';
import { number } from '../../../shared/workbench-values';
import { answers, euros, type Company, type Flag } from '../data/scale-up-data';
import {
  companyDetail,
  companyPeerNavigation,
  canSetCompanyStage,
  exportCompanyCsv,
} from '../scale-up-details';
import { scaleQuestions, scaleStages } from '../scale-up-editor';
import { percentChange } from '../scale-up-financials';
const props = defineProps<{
  company: Company;
  index: number;
  count: number;
  provinceRank?: number;
}>();
const emit = defineEmits<{
  previous: [];
  next: [];
  edit: [];
  remove: [];
  screen: [key: Flag | 'Audited', value: string];
  stage: [value: string];
}>();
const tab = ref('Overview'),
  stageError = ref('');
const tabs = ['Overview', 'Financials', 'Hiring'].map((value) => ({
  value,
  label: value,
}));
const options = answers.map((value) => ({
  value,
  label: value,
  className: `answer-${value === 'N/A' ? 'na' : value.toLowerCase()}`,
}));
const stages = scaleStages.map((value) => ({ value, label: value }));
const detail = computed(() => companyDetail(props.company));
const navigation = computed(() =>
  companyPeerNavigation(props.index, props.count),
);
const signed = (value: number | null, suffix = '%') =>
  value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1)}${suffix}`;
const legend = [
  { id: 'up', label: 'Hired', color: demoColors.greenFill },
  { id: 'flat', label: 'Held', color: 'var(--rv-ui-surface-hover)' },
  { id: 'down', label: 'Shrank', color: 'var(--rv-ui-danger-surface)' },
];
const companyInfo = computed(() => [
  ['Province', props.company.province],
  ['City', props.company.city],
  ['Sector', props.company.sectorName],
  ['Focus', props.company.focus],
  ['Founded', String(props.company.founded)],
]);
function setStage(value: unknown) {
  if (typeof value !== 'string') return;
  if (!canSetCompanyStage(props.company, value)) {
    stageError.value = 'Clear every No in the screen first.';
    return;
  }
  stageError.value = '';
  emit('stage', value);
}
</script>
<template>
  <div class="scale-profile">
    <div class="scale-profile__heading">
      <div class="scale-profile__meta">
        <span class="scale-profile__id">{{ company.id }}</span>
        <div class="scale-profile__navigation">
          <button
            v-rv-control
            class="rv-btn"
            type="button"
            aria-label="Previous company"
            :disabled="navigation.previousDisabled"
            @click="emit('previous')"
          >
            ‹</button
          ><span>{{ navigation.label }}</span
          ><button
            v-rv-control
            class="rv-btn"
            type="button"
            aria-label="Next company"
            :disabled="navigation.nextDisabled"
            @click="emit('next')"
          >
            ›
          </button>
        </div>
      </div>
      <div class="scale-profile__name">
        <span class="scale-profile__logo">{{
          company.label[0].toUpperCase()
        }}</span
        ><strong>{{ company.label }}</strong
        ><span
          v-if="company.stage && company.stage !== 'Tracked'"
          :class="`scale-profile__stage ${company.stage === 'In Talks' ? 'active' : ''}`"
          >{{ company.stage }}</span
        >
      </div>
      <p class="scale-profile__location">
        <span
          :class="`province-flag ${company.province.toLowerCase().replaceAll(' ', '-')}`"
          aria-hidden="true"
        ></span
        >{{ company.province }} • {{ company.city }} • {{ company.sectorName }}
      </p>
    </div>
    <Tabs
      class-name="scale-profile__tabs rv-tabs--underline"
      :value="tab"
      :options="tabs"
      v-bind="{ ariaLabel: 'Company details' }"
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
          aria-label="Index Score"
        >
          <div class="scale-profile__section-heading">
            <h3>Index Score</h3>
            <span>FY25 growth, margin and scale</span>
          </div>
          <div class="scale-profile__section-content">
            <div class="scale-profile__score-top">
              <div>
                <strong class="scale-profile__score-value">{{
                  detail.score == null ? 'Not scored' : detail.score.toFixed(1)
                }}</strong
                ><small class="scale-profile__score-change">{{
                  detail.score == null || detail.previousScore == null
                    ? 'New'
                    : `${detail.score - detail.previousScore >= 0 ? '↗' : '↘'} ${signed(detail.score - detail.previousScore, '')} vs FY24`
                }}</small>
              </div>
              <div class="scale-profile__rank">
                <small v-if="index >= 0"
                  >{{ navigation.label }} in {{ company.province }}</small
                ><span>#{{ provinceRank ?? '–' }}</span>
              </div>
            </div>
            <div
              v-for="[label, value, max] in [
                ['Growth', detail.components?.growth, 50],
                ['Margin', detail.components?.margin, 30],
                ['Scale', detail.components?.scale, 20],
              ] as const"
              :key="label"
              class="scale-profile__bar-row"
            >
              <span>{{ label }}</span
              ><progress
                :aria-label="`${label} score`"
                :value="value ?? 0"
                :max="max"
              ></progress
              ><strong>{{ value == null ? '—' : value.toFixed(1) }}</strong
              ><small>of {{ max }}</small>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Screen"
        >
          <div class="scale-profile__section-heading">
            <h3>Screen</h3>
            <span>What the first call confirmed</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              v-for="[key, question] in scaleQuestions"
              :key="key"
              class="scale-profile__screen-row"
            >
              <span :title="question">{{ question }}</span
              ><SegmentedSwitch
                role="group"
                class-name="scale-profile__screen-options"
                item-class-name="scale-profile__answer"
                v-bind="{ ariaLabel: question }"
                :value="
                  key === 'Audited' ? company.audited : company.screening[key]
                "
                :options="options"
                @change="
                  (v: string | number) => {
                    if (typeof v === 'string') emit('screen', key, v);
                  }
                "
              />
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Details"
        >
          <div class="scale-profile__section-heading">
            <h3>Details</h3>
            <span>Where it runs and what it does</span>
          </div>
          <div class="scale-profile__section-content">
            <dl class="scale-profile__details">
              <template v-for="[label, value] in companyInfo" :key="label"
                ><dt>{{ label }}</dt>
                <dd>{{ value }}</dd></template
              >
              <dt>Stage</dt>
              <dd>
                <Dropdown
                  class-name="rv-select"
                  :source="stages"
                  :value="company.stage ?? 'Tracked'"
                  :config="dropdownConfig('Stage')"
                  @change="setStage"
                /><small
                  v-if="stageError"
                  class="scale-profile__error"
                  role="alert"
                  >{{ stageError }}</small
                >
              </dd>
            </dl>
          </div>
        </section></template
      >
      <template v-else-if="tab === 'Financials'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Revenue"
        >
          <div class="scale-profile__section-heading">
            <h3>Revenue</h3>
            <span>Three reported years</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              v-for="[label, value, prior] in detail.revenue"
              :key="label"
              class="scale-profile__financial-row"
            >
              <span>{{ label }}</span
              ><progress
                :aria-label="`${label} revenue`"
                :value="value ?? 0"
                :max="detail.revenueMaximum"
              ></progress
              ><strong>{{ value == null ? '—' : euros(value) }}</strong
              ><small>{{
                prior == null ? '' : signed(percentChange(value, prior))
              }}</small>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="EBITDA"
        >
          <div class="scale-profile__section-heading">
            <h3>EBITDA</h3>
            <span>Earnings and margin</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              v-for="[label, ebitda, revenue] in detail.earnings"
              :key="label"
              class="scale-profile__earnings-row"
            >
              <span>{{ label }}</span
              ><strong>{{ ebitda == null ? '—' : euros(ebitda) }}</strong
              ><small>{{
                revenue && ebitda != null
                  ? `•  ${((ebitda / revenue) * 100).toFixed(1)}% margin`
                  : ''
              }}</small>
            </div>
          </div>
        </section></template
      >
      <template v-else
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Hiring"
        >
          <div class="scale-profile__section-heading">
            <h3>Hiring</h3>
            <span>Q4 2024 to Q3 2026, one square a quarter</span>
          </div>
          <div class="scale-profile__section-content">
            <div class="scale-profile__hiring-total">
              <strong>{{
                company.staff == null ? 'None' : number(company.staff)
              }}</strong
              ><small>{{ signed(company.staffGrowth) }} in a year</small>
            </div>
            <div
              class="scale-profile__quarters"
              aria-label="Headcount trend by quarter"
            >
              <span
                v-for="(direction, i) in detail.directions"
                :key="i"
                :class="
                  direction == null
                    ? 'unknown'
                    : direction > 0
                      ? 'up'
                      : direction < 0
                        ? 'down'
                        : 'flat'
                "
              ></span>
            </div>
            <Legend label="Headcount changes" :items="legend" />
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="By Quarter"
        >
          <div class="scale-profile__section-heading">
            <h3>By Quarter</h3>
            <span>Headcount at quarter end</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              v-for="item in detail.quarters"
              :key="item.label"
              class="scale-profile__financial-row"
            >
              <span>{{ item.label }}</span
              ><progress
                :aria-label="`${item.label} headcount`"
                :value="item.value ?? 0"
                :max="detail.staffMaximum"
              ></progress
              ><strong>{{
                item.value == null ? '—' : number(item.value)
              }}</strong
              ><small>{{ item.delta == null ? '' : signed(item.delta) }}</small>
            </div>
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
          @click="exportCompanyCsv(company)"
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
