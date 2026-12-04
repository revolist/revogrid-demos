import { createApp, defineComponent, h, ref } from 'vue';
import CompanyEditForm from '../src/examples/scale-ups/vue/CompanyEditForm.vue';
import { createCompanies } from '../src/examples/scale-ups/data/scale-up-data';
import '@revolist/ui/styles.scss';
import '../../composables/clickup-theme.scss';
import '../src/styles/workbench.scss';
const companies = createCompanies();
const app = defineComponent({
  setup() {
    const result = ref('');
    return () =>
      h('main', [
        h(CompanyEditForm, {
          company: companies[0],
          companies,
          onSave: (value: unknown) => {
            result.value = JSON.stringify(value);
          },
        }),
        h('output', result.value),
        h('span', { 'data-duplicate': companies[1].label }),
      ]);
  },
});
createApp(app).mount('#app');
