<script setup lang="ts">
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
    <div class="pp-incident">
      <div class="pp-incident-icon" aria-hidden="true">!</div>
      <div>
        <h2>
          {{ t('Machine unavailable') }} · {{ scenario.outage.machineId }}
        </h2>
        <p>
          {{ t(scenario.outage.reason) }} ·
          {{ format.time(scenario.outage.start) }} →
          {{ format.time(scenario.outage.end) }} UTC
        </p>
      </div>
      <button class="pp-button pp-button-quiet" @click="$emit('discard')">
        {{ t('Discard scenario') }}
      </button>
    </div>

    <div class="pp-impact">
      <div>
        <strong>{{ scenario.direct.length }}</strong
        ><span>{{ t('Directly affected operations') }}</span>
      </div>
      <div>
        <strong>{{ scenario.downstream.length }}</strong
        ><span>{{ t('Downstream operations') }}</span>
      </div>
      <div>
        <strong>{{ scenario.orders.length }}</strong
        ><span>{{ t('Affected orders') }}</span>
      </div>
      <div>
        <strong>{{ format.money(scenario.affectedValue) }}</strong
        ><span>{{ t('Affected order value') }}</span>
      </div>
    </div>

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
      <span class="pp-chip">{{ t('What-if preview') }}</span>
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
      <span>{{
        selected
          ? t('The approved schedule stays live until you approve the preview.')
          : t('Select a proposal to preview its schedule across all views.')
      }}</span>
      <button v-if="selected" class="pp-button" @click="$emit('timeline')">
        {{ t('View timeline') }}
      </button>
      <button
        v-if="!readOnly"
        class="pp-button pp-button-primary"
        :disabled="
          !selected ||
          !!scenario.proposals.find(
            (proposal) => proposal.strategy === selected,
          )?.plan.issues.length
        "
        @click="$emit('approve')"
      >
        {{ t('Approve proposal') }}
      </button>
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
        <p v-if="proposal.plan.issues.length" class="pp-error">
          {{
            t('{count} unscheduled operations', {
              count: proposal.plan.issues.length,
            })
          }}
        </p>
        <button
          class="pp-button"
          :aria-pressed="selected === proposal.strategy"
          @click="$emit('select', proposal.strategy)"
        >
          {{
            selected === proposal.strategy
              ? t('Selected for preview')
              : t('Preview proposal')
          }}
        </button>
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
