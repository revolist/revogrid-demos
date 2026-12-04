import { bootstrapApplication } from '@angular/platform-browser';
import { JobScheduleAngular } from '../../src/examples/job-schedule/angular/job-schedule.angular';

let app: Awaited<ReturnType<typeof bootstrapApplication>>;
async function mount() {
  document
    .getElementById('app')!
    .append(document.createElement('crew-timesheets-angular'));
  app = await bootstrapApplication(JobScheduleAngular);
}
void mount();
Object.assign(window, {
  unmountJobSchedule: () => {
    app.destroy();
    document.querySelector('crew-timesheets-angular')?.remove();
  },
  remountJobSchedule: () => void mount(),
});
