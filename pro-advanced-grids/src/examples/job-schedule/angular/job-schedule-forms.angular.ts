import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiComponent } from '@revolist/ui/angular';
import { crewMembers, type Job, type JobType } from '../data/job-schedule-data';
import { jobTypes, slideReasons } from '../job-schedule-config';
import { renderPersonOption } from '../../../shared/person-option';
import {
  calculateScheduleChanges,
  createJobDraft,
  hasScheduleDoubleBooking,
  scheduleCapacityChanges,
  scheduleDayText,
  type JobDraft,
  type ScheduleChange,
} from '../job-schedule-model';

@Component({
  selector: 'job-schedule-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `
    <form (ngSubmit)="save.emit(draft)">
      <h2>{{ job ? 'Edit Job' : 'Add Job' }}</h2>
      <p>Crew days are planned from the job type.</p>
      <label class="workbench-field"
        ><span>Event</span
        ><input rvControl
          class="rv-control"
          required
          name="event"
          [(ngModel)]="draft.event"
      /></label>
      <label class="workbench-field"
        ><span>Phone</span
        ><input rvControl class="rv-control" name="phone" [(ngModel)]="draft.phone"
      /></label>
      <label class="workbench-field"
        ><span>Venue</span
        ><input rvControl
          class="rv-control"
          required
          name="street"
          [(ngModel)]="draft.street"
      /></label>
      <label class="workbench-field"
        ><span>City</span
        ><input rvControl
          class="rv-control"
          [required]="!job || !!job.town"
          name="town"
          [(ngModel)]="draft.town"
      /></label>
      <div class="workbench-field">
        <span>Job Type</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: types,
            value: draft.type,
            config: typeConfig,
          }"
          (valueChange)="setType($event)"
        />
      </div>
      <div class="workbench-field">
        <span>Lead</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: leads,
            value: draft.lead,
            config: leadConfig,
            renderOption: renderPerson,
            renderValue: renderPerson,
          }"
          (valueChange)="draft.lead = $any($event)"
        />
      </div>
      <label *ngIf="!job" class="workbench-field"
        ><span>Start</span
        ><rv-ui
          component="DateTimeField"
          [props]="{
            'aria-label': 'Start',
            value: draft.start,
            picker: { text: { chooseDate: 'Choose Start' } },
          }"
          (valueChange)="draft.start = $any($event)"
      /></label>
      <label class="workbench-field"
        ><span>Due Date</span
        ><rv-ui
          component="DateTimeField"
          [props]="{
            'aria-label': 'Due Date',
            value: draft.due,
            picker: { text: { chooseDate: 'Choose Due Date' } },
          }"
          (valueChange)="draft.due = $any($event)"
      /></label>
      <rv-ui
        component="DialogActionFooter"
        [props]="{
          className: 'workbench-actions',
          cancel: cancelAction,
          save: { label: job ? 'Save' : 'Add Job' },
        }"
      />
    </form>
  `,
})
export class JobScheduleEditFormAngular implements OnInit {
  @Input() job?: Job;
  @Output() save = new EventEmitter<JobDraft>();
  @Output() cancel = new EventEmitter<void>();
  draft!: JobDraft;
  readonly types = jobTypes.map((value) => ({ value, label: value }));
  readonly leads = crewMembers.map((value) => ({ value, label: value }));
  readonly typeConfig = dropdownConfig('Job Type');
  readonly leadConfig = dropdownConfig('Lead');
  readonly renderPerson = renderPersonOption;
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  ngOnInit() {
    this.draft = createJobDraft(this.job, crewMembers[0]);
  }
  setType(value: unknown) {
    if (typeof value === 'string') this.draft.type = value as JobType;
  }
}

@Component({
  selector: 'job-schedule-slide-form',
  standalone: true,
  imports: [CommonModule, FormsModule, UiComponent],
  template: `
    <form (ngSubmit)="submit()">
      <h2>Slide Schedule</h2>
      <p>
        {{
          selected.length === 1
            ? selected[0].label
            : selected.length + ' jobs selected'
        }}
      </p>
      <label class="workbench-field"
        ><span>From</span
        ><rv-ui
          component="DateTimeField"
          [props]="{
            'aria-label': 'From',
            value: from,
            picker: { text: { chooseDate: 'Choose From' } },
          }"
          (valueChange)="from = $any($event)"
      /></label>
      <rv-ui
        component="NumberStepper"
        [props]="{
          value: amount,
          min: -60,
          max: 60,
          label: 'Workdays',
          decreaseLabel: 'Decrease workdays',
          increaseLabel: 'Increase workdays',
        }"
        (valueChange)="amount = $any($event)"
      />
      <small>Below 0 pulls the work in</small>
      <div class="workbench-field">
        <span>Reason</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: reasons,
            value: reason,
            config: reasonConfig,
          }"
          (valueChange)="reason = $any($event)"
        />
      </div>
      <small>What moves</small>
      <div class="job-slide__preview">
        <p *ngFor="let item of changes">
          {{ item.job.label }} · Finish {{ item.job.finish }} to
          {{ item.finish }}
        </p>
        <table *ngIf="capacity.length" class="job-slide__capacity">
          <caption>
            Crew hours across all jobs
          </caption>
          <thead>
            <tr>
              <th>Day</th>
              <th>Current</th>
              <th>Proposed</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let item of capacity">
              <th>{{ dayText(item.day) }}</th>
              <td>{{ item.before }}h</td>
              <td>{{ item.after }}h</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="job-slide__warning" role="status">{{ warning }}</p>
      <rv-ui
        component="DialogActionFooter"
        [props]="{
          className: 'workbench-actions',
          cancel: cancelAction,
          save: { label: 'Slide jobs' },
        }"
      />
    </form>
  `,
})
export class JobScheduleSlideFormAngular {
  @Input() jobs: Job[] = [];
  @Input() selected: Job[] = [];
  @Output() apply = new EventEmitter<ScheduleChange[]>();
  @Output() cancel = new EventEmitter<void>();
  from = '2026-10-27';
  amount = 1;
  reason = 'Schedule adjustment';
  readonly reasons = slideReasons.map((value) => ({ value, label: value }));
  readonly reasonConfig = dropdownConfig('Reason');
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  readonly dayText = scheduleDayText;
  get changes() {
    return calculateScheduleChanges(this.selected, this.from, this.amount);
  }
  get capacity() {
    const changes = this.changes;
    return changes ? scheduleCapacityChanges(this.jobs, changes) : [];
  }
  get warning() {
    const changes = this.changes;
    if (!changes)
      return 'Choose a start date and a non-zero workday adjustment.';
    if (changes.some((change) => change.collision))
      return 'A moved entry overlaps an existing entry on the same job.';
    if (hasScheduleDoubleBooking(this.jobs, changes))
      return 'Crew booked twice: check the affected days after the slide.';
    return '';
  }
  submit() {
    const changes = this.changes;
    if (changes && !changes.some((change) => change.collision))
      this.apply.emit(changes);
  }
}
