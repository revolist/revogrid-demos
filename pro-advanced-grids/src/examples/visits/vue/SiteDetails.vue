<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, ref } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { Menu, MenuItem, Tabs } from '@revolist/ui/vue';
import { fixedDate } from '../../../shared/workbench-values';
import {
  services,
  type Kitchen,
  type Service,
  type Visit,
} from '../visit-model';
import { siteDetails, exportSiteHistory } from '../visit-site-details';
import { createVisitPlanColumns } from '../visit-plan-columns';
import { visitDateLabel } from '../visit-display';
import type { VisitActivity } from '../visit-activity';
const props = defineProps<{
  site: Kitchen;
  visits: Visit[];
  activities: VisitActivity[];
  compact: boolean;
}>();
const emit = defineEmits<{
  edit: [];
  remove: [];
  book: [preset: { kitchen: Kitchen; day?: number; service?: Service }];
  showVisit: [visit: Visit, anchor: HTMLElement];
}>();
const tab = ref('plan'),
  menuElement = ref<HTMLDetailsElement>();
function closeMenu() {
  if (menuElement.value) {
    menuElement.value.open = false;
    menuElement.value.querySelector<HTMLElement>('summary')?.focus();
  }
}
const details = computed(() =>
  siteDetails(props.site, props.visits, props.activities),
);
const tabs = computed(() => [
  {
    value: 'plan',
    label: 'Plan',
    id: `kitchen-plan-tab-${props.site.id}`,
    ariaControls: `kitchen-tab-panel-${props.site.id}`,
    count: details.value.plan.length,
  },
  {
    value: 'history',
    label: 'History',
    id: `kitchen-history-tab-${props.site.id}`,
    ariaControls: `kitchen-tab-panel-${props.site.id}`,
    count: details.value.history.length + details.value.changes.length,
  },
]);
const columns = computed(() =>
  createVisitPlanColumns({
    kitchen: props.site,
    visits: props.visits,
    plan: details.value.plan,
    compact: props.compact,
    showVisit: (visit, anchor) => emit('showVisit', visit, anchor),
    bookVisit: (preset) => emit('book', preset),
  }),
);
const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2);
</script>
<template>
  <div class="visit-book-editor visit-kitchen-view">
    <div class="visit-kitchen-view__description">
      <span>{{ site.address ?? '' }}</span
      ><span
        >{{ site.manager }} •
        {{
          site.volume === 'high' ? 'High activity' : 'Moderate activity'
        }}</span
      >
    </div>
    <Tabs
      :value="tab"
      :options="tabs"
      aria-label="Site details"
      class-name="visit-kitchen-tabs rv-tabs--underline"
      count-class-name="visit-kitchen-tabs__count"
      @change="(v: string | number) => (tab = String(v))"
    />
    <div
      :id="`kitchen-tab-panel-${site.id}`"
      class="visit-kitchen-content"
      role="tabpanel"
      :aria-labelledby="`kitchen-${tab}-tab-${site.id}`"
    >
      <section v-if="tab === 'plan'" class="visit-kitchen-plan">
        <div class="visit-kitchen-plan__heading">
          <div>
            <strong>Service Cycles</strong><small>{{ details.note }}</small>
          </div>
          <div
            :class="`visit-kitchen-plan__meter ${details.result.priority >= 3 ? 'bad' : details.result.priority ? 'warn' : 'good'}`"
          >
            <progress
              :aria-label="`Coverage ${details.result.onTrack} of ${details.result.total}`"
              :value="details.result.onTrack"
              :max="details.result.total"
            ></progress
            ><small
              >{{ details.result.onTrack }}/{{ details.result.total }}</small
            >
          </div>
        </div>
        <RevoGrid
          class="visit-kitchen-plan-grid"
          theme="compact"
          :row-size="55"
          :columns="columns"
          :source="details.plan"
          :style="{
            height: `${40 + details.plan.length * 55 + 2}px`,
            '--revo-grid-header-height': '40px',
          }"
          readonly
          hide-attribution
        />
      </section>
      <section v-else class="visit-kitchen-history">
        <div class="visit-kitchen-history__heading">
          <div>
            <strong>History</strong
            ><small>Signed-off visits and today’s changes</small>
          </div>
          <button v-rv-control
            class="rv-btn"
            @click="exportSiteHistory(site, details.history, details.changes)"
          >
            Export CSV
          </button>
        </div>
        <div class="visit-kitchen-history__list">
          <div
            v-for="(item, index) in details.changes"
            :key="`activity-${index}`"
            class="visit-kitchen-history__row"
          >
            <span class="visit-kitchen-history__avatar" aria-hidden="true"
              >•</span
            >
            <div class="visit-kitchen-history__copy">
              <strong>{{ item.title }}</strong
              ><small>{{ item.detail }}</small>
            </div>
            <time>Today</time>
          </div>
          <div
            v-for="(visit, index) in details.history"
            :key="`visit-${index}`"
            class="visit-kitchen-history__row"
          >
            <span class="visit-kitchen-history__avatar" aria-hidden="true">{{
              initials(visit.crew)
            }}</span>
            <div class="visit-kitchen-history__copy">
              <strong>{{ services[visit.service].label }} done</strong
              ><small v-if="visit.notes">{{ visit.notes }}</small
              ><small
                >{{ visit.crew
                }}{{ visit.report ? `  •  Report ${visit.report}` : '' }}</small
              >
            </div>
            <time>{{ visitDateLabel.format(fixedDate(visit.day)) }}</time>
          </div>
          <p v-if="!details.history.length && !details.changes.length">
            No signed-off visits yet.
          </p>
        </div>
      </section>
    </div>
    <div class="workbench-actions">
      <details ref="menuElement" class="visit-kitchen-view__menu">
        <summary v-rv-control aria-label="More actions" role="button" aria-haspopup="menu">
          ⋯
        </summary>
        <div>
          <Menu label="Site actions" @close="closeMenu"
            ><MenuItem
              @click="
                () => {
                  closeMenu();
                  emit('edit');
                }
              "
              >Edit Site</MenuItem
            ><MenuItem
              @click="
                () => {
                  closeMenu();
                  emit('remove');
                }
              "
              >Remove Site</MenuItem
            ></Menu
          >
        </div>
      </details>
      <button v-rv-control class="rv-btn" data-icon="edit" @click="emit('edit')">Edit</button
      ><button v-rv-control
        class="rv-btn rv-btn-primary primary"
        data-icon="calendar-add"
        @click="emit('book', { kitchen: site })"
      >
        Book Visit
      </button>
    </div>
  </div>
</template>
