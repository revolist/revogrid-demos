import { createApp, h } from 'vue';
import SiteDetails from '../src/examples/visits/vue/SiteDetails.vue';
import {
  facilitySites,
  facilityVisits,
} from '../src/examples/visits/data/facility-fixtures';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../composables/clickup-theme.scss';
import '../src/styles/workbench.scss';
createApp({
  render: () =>
    h(SiteDetails, {
      site: facilitySites[0],
      visits: facilityVisits,
      activities: [{ kitchen: 0, title: 'Site details edited', detail: '' }],
      compact: false,
    }),
}).mount('#app');
