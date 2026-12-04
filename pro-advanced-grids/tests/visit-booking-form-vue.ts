import { createApp, defineComponent, h, ref } from 'vue';
import VisitBookingForm from '../src/examples/visits/vue/VisitBookingForm.vue';
import {
  facilitySites,
  facilityVisits,
} from '../src/examples/visits/data/facility-fixtures';
import '@revolist/ui/styles.scss';
import '../../composables/clickup-theme.scss';
import '../src/styles/workbench.scss';
const app = defineComponent({
  setup() {
    const result = ref('');
    return () =>
      h('main', [
        h(VisitBookingForm, {
          sites: facilitySites,
          visits: facilityVisits,
          preset: { kitchen: facilitySites[0], service: 'water', day: 20 },
          onSave: (value: unknown) => {
            result.value = JSON.stringify(value);
          },
        }),
        h('output', result.value),
      ]);
  },
});
createApp(app).mount('#app');
