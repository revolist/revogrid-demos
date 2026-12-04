import { createApp, defineComponent, h, ref } from 'vue';
import SupplierQualityDetails from '../src/examples/supplier-quality/vue/SupplierQualityDetails.vue';
import { initial } from '../src/examples/supplier-quality/data/supplier-quality-data';
import SupplierQualityEditForm from '../src/examples/supplier-quality/vue/SupplierQualityEditForm.vue';
import '@revolist/ui/styles.scss';
import '../src/styles/workbench.scss';
import '../src/examples/job-schedule/styles/job-schedule-framework.scss';
const Fixture = defineComponent({
  setup() {
    const result = ref('');
    const view = ref('form');
    return () =>
      h('section', { class: 'workbench workbench--supplier-quality' }, [
        h('output', { 'aria-label': 'Result' }, result.value),
        h(
          'button',
          {
            onClick: () => {
              view.value = 'details';
            },
          },
          'details',
        ),
        h(
          'button',
          {
            onClick: () => {
              view.value = 'form';
            },
          },
          'form',
        ),
        h('div', { class: 'workbench-dialog', open: '' }, [
          view.value === 'form'
            ? h(SupplierQualityEditForm, {
                initialDivision: 'Packaging',
                initialTier: 'Core',
                onSave: (value) => {
                  result.value = JSON.stringify(value);
                },
                onCancel: () => {
                  result.value = 'cancel';
                },
              })
            : h(SupplierQualityDetails, {
                supplier: initial[0],
                period: 'Last 3 months',
                onClose: () => {
                  result.value = 'close';
                },
                onEdit: (value) => {
                  result.value = value.name;
                },
                onRemove: () => {
                  result.value = 'remove';
                },
              }),
        ]),
      ]);
  },
});
createApp(Fixture).mount('#app');
