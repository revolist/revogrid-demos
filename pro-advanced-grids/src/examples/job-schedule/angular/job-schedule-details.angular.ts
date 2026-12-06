import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { UiComponent } from '@revolist/ui/angular';
import { crewMembers, type Job } from '../data/job-schedule-data';
import { crewMemberHours, scheduleDayText } from '../job-schedule-model';

@Component({
  selector: 'job-schedule-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `
    <h2>{{ job?.label ?? 'Crew Load' }}</h2>
    <section class="job-detail">
      <ng-container *ngIf="job as current; else crew">
        <div class="job-detail__summary">
          <span class="job-detail__type">{{ current.type }}</span
          ><rv-ui
            component="StatusBadge"
            [props]="{ label: current.status, tone: tone }"
          />
        </div>
        <h3>Job details</h3>
        <dl class="job-detail__fields">
          <div>
            <dt>Location</dt>
            <dd>{{ location }}</dd>
          </div>
          <div>
            <dt>Crew lead</dt>
            <dd>{{ current.lead || 'Unassigned' }}</dd>
          </div>
          <div>
            <dt>Planned finish</dt>
            <dd>{{ current.finish || '—' }}</dd>
          </div>
          <div>
            <dt>Due date</dt>
            <dd>{{ current.due || '—' }}</dd>
          </div>
        </dl>
        <div class="job-detail__actions">
          <button rvControl class="rv-btn" (click)="edit.emit(current)">Edit Job</button>
        </div>
      </ng-container>
      <ng-template #crew
        ><p>{{ dayText(firstDay) }} to {{ dayText(firstDay + 25) }}</p>
        <dl class="job-detail__fields">
          <div *ngFor="let member of members">
            <dt>{{ member }}</dt>
            <dd>{{ memberHours(jobs, member, firstDay) }}h</dd>
          </div>
        </dl></ng-template
      >
    </section>
    <rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: closeAction,
        save: false,
      }"
    />
  `,
})
export class JobScheduleDetailsAngular {
  @Input() job?: Job;
  @Input() jobs: Job[] = [];
  @Input() firstDay = 7;
  @Output() close = new EventEmitter<void>();
  @Output() edit = new EventEmitter<Job>();
  readonly members = crewMembers;
  readonly memberHours = crewMemberHours;
  readonly dayText = scheduleDayText;
  readonly closeAction = { label: 'Close', onClick: () => this.close.emit() };
  get location() {
    return [this.job?.street, this.job?.town].filter(Boolean).join(', ') || '—';
  }
  get tone() {
    return this.job?.status === 'Late'
      ? 'danger'
      : this.job?.status === 'On Hold'
        ? 'warning'
        : this.job?.status === 'Complete' || this.job?.status === 'On Track'
          ? 'success'
          : 'neutral';
  }
}
