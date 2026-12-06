<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, ref } from 'vue';
import { Menu, MenuItem, Tabs } from '@revolist/ui/vue';
import { compactMoney, money } from '../../../shared/workbench-values';
import {
  productDecisionOptions,
  productDetail,
  productWeekLabel,
  signedProductMoney,
} from '../product-detail';
import { productOwners } from '../product-editor';
import { productIcon, productMoney } from '../product-renderers';
import { promotionNames } from '../product-promotion-model';
import type { ProductGuardrails } from '../product-guardrails';
import type { Product } from '../product-model';
const props = defineProps<{
  product: Product;
  weeks: number;
  targets: ProductGuardrails;
}>();
const emit = defineEmits<{
  edit: [];
  remove: [];
  decision: [value: string | null, cap: number | null];
}>();
const tab = ref('Overview'),
  actions = ref<HTMLDetailsElement>(),
  decisions = ref<HTMLDetailsElement>(),
  caps = ref<HTMLDetailsElement>();
const detail = computed(() =>
  productDetail(props.product, props.weeks, props.targets),
);
const options = ['Overview', 'Promotions', 'Activity'].map((value) => ({
  value,
  label: value,
}));
const metrics = computed(() => {
  const h = detail.value.health,
    t = props.targets,
    target = detail.value.revenuetarget;
  return [
    [
      'Revenue',
      productMoney(h.revenue),
      `target ${compactMoney(target)}`,
      h.revenue / Math.max(1, target),
    ],
    [
      'Margin',
      `${(h.margin * 100).toFixed(1)}%`,
      `floor ${t.marginFloor}%`,
      (h.margin * 100) / Math.max(1, t.marginFloor),
    ],
    [
      'Discount',
      `${(h.discount * 100).toFixed(1)}%`,
      `ceiling ${t.discountCeiling}%`,
      t.discountCeiling / Math.max(1, h.discount * 100),
    ],
  ] as const;
});
function closeMenu(element?: HTMLDetailsElement) {
  if (!element) return;
  element.open = false;
  element.querySelector('summary')?.focus();
}
function choose(value: string | null, cap: number | null = null) {
  closeMenu(decisions.value);
  emit('decision', value, cap);
}
</script>
<template>
  <div class="scale-profile product-profile">
    <div class="product-profile__heading">
      <span
        v-if="product.photo"
        class="product-profile__photo product-photo"
        :style="{
          backgroundImage: `url(${product.photo})`,
          backgroundPosition: product.photoPosition ?? '0% 0%',
        }"
        aria-hidden="true"
      ></span
      ><span
        v-else
        class="product-profile__photo product-fallback"
        aria-hidden="true"
        v-html="productIcon(product.label)"
      ></span>
      <div class="product-profile__identity">
        <span class="scale-profile__id">{{ product.sku }}</span>
        <div class="product-profile__title">
          <strong>{{ product.label }}</strong
          ><span
            :class="`product-profile__status ${detail.status.toLowerCase().replaceAll(' ', '-')}`"
            >{{ detail.status }}</span
          >
        </div>
        <p>
          {{ product.region[0]?.toUpperCase() }}{{ product.region.slice(1) }} •
          {{ money(product.listPrice) }} •
          {{ productOwners[product.ownerId]?.name ?? 'Unassigned' }}
        </p>
      </div>
      <details ref="actions" class="product-profile__menu">
        <summary v-rv-control aria-label="Product actions" aria-haspopup="menu">⋯</summary>
        <div>
          <Menu label="Product actions" @close="() => closeMenu(actions)"
            ><MenuItem
              @click="
                () => {
                  closeMenu(actions);
                  emit('remove');
                }
              "
              >Delete product</MenuItem
            ></Menu
          >
        </div>
      </details>
    </div>
    <Tabs
      class-name="scale-profile__tabs rv-tabs--underline"
      :value="tab"
      :options="options"
      v-bind="{ ariaLabel: 'Product details' }"
      @change="
        (value: string | number) => {
          if (typeof value === 'string') tab = value;
        }
      "
    />
    <div class="scale-profile__content" role="tabpanel">
      <template v-if="tab === 'Overview'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Performance"
        >
          <div class="scale-profile__section-heading">
            <h3>Performance</h3>
            <span>{{ weeks }} weeks to Oct 11</span>
          </div>
          <div class="scale-profile__section-content">
            <div class="product-profile__stats">
              <div v-for="[label, value, note] in detail.stats" :key="label">
                <small>{{ label }}</small
                ><strong>{{ value }}</strong
                ><small>{{ note }}</small>
              </div>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="KPI Status"
        >
          <div class="scale-profile__section-heading">
            <h3>KPI Status</h3>
            <span
              >{{ detail.status
              }}{{
                detail.health.revenue
                  ? `, ${detail.health.passes.filter(Boolean).length} of 3 met, score ${detail.health.score}`
                  : ''
              }}</span
            >
          </div>
          <div class="scale-profile__section-content">
            <p v-if="!detail.health.revenue" class="product-profile__muted">
              No sales in the period.
            </p>
            <div
              v-for="([label, value, note, fraction], index) in detail.health
                .revenue
                ? metrics
                : []"
              :key="label"
              class="product-profile__kpi"
            >
              <div>
                <span>{{ label }}</span
                ><span>{{ value }}, {{ note }}</span>
              </div>
              <progress
                :class="detail.health.marks[index] ?? ''"
                :value="(detail.health.scores[index] ?? fraction * 100) / 100"
                max="1"
                :aria-label="`${label}, ${detail.health.marks[index] === 'met' ? 'met' : detail.health.marks[index] === 'near' ? 'just short' : 'missed'}`"
              ></progress>
            </div>
          </div>
        </section>
        <section class="product-profile__details" aria-label="Details">
          <small>Details</small>
          <dl class="scale-profile__details">
            <template v-for="[label, value] in detail.details" :key="label"
              ><dt>{{ label }}</dt>
              <dd>{{ value }}</dd></template
            >
          </dl>
          <small
            >Estimates use gross sales at list price for the last four
            weeks.</small
          >
        </section></template
      >
      <section
        v-else-if="tab === 'Promotions'"
        class="scale-profile__section"
        role="region"
        aria-label="Promotions"
      >
        <div class="scale-profile__section-heading">
          <h3>Promotions</h3>
          <span
            >{{ detail.events.length }} events, {{ detail.promo.length }} weeks
            on promo</span
          >
        </div>
        <div class="scale-profile__section-content">
          <table
            class="product-profile__table"
            :aria-label="`${product.label} promotions`"
          >
            <thead>
              <tr>
                <th>Event</th>
                <th>Depth</th>
                <th>Net</th>
                <th>Profit</th>
                <th>Payback</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="event in detail.events" :key="event.key">
                <td>
                  <span>{{ promotionNames[event.key] ?? event.key }}</span
                  ><small
                    >{{ productWeekLabel(event.start)
                    }}{{
                      event.end !== event.start
                        ? ` to ${productWeekLabel(event.end)}`
                        : ''
                    }}, {{ event.weeks }}
                    {{ event.weeks === 1 ? 'week' : 'weeks' }}</small
                  >
                </td>
                <td>
                  {{
                    event.gross
                      ? `${Math.round((event.discount / event.gross) * 100)}%`
                      : '–'
                  }}
                </td>
                <td>{{ productMoney(event.net) }}</td>
                <td>{{ signedProductMoney(event.profit) }}</td>
                <td :class="event.payback < 0 ? 'negative' : ''">
                  {{ signedProductMoney(event.payback) }}
                </td>
              </tr>
              <tr
                v-for="item in detail.summaries"
                :key="item.label"
                class="product-profile__summary-row"
              >
                <td>
                  <span>{{ item.label }}</span
                  ><small>{{ item.description }}</small
                  ><small v-if="item.breakdown">{{ item.breakdown }}</small>
                </td>
                <td>{{ item.depth }}</td>
                <td>{{ item.net }}</td>
                <td>{{ item.profit }}</td>
                <td :class="item.negative ? 'negative' : ''">
                  {{ item.payback }}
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
        aria-label="Activity"
      >
        <div class="scale-profile__section-heading">
          <h3>Activity</h3>
          <span>Every change, newest first</span>
        </div>
        <div class="scale-profile__section-content">
          <div
            v-for="(item, index) in product.activity"
            :key="index"
            class="product-profile__activity"
          >
            <strong>{{ item.text }}</strong
            ><small
              >{{ productOwners[item.by]?.name ?? item.by }} •
              {{ item.when }}</small
            >
          </div>
        </div>
      </section>
    </div>
    <div class="product-profile__footer">
      <button v-rv-control class="rv-btn" data-icon="edit" @click="emit('edit')">
        Edit Product
      </button>
      <details ref="decisions" class="product-profile__decision">
        <summary v-rv-control aria-haspopup="menu">Set Decision</summary>
        <div class="product-profile__decision-menu">
          <Menu label="Product decision" @close="() => closeMenu(decisions)"
            ><MenuItem
              v-for="[value, label] in productDecisionOptions"
              :key="value"
              :aria-pressed="product.decision === value"
              @click="() => choose(value)"
              >{{ label }}</MenuItem
            >
            <details ref="caps">
              <summary v-rv-control aria-haspopup="menu">Cap Discount</summary>
              <div class="product-profile__caps">
                <Menu label="Discount cap" @close="() => closeMenu(caps)"
                  ><MenuItem
                    v-for="value in [10, 15, 20, 25, 30, 35]"
                    :key="value"
                    @click="() => choose('cap', value / 100)"
                    >{{ value }}%</MenuItem
                  ></Menu
                >
              </div>
            </details>
            <MenuItem @click="() => choose(null)"
              >Clear Decision</MenuItem
            ></Menu
          >
        </div>
      </details>
    </div>
  </div>
</template>
