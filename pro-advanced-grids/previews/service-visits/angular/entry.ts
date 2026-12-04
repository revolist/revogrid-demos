import { mountAngular } from '../../../src/preview/angular';

void mountAngular('visit-planner-angular', () => import('../../../src/examples/visits/angular/visit-planner.angular').then((module) => module.VisitPlannerAngular));
