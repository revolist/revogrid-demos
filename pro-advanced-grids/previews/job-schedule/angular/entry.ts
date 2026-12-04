import { mountAngular } from '../../../src/preview/angular';

void mountAngular('crew-timesheets-angular', () => import('../../../src/examples/job-schedule/angular/job-schedule.angular').then((module) => module.JobScheduleAngular));
