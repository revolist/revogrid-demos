import { mountAngular } from '../../../src/preview/angular';

void mountAngular('patient-access-angular', () => import('../../../src/examples/patient-cohorts/angular/patient-access.angular').then((module) => module.PatientAccessAngular));
