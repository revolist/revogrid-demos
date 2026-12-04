import { createApp, defineComponent, h, ref } from 'vue';
import SiteEditForm from '../src/examples/visits/vue/SiteEditForm.vue';
import { facilitySites } from '../src/examples/visits/data/facility-fixtures';
import '@revolist/ui/styles.scss';
import '../../composables/clickup-theme.scss';
import '../src/styles/workbench.scss';
const app = defineComponent({
  setup() {
    const result = ref('');
    return () =>
      h('main', [
        h(SiteEditForm, {
          sites: facilitySites,
          nextId: 99,
          onSave: (value: unknown) => {
            result.value = JSON.stringify(value);
          },
        }),
        h('output', result.value),
      ]);
  },
});
createApp(app).mount('#app');
