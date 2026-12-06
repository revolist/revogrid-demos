import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Menu as UiMenu,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import type { Job } from '../data/job-schedule-data';
import { jobScheduleIcons } from '../job-schedule-icons';
import { scheduleDayText } from '../job-schedule-model';

export type JobScheduleMenuAction =
  'day' | 'slide' | 'status' | 'view' | 'edit' | 'delete';

@Component({
  selector: 'job-schedule-day-popover',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule],
  template: `<div class="job-schedule__popover">
    <strong>{{ job.label }} · {{ dayText(day) }}</strong>
    <p>
      {{ job.days[day]?.note ?? job.days[day]?.kind ?? 'No crew scheduled'
      }}{{
        job.days[day]?.hours ? ' · ' + job.days[day].hours + 'h crew time' : ''
      }}
    </p>
    <label class="workbench-field"
      ><span>Crew hours</span
      ><input rvControl
        [(ngModel)]="hours"
        class="rv-control"
        type="number"
        min="1"
        max="24" /></label
    ><button rvControl class="rv-btn" (click)="save.emit(hours)">
      {{ job.days[day] ? 'Update crew day' : 'Add crew day' }}</button
    ><button rvControl
      *ngIf="job.days[day]"
      class="rv-btn rv-btn-danger"
      (click)="remove.emit()"
    >
      Remove
    </button>
  </div>`,
})
export class JobScheduleDayPopoverAngular implements OnInit {
  @Input({ required: true }) job!: Job;
  @Input() day = 0;
  @Output() save = new EventEmitter<number>();
  @Output() remove = new EventEmitter<void>();
  hours = 8;
  readonly dayText = scheduleDayText;
  ngOnInit() {
    this.hours = this.job.days[this.day]?.hours ?? 8;
  }
}

@Component({
  selector: 'job-schedule-menu',
  standalone: true,
  imports: [UiControlDirective, UiComponent, UiMenu, UiSlotDirective],
  template: `<rv-menu
    [label]="'Actions for ' + job.label"
    [className]="'job-schedule__menu'"
    (closeEvent)="closeMenu()"
    ><ng-template rvUiSlot="default">
      <button rvControl role="menuitem" class="rv-menu-item" (click)="action.emit('day')">
        <span
          class="job-schedule__menu-icon"
          aria-hidden="true"
          [innerHTML]="icons.calendarPlus"
        ></span
        >Add Crew Day
      </button>
      <button rvControl
        role="menuitem"
        class="rv-menu-item"
        (click)="action.emit('slide')"
      >
        <span
          class="job-schedule__menu-icon"
          aria-hidden="true"
          [innerHTML]="icons.arrows"
        ></span
        >Slide Schedule
      </button>
      <button rvControl
        role="menuitem"
        class="rv-menu-item"
        (click)="action.emit('status')"
      >
        <span
          class="job-schedule__menu-icon"
          aria-hidden="true"
          [innerHTML]="job.status === 'On Hold' ? icons.play : icons.pause"
        ></span
        >{{ job.status === 'On Hold' ? 'Resume Job' : 'Put On Hold' }}
      </button>
      <div role="separator" class="rv-menu-separator"></div>
      <button rvControl
        role="menuitem"
        class="rv-menu-item"
        (click)="action.emit('view')"
      >
        <span
          class="job-schedule__menu-icon"
          aria-hidden="true"
          [innerHTML]="icons.eye"
        ></span
        >View Job
      </button>
      <button rvControl
        role="menuitem"
        class="rv-menu-item"
        (click)="action.emit('edit')"
      >
        <span
          class="job-schedule__menu-icon"
          aria-hidden="true"
          [innerHTML]="icons.pen"
        ></span
        >Edit Job
      </button>
      <button rvControl
        role="menuitem"
        class="rv-menu-item"
        (click)="action.emit('delete')"
      >
        <span
          class="job-schedule__menu-icon"
          aria-hidden="true"
          [innerHTML]="icons.trash"
        ></span
        >Delete Job
      </button>
    </ng-template></rv-menu
  >`,
})
export class JobScheduleMenuAngular {
  @Input({ required: true }) job!: Job;
  @Output() action = new EventEmitter<JobScheduleMenuAction>();
  @Output() close = new EventEmitter<void>();
  readonly icons = jobScheduleIcons;
  readonly closeMenu = () => this.close.emit();
}
