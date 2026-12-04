import { createApp } from 'vue';
import SupplierQuality from '../src/examples/supplier-quality/vue/SupplierQuality.vue';
let app = createApp(SupplierQuality);
app.mount('#app');
Object.assign(window, {
  unmountSupplierQuality: () => app.unmount(),
  remountSupplierQuality: () => {
    app = createApp(SupplierQuality);
    app.mount('#app');
  },
});
