import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  JobScheduleEditFormAngular,
  JobScheduleSlideFormAngular,
} from '../../src/examples/job-schedule/angular/job-schedule-forms.angular';
import { JobScheduleDetailsAngular } from '../../src/examples/job-schedule/angular/job-schedule-details.angular';
import {
  JobScheduleDayPopoverAngular,
  JobScheduleMenuAngular,
} from '../../src/examples/job-schedule/angular/job-schedule-popovers.angular';
import { initialJobs } from '../../src/examples/job-schedule/data/job-schedule-data';
import '@revolist/ui/styles.scss';
import '../../src/styles/workbench.scss';
import '../../src/examples/job-schedule/styles/job-schedule-framework.scss';

@Component({
  selector: 'test-forms',
  standalone: true,
  imports: [
    CommonModule,
    JobScheduleEditFormAngular,
    JobScheduleSlideFormAngular,
    JobScheduleDetailsAngular,
    JobScheduleDayPopoverAngular,
    JobScheduleMenuAngular,
  ],
  template: `<section class="workbench workbench--job-schedule">
    <nav>
      <button (click)="view = 'edit'">edit</button
      ><button (click)="view = 'slide'">slide</button
      ><button (click)="view = 'details'">details</button
      ><button (click)="view = 'day'">day</button
      ><button (click)="view = 'menu'">menu</button>
    </nav>
    <output aria-label="Result">{{ result }}</output>
    <div class="workbench-dialog" open>
      <job-schedule-edit-form
        *ngIf="view === 'edit'"
        (save)="result = stringify($event)"
        (cancel)="result = 'cancel'"
      /><job-schedule-slide-form
        *ngIf="view === 'slide'"
        [jobs]="jobs"
        [selected]="selected"
        (apply)="result = stringify($event)"
        (cancel)="result = 'cancel'"
      />
      <job-schedule-details
        *ngIf="view === 'details'"
        [job]="jobs[0]"
        [jobs]="jobs"
        (edit)="result = $event.label"
        (close)="result = 'close'"
      />
      <job-schedule-day-popover
        *ngIf="view === 'day'"
        [job]="jobs[0]"
        [day]="15"
        (save)="result = '' + $event"
        (remove)="result = 'remove'"
      />
      <job-schedule-menu
        *ngIf="view === 'menu'"
        [job]="jobs[0]"
        (action)="result = $event"
        (close)="result = 'close'"
      />
    </div>
  </section>`,
})
class Fixture {
  view = 'edit';
  result = '';
  jobs = initialJobs;
  selected = [initialJobs[0]];
  stringify = JSON.stringify;
}
void bootstrapApplication(Fixture);
