<script setup lang="ts">
import { Alert, Badge, Button, MetricPanel } from '@revolist/ui/vue';
import type { simulateBreakdown } from './model/scenarios.ts';
import type { Strategy } from './model/types.ts';
import type { Translate, viewFormatters } from './view-model.ts';
import { percent } from './view-model.ts';

defineProps<{
  scenario: ReturnType<typeof simulateBreakdown>;
  selected: Strategy | null;
  readOnly: boolean;
  format: ReturnType<typeof viewFormatters>;
  t: Translate;
}>();

defineEmits<{
  select: [strategy: Strategy];
  discard: [];
  approve: [];
  timeline: [];
}>();

const labels = {
  delivery: 'Minimize delivery delays',
  overtime: 'Minimize overtime costs',
  balance: 'Balance machine utilization',
} as const;

const policies = {
  delivery: 'Prioritizes commitments and the earliest feasible finish.',
  overtime: 'Prefers qualified regular-shift capacity.',
  balance: 'Favors less-loaded machines within a limited delay window.',
} as const;
</script>

<template>
  <div class="pp-scenario">
    <Alert
      tone="warning"
      :title="t('Machine unavailable') + ' · ' + scenario.outage.machineId"
      :description="`${t(scenario.outage.reason)} · ${format.time(scenario.outage.start)} → ${format.time(scenario.outage.end)} UTC`"
    >
      <template #actions>
        <Button variant="ghost" size="compact" @click="$emit('discard')">
          {{ t('Discard scenario') }}
        </Button>
      </template>
    </Alert>

    <MetricPanel
      class-name="pp-impact"
      :label="t('Outage impact')"
      :items="[
        {
          label: t('Directly affected operations'),
          value: scenario.direct.length,
        },
        {
          label: t('Downstream operations'),
          value: scenario.downstream.length,
        },
        { label: t('Affected orders'), value: scenario.orders.length },
        {
          label: t('Affected order value'),
          value: format.money(scenario.affectedValue),
        },
      ]"
    />

    <div class="pp-section-heading">
      <div>
        <h2>{{ t('Recovery proposals') }}</h2>
        <p>
          {{
            t(
              'Compare three feasible-slot heuristics against waiting for repair.',
            )
          }}
        </p>
      </div>
      <Badge variant="accent">{{ t('What-if preview') }}</Badge>
    </div>

    <div class="pp-wait">
      <strong>{{ t('Wait for repair') }}</strong>
      <span>{{
        t('{count} late orders', { count: scenario.wait.metrics.delayed })
      }}</span>
      <span>{{
        t('{hours} h total lateness', {
          hours: scenario.wait.metrics.delayHours,
        })
      }}</span>
      <span>{{
        t('{value} at risk', {
          value: format.money(scenario.wait.metrics.valueAtRisk),
        })
      }}</span>
      <span v-if="scenario.wait.metrics.unplanned">{{
        t('{count} unscheduled orders', {
          count: scenario.wait.metrics.unplanned,
        })
      }}</span>
    </div>

    <div class="pp-approve">
      <span class="pp-approve-note">{{
        selected
          ? t('The approved schedule stays live until you approve the preview.')
          : t('Select a proposal to preview its schedule across all views.')
      }}</span>
      <Button v-if="selected" size="compact" @click="$emit('timeline')">
        {{ t('View timeline') }}
      </Button>
      <Button
        v-if="!readOnly"
        variant="primary"
        :disabled="
          !selected ||
          !!scenario.proposals.find(
            (proposal) => proposal.strategy === selected,
          )?.plan.issues.length
        "
        @click="$emit('approve')"
      >
        {{ t('Approve proposal') }}
      </Button>
    </div>

    <div class="pp-cards">
      <article
        v-for="proposal in scenario.proposals"
        :key="proposal.strategy"
        class="pp-option"
        :class="{ 'pp-option-selected': selected === proposal.strategy }"
        :data-testid="`proposal-${proposal.strategy}`"
      >
        <h3>{{ t(labels[proposal.strategy]) }}</h3>
        <p>{{ t(policies[proposal.strategy]) }}</p>
        <dl>
          <div>
            <dt>{{ t('Late orders') }}</dt>
            <dd>{{ proposal.metrics.delayed }}</dd>
          </div>
          <div>
            <dt>{{ t('Total lateness') }}</dt>
            <dd>
              {{ t('{hours} h', { hours: proposal.metrics.delayHours }) }}
            </dd>
          </div>
          <div>
            <dt>{{ t('Order value at risk') }}</dt>
            <dd>{{ format.money(proposal.metrics.valueAtRisk) }}</dd>
          </div>
          <div>
            <dt>{{ t('Overtime cost') }}</dt>
            <dd>{{ format.money(proposal.metrics.overtime) }}</dd>
          </div>
          <div>
            <dt>{{ t('Busiest machine') }}</dt>
            <dd>{{ percent(proposal.metrics.busiestMachine) }}</dd>
          </div>
          <div>
            <dt>{{ t('Reassigned operations') }}</dt>
            <dd>{{ proposal.reassigned }}</dd>
          </div>
        </dl>
        <Alert
          v-if="proposal.plan.issues.length"
          tone="warning"
          :description="
            t('{count} unscheduled operations', {
              count: proposal.plan.issues.length,
            })
          "
        />
        <Button
          size="compact"
          :aria-pressed="selected === proposal.strategy"
          @click="$emit('select', proposal.strategy)"
        >
          {{
            selected === proposal.strategy
              ? t('Selected for preview')
              : t('Preview proposal')
          }}
        </Button>
      </article>
    </div>

    <div class="pp-detail-columns">
      <section>
        <h3>{{ t('Customer impact if we wait') }}</h3>
        <div class="pp-table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ t('Order / customer') }}</th>
                <th>{{ t('Current finish (UTC)') }}</th>
                <th>{{ t('Forecast (UTC)') }}</th>
                <th>{{ t('Finish slip') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in scenario.orders" :key="entry.order.id">
                <th scope="row">
                  {{ entry.order.id }} <span>{{ entry.order.customer }}</span>
                </th>
                <td>
                  {{ entry.before === null ? '—' : format.time(entry.before) }}
                </td>
                <td>
                  {{
                    entry.after === null
                      ? t('Unscheduled')
                      : format.time(entry.after)
                  }}
                </td>
                <td>
                  {{
                    entry.deferredBy === null
                      ? '—'
                      : t('{hours} h', { hours: entry.deferredBy / 2 })
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h3>{{ t('Compatible alternative machines') }}</h3>
        <ul class="pp-alternatives">
          <li
            v-for="{ operation, compatible } in scenario.alternatives"
            :key="operation.id"
          >
            <strong>{{ operation.orderId }} · {{ t(operation.name) }}</strong>
            <span>{{
              compatible.map(({ id }) => id).join(' · ') ||
              t('No compatible machines')
            }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
