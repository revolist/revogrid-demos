import { createApp } from 'vue';
import PatientAccess from '../src/examples/patient-cohorts/vue/PatientAccess.vue';
let app = createApp(PatientAccess);
app.mount('#app');
Object.assign(window, {
  unmountPatientAccess: () => app.unmount(),
  remountPatientAccess: () => {
    app = createApp(PatientAccess);
    app.mount('#app');
  },
});
