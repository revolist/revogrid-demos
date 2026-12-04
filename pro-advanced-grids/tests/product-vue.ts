import { createApp } from 'vue';
import ProductPerformance from '../src/examples/products/vue/ProductPerformance.vue';
let app = createApp(ProductPerformance);
app.mount('#app');
Object.assign(window, {
  unmountProduct: () => app.unmount(),
  remountProduct: () => {
    app = createApp(ProductPerformance);
    app.mount('#app');
  },
});
