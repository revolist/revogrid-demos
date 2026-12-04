import { bootstrapApplication } from '@angular/platform-browser';
import { VisitPlannerAngular } from '../../src/examples/visits/angular/visit-planner.angular';
document
  .getElementById('app')!
  .append(document.createElement('visit-planner-angular'));
void bootstrapApplication(VisitPlannerAngular);
