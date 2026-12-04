import { createApp } from 'vue';
import ReliabilityIndex from '../src/examples/reliability-index/vue/ReliabilityIndex.vue';
let app = createApp(ReliabilityIndex);
app.mount('#app');
Object.assign(window, {
  unmountReliability: () => app.unmount(),
  remountReliability: () => {
    app = createApp(ReliabilityIndex);
    app.mount('#app');
  },
});
