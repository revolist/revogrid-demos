import { createApp, h, ref } from 'vue';
import { Alert } from '@revolist/ui/vue';
import ProductionPlanner from './ProductionPlanner.vue';
import { pushPlannerAnalytics } from './analytics.ts';
import { demoBreakdown, makeProductionData } from './model/fixtures.ts';
import {
  createProductionPlanner,
  localPlannerPersistence,
  type ChangeEntry,
  type SavedPlan,
} from './model/planner.ts';

const params = new URLSearchParams(location.search);
const embedded = params.get('embed') === '1';
const readOnly = params.get('readonly') === '1';
const size = Number(params.get('operations'));
const benchmark = [200, 1_000, 10_000].includes(size);
const data = makeProductionData(benchmark ? size : 250);
const storageKey = 'revo-production-planner:v1:northline';
const adapter =
  embedded || benchmark
    ? undefined
    : localPlannerPersistence(
        {
          getItem: (key) => localStorage.getItem(key),
          setItem: (key, value) => localStorage.setItem(key, value),
        },
        storageKey,
      );
let restored = true;
let planner: ReturnType<typeof createProductionPlanner>;
try {
  planner = createProductionPlanner({ data, readOnly, persistence: adapter });
} catch {
  restored = false;
  planner = createProductionPlanner({
    data,
    readOnly,
    persistence: adapter && { load: () => null, save: adapter.save },
  });
}

const revision = ref(0);
const workspace = () =>
  h(ProductionPlanner, {
    planner,
    downtime: demoBreakdown,
    embedded,
    integrationExampleUrl: './production.html?embed=1&readonly=1',
    brand: embedded
      ? {
          name: 'ForgeWorks ERP',
          site: 'East Plant',
          initials: 'F',
          accent: '#2858a1',
        }
      : undefined,
    messages:
      params.get('locale') === 'es'
        ? {
            'Production planning': 'Planificación de producción',
            'Production orders': 'Órdenes de producción',
          }
        : undefined,
    locale: params.get('locale') === 'es' ? 'es-ES' : 'en-US',
    onAnalytics: pushPlannerAnalytics,
    onChange: (_entry: ChangeEntry, state: SavedPlan) => {
      revision.value = state.revision;
    },
  });

createApp({
  render: () =>
    h('div', [
      embedded
        ? h('header', { class: 'pp-host' }, [
            h('a', { href: './production.html' }, 'ForgeWorks ERP'),
            h('span', 'Operations / East Plant / Planning'),
            h(
              'span',
              `Host revision ${revision.value} · ${readOnly ? 'View access' : 'Planner access'}`,
            ),
          ])
        : null,
      !restored
        ? h(Alert, {
            role: 'alert',
            tone: 'warning',
            description:
              'The saved schedule could not be loaded. The original plan is active.',
          })
        : null,
      workspace(),
    ]),
}).mount('#production-app');
