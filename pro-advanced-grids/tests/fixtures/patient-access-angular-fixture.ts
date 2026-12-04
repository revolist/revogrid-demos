import { bootstrapApplication } from '@angular/platform-browser';
import { PatientAccessAngular } from '../../src/examples/patient-cohorts/angular/patient-access.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('patient-access-angular'));
  app = await bootstrapApplication(PatientAccessAngular);
}
void mount();
Object.assign(window, {
  unmountPatientAccess: () => {
    app.destroy();
    document.querySelector('patient-access-angular')?.remove();
  },
  remountPatientAccess: () => void mount(),
});
