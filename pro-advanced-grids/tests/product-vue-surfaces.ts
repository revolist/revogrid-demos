import { createApp, defineComponent, h, ref } from 'vue';
import ProductEditForm from '../src/examples/products/vue/ProductEditForm.vue';
import ProductTargets from '../src/examples/products/vue/ProductTargets.vue';
import { createProducts } from '../src/examples/products/product-model';
import { defaultProductTargets } from '../src/examples/products/product-targets';
import '@revolist/ui/styles.scss';
import '../../composables/clickup-theme.scss';
import '../src/styles/workbench.scss';
const rows = createProducts();
const app = defineComponent({
  setup() {
    const host = ref<HTMLElement>();
    const result = ref('');
    return () =>
      h('main', [
        h(
          'div',
          { ref: host },
          host.value
            ? h(ProductTargets, {
                rows,
                weeks: 13,
                targets: defaultProductTargets,
                portalTarget: host.value,
                onApply: (value: unknown) => {
                  result.value = JSON.stringify(value);
                },
              })
            : null,
        ),
        h(ProductEditForm, {
          product: rows[0],
          rows,
          onSave: (value: unknown) => {
            result.value = JSON.stringify(value);
          },
        }),
        h('output', result.value),
      ]);
  },
});
createApp(app).mount('#app');
