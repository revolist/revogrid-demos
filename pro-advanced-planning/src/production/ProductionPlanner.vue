<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import {
  Alert,
  Badge,
  Button,
  Dialog,
  MetricPanel,
  SearchInput,
} from '@revolist/ui/vue';
import timelineIcon from '@fortawesome/fontawesome-free/svgs/solid/chart-gantt.svg?url';
import ordersIcon from '@fortawesome/fontawesome-free/svgs/solid/list-check.svg?url';
import capacityIcon from '@fortawesome/fontawesome-free/svgs/solid/industry.svg?url';
import workloadIcon from '@fortawesome/fontawesome-free/svgs/solid/chart-column.svg?url';
import scenarioIcon from '@fortawesome/fontawesome-free/svgs/solid/code-branch.svg?url';
import historyIcon from '@fortawesome/fontawesome-free/svgs/solid/clock-rotate-left.svg?url';
import { type PlannerAnalytics } from './analytics.ts';
import { planMetrics } from './model/metrics.ts';
import type {
  ChangeEntry,
  ProductionPlanner,
  SavedPlan,
} from './model/planner.ts';
import type { Downtime, Order, Strategy } from './model/types.ts';
import { slotsPerDay } from './model/types.ts';
import {
  asIso,
  percent,
  toSlot,
  translator,
  viewFormatters,
} from './view-model.ts';
import ScenarioComparison from './ScenarioComparison.vue';
import WorkspaceViews from './WorkspaceViews.vue';
import '@revolist/ui/styles.css';
import '@revolist/gantt/styles.css';
import '@revolist/scheduler/styles.css';
import './production.css';

const props = withDefaults(
  defineProps<{
    planner: ProductionPlanner;
    downtime: Downtime;
    brand?: { name: string; site: string; initials?: string; accent?: string };
    messages?: Record<string, string>;
    locale?: string;
    embedded?: boolean;
    integrationExampleUrl?: string;
  }>(),
  { locale: 'en-US', integrationExampleUrl: '?embed=1&readonly=1' },
);

const emit = defineEmits<{
  analytics: [detail: PlannerAnalytics];
  change: [entry: ChangeEntry, state: SavedPlan];
}>();

const navigation = [
  {
    id: 'timeline',
    title: 'Production timeline',
    icon: timelineIcon,
    description: 'Operation sequence and dependencies',
  },
  {
    id: 'orders',
    title: 'Production orders',
    icon: ordersIcon,
    description: 'Customer commitments and material readiness',
  },
  {
    id: 'capacity',
    title: 'Machine capacity',
    icon: capacityIcon,
    description: 'Drag an operation to a compatible machine or time slot',
  },
  {
    id: 'workload',
    title: 'Workload & utilization',
    icon: workloadIcon,
    description:
      'Booked and available machine hours across the reporting window',
  },
  {
    id: 'scenario',
    title: 'Scenario comparison',
    icon: scenarioIcon,
    description: 'Compare recovery plans before approving a revision',
  },
  {
    id: 'history',
    title: 'Change history',
    icon: historyIcon,
    description: 'Approved changes to the production schedule',
  },
] as const;
const t = computed(() => translator(props.messages));
const view = ref<(typeof navigation)[number]['id']>('timeline');
const currentView = computed(
  () => navigation.find(({ id }) => id === view.value)!,
);
const saved = shallowRef(props.planner.state);
const scenario = shallowRef(props.planner.pending);
const selected = ref<Strategy | null>(null);
const query = ref('');
const week = ref(0);
const notice = ref('');
const problem = ref('');
const integrationOpen = ref(false);
const integrationTrigger = shallowRef<HTMLElement>();
const data = computed(() => ({
  ...props.planner.data,
  orders: saved.value.orders,
}));
const candidate = computed(() =>
  scenario.value?.proposals.find(({ strategy }) => strategy === selected.value),
);
const activePlan = computed(() => candidate.value?.plan ?? saved.value.plan);
const breakdownApproved = computed(() =>
  saved.value.plan.outages.some(
    ({ machineId, start, end }) =>
      machineId === props.downtime.machineId &&
      start === props.downtime.start &&
      end === props.downtime.end,
  ),
);
const locked = computed(() => props.planner.readOnly || !!scenario.value);
const format = computed(() => viewFormatters(props.locale, data.value));
const brand = computed(
  () =>
    props.brand ?? {
      name: 'Northline',
      site: 'Plant 01',
      initials: 'N',
      accent: '#08796a',
    },
);
const preview = computed(() =>
  candidate.value ? t.value('Proposal preview') : t.value('Live schedule'),
);
const weekStart = computed(() => week.value * 7 * slotsPerDay);
const weekEnd = computed(() =>
  Math.min(data.value.horizon - 1, weekStart.value + 7 * slotsPerDay - 1),
);
const maxWeek = computed(() =>
  Math.floor((data.value.horizon - 1) / (7 * slotsPerDay)),
);
const machineName = computed(
  () =>
    data.value.machines.find(({ id }) => id === props.downtime.machineId)
      ?.name ?? props.downtime.machineId,
);
const metrics = computed(() => {
  const values =
    candidate.value?.metrics ?? planMetrics(data.value, activePlan.value);
  const conflicts =
    scenario.value && !candidate.value
      ? scenario.value.direct.length
      : values.capacityConflicts;
  return [
    {
      label: t.value('On-time delivery'),
      value: percent(values.onTime),
      valueTone: 'positive',
    },
    {
      label: t.value('Machine utilization'),
      value: percent(values.utilization),
    },
    {
      label: t.value('Delayed orders'),
      value: values.delayed,
      valueTone: values.delayed ? 'negative' : 'neutral',
    },
    {
      label: t.value('Capacity conflicts'),
      value: conflicts,
      valueTone: conflicts ? 'negative' : 'neutral',
    },
    {
      label: t.value('Overtime cost'),
      value: format.value.money(values.overtime),
    },
    {
      label: t.value('Order value at risk'),
      value: format.value.money(values.valueAtRisk),
      valueTone: values.valueAtRisk ? 'negative' : 'neutral',
    },
  ] as const;
});
const actions: Record<ChangeEntry['kind'], string> = {
  approve: 'Proposal approved',
  move: 'Operation moved',
  'edit-order': 'Order commitment edited',
  undo: 'Change undone',
  redo: 'Change redone',
  rollback: 'Original schedule restored',
  reset: 'Workspace reset',
  load: 'Schedule loaded',
};
const labels = {
  delivery: 'Minimize delivery delays',
  overtime: 'Minimize overtime costs',
  balance: 'Balance machine utilization',
} as const;

const unsubscribe = props.planner.subscribe((entry, state) => {
  saved.value = state;
  scenario.value = undefined;
  selected.value = null;
  notice.value = t.value(actions[entry.kind]);
  emit('change', entry, state);
});
onUnmounted(unsubscribe);

function track(action: PlannerAnalytics['action'], strategy?: Strategy) {
  emit('analytics', { action, strategy });
}
onMounted(() => track('demo_opened'));

function perform(action: () => void) {
  notice.value = '';
  problem.value = '';
  try {
    action();
  } catch (error) {
    problem.value = t.value(
      error instanceof Error ? error.message : 'Schedule update failed',
    );
  }
}

function simulate() {
  perform(() => {
    scenario.value = props.planner.simulate(props.downtime);
    selected.value = null;
    view.value = 'scenario';
    track('breakdown_simulated');
    for (const proposal of scenario.value.proposals)
      track('alternative_generated', proposal.strategy);
  });
}

function discard() {
  props.planner.discard();
  scenario.value = undefined;
  selected.value = null;
  view.value = 'timeline';
  notice.value = t.value('Scenario discarded');
}

function approve() {
  const strategy = selected.value;
  if (!strategy) return;
  perform(() => {
    props.planner.approve(strategy);
    track('proposal_approved', strategy);
    view.value = 'timeline';
  });
}

function editOrder(id: string, field: string, rawValue: unknown) {
  perform(() => {
    const value = String(rawValue).trim();
    if (field === 'priority') {
      if (!/^[123]$/.test(value)) throw new Error('Enter priority 1, 2 or 3');
      props.planner.editOrder(id, {
        priority: Number(value) as Order['priority'],
      });
    }
    if (field === 'due') {
      const match = /^\d{4}-\d{2}-\d{2}T\d{2}:(?:00|30)$/.test(value);
      const slot = match ? toSlot(data.value, `${value}:00Z`) : NaN;
      const canonical = Number.isFinite(slot)
        ? asIso(data.value, slot).slice(0, 16)
        : '';
      if (value !== canonical || slot < 0 || !canonical)
        throw new Error('Use YYYY-MM-DDTHH:MM UTC in 30-minute increments');
      props.planner.editOrder(id, { due: slot });
    }
  });
}

function openIntegration(event: MouseEvent) {
  integrationTrigger.value = event.currentTarget as HTMLElement;
  integrationOpen.value = true;
  track('integration_example_opened');
}

function closeIntegration() {
  integrationOpen.value = false;
}

function reset() {
  perform(() => {
    props.planner.reset();
    query.value = '';
    week.value = 0;
    view.value = 'timeline';
  });
}
</script>

<template>
  <div
    class="pp-app"
    :class="{ 'pp-embedded': embedded }"
    data-theme="light"
    :style="{ '--pp-brand-accent': brand.accent }"
  >
    <aside
      class="pp-sidebar"
      data-theme="dark"
      :aria-label="t('Workspace navigation')"
    >
      <div class="pp-brand">
        <span class="pp-brand-mark" aria-hidden="true">{{
          brand.initials || brand.name.slice(0, 1)
        }}</span>
        <div>
          <strong>{{ brand.name }}</strong
          ><span>{{ t('Manufacturing') }}</span>
        </div>
      </div>
      <div class="pp-site">
        <img :src="capacityIcon" alt="" /><span>{{ brand.site }}</span
        ><span class="pp-sidebar-dot"></span>
      </div>
      <nav :aria-label="t('Planner views')">
        <Button
          v-for="item in navigation"
          variant="ghost"
          class-name="pp-nav-item"
          :key="item.id"
          :aria-current="item.id === view ? 'page' : undefined"
          @click="view = item.id"
        >
          <img :src="item.icon" alt="" />{{ t(item.title) }}
        </Button>
      </nav>
      <div class="pp-sidebar-footer">
        <i></i>{{ t('Plant calendar · UTC') }}
      </div>
    </aside>

    <main class="pp-main">
      <header class="pp-top">
        <div class="pp-crumb">
          {{ t('Operations') }} <span aria-hidden="true">/</span>
          <strong>{{ t('Production planning') }}</strong>
        </div>
        <Button variant="ghost" size="compact" @click="openIntegration">
          <span aria-hidden="true">↗</span> {{ t('Embed in your ERP') }}
        </Button>
      </header>

      <div class="pp-content">
        <div class="pp-title">
          <div>
            <div class="pp-title-meta">
              <Badge variant="accent">{{ preview }}</Badge>
              <span>{{
                t('Revision {revision}', { revision: saved.revision })
              }}</span>
              <Badge v-if="planner.readOnly" variant="neutral">{{
                t('Read-only')
              }}</Badge>
            </div>
            <h1>{{ t('Production planning') }}</h1>
            <p>
              {{
                t(
                  '{orders} orders · {operations} operations · {machines} machines',
                  {
                    orders: data.orders.length,
                    operations: data.operations.length,
                    machines: data.machines.length,
                  },
                )
              }}
            </p>
          </div>
          <Button
            variant="primary"
            size="large"
            class-name="pp-simulate"
            :disabled="breakdownApproved"
            @click="simulate"
          >
            <img :src="scenarioIcon" alt="" />
            {{
              t(
                breakdownApproved
                  ? 'Breakdown already scheduled'
                  : 'Simulate machine breakdown',
              )
            }}
          </Button>
        </div>

        <MetricPanel
          class-name="pp-kpis"
          :label="t('Production KPIs')"
          :items="metrics"
        />

        <Alert
          v-if="problem"
          role="alert"
          tone="danger"
          :description="problem"
        />
        <Alert
          v-else-if="notice"
          role="status"
          tone="success"
          :description="notice"
        />
        <Alert
          v-if="activePlan.issues.length && view !== 'scenario'"
          role="status"
          tone="warning"
          :description="
            t('{count} unscheduled operations', {
              count: activePlan.issues.length,
            })
          "
        />

        <section class="pp-panel" :aria-label="t(currentView.title)">
          <div class="pp-panel-heading">
            <div>
              <h2>{{ t(currentView.title) }}</h2>
              <p>
                {{
                  t(
                    view === 'capacity' && locked
                      ? 'Machine assignments and downtime'
                      : currentView.description,
                  )
                }}
              </p>
            </div>
            <div
              class="pp-panel-actions"
              v-if="
                view === 'orders' || view === 'timeline' || view === 'capacity'
              "
            >
              <SearchInput
                v-if="view !== 'capacity'"
                v-model="query"
                root-class-name="pp-order-search"
                type="search"
                :aria-label="t('Filter orders')"
                :placeholder="t('Find an order…')"
              />
              <div v-if="view !== 'orders'" class="pp-week">
                <Button
                  size="compact"
                  :disabled="week === 0"
                  :aria-label="t('Previous week')"
                  @click="week--"
                >
                  ‹
                </Button>
                <span class="pp-week-label"
                  >{{ format.date(weekStart) }}–{{ format.date(weekEnd) }}</span
                >
                <Button
                  size="compact"
                  :disabled="week === maxWeek"
                  :aria-label="t('Next week')"
                  @click="week++"
                >
                  ›
                </Button>
              </div>
            </div>
          </div>

          <div
            v-if="scenario && view !== 'scenario' && view !== 'history'"
            class="pp-preview"
          >
            <span
              ><i></i
              >{{
                candidate
                  ? t(labels[candidate.strategy])
                  : t('Outage impact on the live plan')
              }}</span
            >
            <Button size="compact" @click="view = 'scenario'">
              {{ t('Back to comparison') }}
            </Button>
          </div>

          <ScenarioComparison
            v-if="view === 'scenario' && scenario"
            :scenario="scenario"
            :selected="selected"
            :read-only="planner.readOnly"
            :format="format"
            :t="t"
            @select="(strategy) => (selected = strategy)"
            @discard="discard"
            @approve="approve"
            @timeline="view = 'timeline'"
          />
          <div v-else-if="view === 'scenario'" class="pp-empty">
            <h3>{{ t('No scenario in review') }}</h3>
            <p>
              {{
                t(
                  breakdownApproved
                    ? 'The approved schedule includes the breakdown on {machine}.'
                    : 'Simulate a {hours}-hour outage on {machine} to assess orders and compare recovery options.',
                  {
                    machine: machineName,
                    hours: (downtime.end - downtime.start) / 2,
                  },
                )
              }}
            </p>
            <Button
              v-if="!breakdownApproved"
              variant="primary"
              @click="simulate"
            >
              {{ t('Simulate machine breakdown') }}
            </Button>
          </div>
          <div v-else-if="view === 'history'" class="pp-history">
            <p v-if="!saved.history.length">
              {{
                t(
                  'The original schedule is active. Approved changes will appear here.',
                )
              }}
            </p>
            <ol>
              <li
                v-for="entry in [...saved.history].reverse()"
                :key="entry.revision"
              >
                <strong>{{ t(actions[entry.kind]) }}</strong>
                <span
                  >{{ t('Revision {revision}', { revision: entry.revision })
                  }}<template v-if="entry.subject">
                    ·
                    {{
                      t(labels[entry.subject as Strategy] ?? entry.subject)
                    }}</template
                  ></span
                >
                <time :datetime="new Date(entry.timestamp).toISOString()"
                  >{{
                    new Date(entry.timestamp).toLocaleString(locale, {
                      timeZone: 'UTC',
                    })
                  }}
                  UTC</time
                >
              </li>
            </ol>
          </div>
          <WorkspaceViews
            v-else
            :view="view"
            :plan="activePlan"
            :data="data"
            :impact="scenario"
            :week="week"
            :query="view === 'capacity' ? '' : query"
            :read-only="locked"
            :locale="locale"
            :t="t"
            @edit-order="editOrder"
            @move="
              (operationId, machineId, start) =>
                perform(() => planner.move({ operationId, machineId, start }))
            "
          />

          <footer class="pp-panel-footer">
            <span v-if="view === 'timeline' && scenario" class="pp-legend"
              ><i></i>{{ t('Direct impact') }} <i></i
              >{{ t('Downstream') }}</span
            >
            <span v-else-if="view === 'orders'">{{
              t('Double-click priority or due date to edit. Dates use UTC.')
            }}</span>
            <span v-else-if="view === 'workload'">{{
              t('Reporting window: {start}–{end} UTC', {
                start: format.date(0),
                end: format.date(data.reportingEnd - 1),
              })
            }}</span>
            <span v-else>{{ t('All schedule times in UTC') }}</span>
            <div v-if="!planner.readOnly" class="pp-footer-actions">
              <Button
                variant="ghost"
                size="compact"
                :disabled="!planner.canUndo || !!scenario"
                @click="perform(planner.undo)"
              >
                {{ t('Undo') }}
              </Button>
              <Button
                variant="ghost"
                size="compact"
                :disabled="!planner.canRedo || !!scenario"
                @click="perform(planner.redo)"
              >
                {{ t('Redo') }}
              </Button>
              <Button
                variant="ghost"
                size="compact"
                :disabled="!planner.canRollback || !!scenario"
                @click="perform(planner.rollback)"
              >
                {{ t('Roll back to original') }}
              </Button>
              <Button variant="ghost" size="compact" @click="reset">
                {{ t('Reset demo') }}
              </Button>
            </div>
          </footer>
        </section>
      </div>
    </main>

    <Dialog
      :open="integrationOpen"
      :title="t('Embed in your ERP')"
      :close-label="t('Close integration details')"
      :on-close="closeIntegration"
      :return-focus="integrationTrigger"
    >
      <div class="pp-integration-details">
        <p>
          {{
            t(
              'Provide your orders, operation routes, machines and shifts. The planner owns the schedule and sends each committed revision back to your application.',
            )
          }}
        </p>
        <dl>
          <dt>{{ t('Application-owned data') }}</dt>
          <dd>
            {{
              t(
                'TypeScript planner, configurable constraints and a replaceable persistence adapter.',
              )
            }}
          </dd>
          <dt>{{ t('Supported hosts') }}</dt>
          <dd>
            {{
              t(
                'Vue component and a self-hosted frame for React, Angular and plain HTML.',
              )
            }}
          </dd>
          <dt>{{ t('Self-hosting') }}</dt>
          <dd>
            {{
              t(
                'Build the static workspace and serve it on your own origin. Configure the host data, brand and permissions.',
              )
            }}
          </dd>
        </dl>
      </div>
      <template #footer>
        <div class="pp-integration-actions">
          <Button
            :href="integrationExampleUrl"
            @click="track('integration_example_opened')"
            >{{ t('Open embedded example') }}</Button
          >
          <Button
            variant="primary"
            href="mailto:contact@revolist.eu?subject=Production%20planning%20integration"
            @click="track('consultation_requested')"
            >{{ t('Request integration consultation') }}</Button
          >
        </div>
      </template>
    </Dialog>
  </div>
</template>
