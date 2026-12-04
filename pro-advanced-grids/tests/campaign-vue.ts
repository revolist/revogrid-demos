import { createApp } from 'vue';
import CampaignPerformance from '../src/examples/campaigns/vue/CampaignPerformance.vue';
let app = createApp(CampaignPerformance);
app.mount('#app');
Object.assign(window, {
  unmountCampaign: () => app.unmount(),
  remountCampaign: () => {
    app = createApp(CampaignPerformance);
    app.mount('#app');
  },
});
