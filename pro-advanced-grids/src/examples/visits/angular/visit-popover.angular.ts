import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  Output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Menu as UiMenu,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { fixedDate } from '../../../shared/workbench-values';
import {
  services,
  serviceStates,
  effectiveStatus,
  visitWindows,
  type Kitchen,
  type Visit,
} from '../visit-model';
import { visitDate, visitDateLabel, visitWeekday } from '../visit-display';
import { bookingDay } from '../visit-booking-editor';
import { visitVendors } from '../visit-vendors';
@Component({
  selector: 'visit-popover',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent, UiMenu, UiSlotDirective],
  template: ` <div *ngIf="mode === 'body'" class="visit-popover__body">
      <div class="visit-popover__header">
        <div class="visit-popover__title">
          <strong>{{ services[visit.service].label }}</strong
          ><small>{{ site.label }}</small>
        </div>
        <span
          [class]="
            'visit-popover__badge visit-popover__badge--' +
            effective.toLowerCase()
          "
          >{{
            effective === 'Booked'
              ? 'Confirmed'
              : effective === 'Completed'
                ? 'Done'
                : effective
          }}</span
        >
        <details class="visit-popover__menu">
          <summary rvControl
            aria-label="More visit actions"
            role="button"
            aria-haspopup="menu"
          >
            ⋯
          </summary>
          <div class="visit-popover__menu-items">
            <rv-menu label="Visit actions" (closeEvent)="closeMenu()"
              ><ng-template rvUiSlot="default"
                ><button rvControl
                  role="menuitem"
                  class="rv-menu-item"
                  (click)="view.emit()"
                >
                  View Site</button
                ><button rvControl
                  *ngIf="effective !== 'Completed'"
                  role="menuitem"
                  class="rv-menu-item"
                  (click)="edit.emit()"
                >
                  Edit Visit</button
                ><button rvControl
                  role="menuitem"
                  class="rv-menu-item"
                  (click)="remove.emit()"
                >
                  {{
                    effective === 'Completed' ? 'Delete Record' : 'Cancel Visit'
                  }}
                </button></ng-template
              ></rv-menu
            >
          </div>
        </details>
      </div>
      <dl class="visit-popover__rows">
        <dt>Date</dt>
        <dd>{{ fullDate(visit.day) }}</dd>
        <dt>Time</dt>
        <dd>{{ windows[visit.window ?? 'opening'] }}</dd>
        <dt>Crew</dt>
        <dd class="visit-popover__crew">
          <span class="visit-popover__avatar" aria-hidden="true">{{
            initials
          }}</span
          ><span
            ><span>{{ visit.crew || 'Unassigned' }}</span
            ><small>{{ vendor[0] }}</small></span
          >
        </dd>
        <dt>Contact</dt>
        <dd class="visit-popover__contact-row">
          <a class="visit-popover__contact" [href]="phone">{{ vendor[1] }}</a
          ><a
            class="visit-popover__contact visit-popover__email"
            [href]="email"
            [attr.aria-label]="'Email ' + vendor[0]"
          ></a>
        </dd>
        <ng-container *ngIf="visit.report"
          ><dt>Report</dt>
          <dd>{{ visit.report }}</dd></ng-container
        ><ng-container *ngIf="state"
          ><dt>Cycle</dt>
          <dd [class.visit-popover__overdue]="effective === 'Missed'">
            {{ cycle }}
          </dd></ng-container
        ><ng-container *ngIf="visit.notes"
          ><dt>Notes</dt>
          <dd>{{ visit.notes }}</dd></ng-container
        >
      </dl>
      <div *ngIf="effective !== 'Completed'" class="visit-popover__actions">
        <button rvControl
          class="rv-btn"
          data-visit-icon="calendar"
          (click)="open('move')"
        >
          Reschedule</button
        ><button rvControl
          *ngIf="effective === 'Awaiting'"
          class="rv-btn rv-btn-primary primary"
          (click)="
            update.emit({
              change: { status: 'Booked' },
              message: 'Visit confirmed.',
            })
          "
        >
          Confirm</button
        ><button rvControl
          *ngIf="
            effective !== 'Awaiting' &&
            (effective === 'Missed' || visit.day <= 4)
          "
          class="rv-btn rv-btn-primary primary"
          data-visit-icon="check"
          (click)="open('signoff')"
        >
          Mark Done
        </button>
      </div>
    </div>
    <form
      *ngIf="mode !== 'body'"
      [class]="
        'visit-popover__form visit-calendar-form visit-calendar-form--' + mode
      "
      role="dialog"
      [attr.aria-label]="mode === 'move' ? 'Move Visit' : 'Sign Off Visit'"
      (ngSubmit)="signOff()"
    >
      <strong>{{ mode === 'move' ? 'Move Visit' : 'Sign Off Visit' }}</strong
      ><small>{{ calendarHelp }}</small>
      <div class="visit-calendar">
        <rv-ui
          component="CalendarPicker"
          [props]="calendarProps"
          (valueChange)="select($event)"
        />
      </div>
      <label *ngIf="mode === 'signoff'" class="workbench-field"
        ><span>Report No.</span
        ><input rvControl
          [(ngModel)]="report"
          name="report"
          class="rv-control"
          aria-label="Report No."
          maxlength="24"
          placeholder="Job sheet or certificate"
      /></label>
      <div class="visit-popover__actions">
        <button rvControl type="button" class="rv-btn" (click)="openBody()">Back</button
        ><button rvControl
          *ngIf="mode === 'signoff'"
          type="submit"
          class="rv-btn rv-btn-primary primary"
          data-visit-icon="check"
        >
          Sign Off
        </button>
      </div>
    </form>`,
})
export class VisitPopoverAngular {
  @Input({ required: true }) site!: Kitchen;
  @Input({ required: true }) visit!: Visit;
  @Input() visits: Visit[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() view = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() update = new EventEmitter<{
    change: Partial<Visit>;
    message: string;
  }>();
  @Output() position = new EventEmitter<void>();
  mode: 'body' | 'move' | 'signoff' = 'body';
  selected = '';
  report = '';
  readonly services = services;
  readonly windows = visitWindows;
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
    private element: ElementRef<HTMLElement>,
  ) {}
  get effective() {
    return effectiveStatus(this.visit);
  }
  get state() {
    return serviceStates(this.site, this.visits).find(
      (item) => item.service === this.visit.service,
    );
  }
  get vendor() {
    return visitVendors[this.visit.service];
  }
  get initials() {
    return this.visit.crew
      ? this.visit.crew
          .split(' ')
          .map((part) => part[0])
          .join('')
          .slice(0, 2)
      : '?';
  }
  fullDate(day: number) {
    return `${visitWeekday.format(fixedDate(day))}, ${visitDateLabel.format(fixedDate(day))}`;
  }
  get phone() {
    return `tel:${this.vendor[1].replace(/[^+0-9]/g, '')}`;
  }
  get email() {
    return `mailto:${this.vendor[2]}?subject=${encodeURIComponent(`${services[this.visit.service].label} at ${this.site.label}, ${this.fullDate(this.visit.day)}`)}`;
  }
  get cycle() {
    const state = this.state;
    if (!state) return '';
    const delta = this.visit.day - state.due;
    return this.effective === 'Completed'
      ? `Every ${services[this.visit.service][this.site.volume]} days`
      : this.effective === 'Missed'
        ? `Was due ${visitDateLabel.format(fixedDate(state.due))}`
        : delta > 0
          ? `${delta} ${delta === 1 ? 'day' : 'days'} after due ${visitDateLabel.format(fixedDate(state.due))}`
          : `Covers due ${visitDateLabel.format(fixedDate(state.due))}`;
  }
  readonly closeMenu = () => {
    const node = this.element.nativeElement.querySelector<HTMLDetailsElement>(
      '.visit-popover__menu',
    );
    if (node) {
      node.open = false;
      node.querySelector<HTMLElement>('summary')?.focus();
    }
  };
  open(next: 'move' | 'signoff') {
    this.mode = next;
    this.selected = visitDate(
      next === 'move' ? this.visit.day : Math.min(this.visit.day, 4),
    );
    this.detector.detectChanges();
    requestAnimationFrame(() => this.position.emit());
  }
  openBody() {
    this.mode = 'body';
    this.detector.detectChanges();
    requestAnimationFrame(() => this.position.emit());
  }
  readonly disabled = (date: string) => {
    const day = bookingDay(date);
    return (
      (this.mode === 'move' ? day < 4 : day > 4) ||
      this.visits.some(
        (item) =>
          item !== this.visit &&
          item.kitchen === this.visit.kitchen &&
          item.day === day,
      )
    );
  };
  readonly select = (date: string | undefined) => {
    if (!date) return;
    this.zone.run(() => {
      this.selected = date;
      if (this.mode === 'move') {
        const day = bookingDay(date);
        if (day === this.visit.day) this.close.emit();
        else
          this.update.emit({
            change: { day, status: 'Awaiting' },
            message: `Visit moved. ${services[this.visit.service].label} awaits its vendor's confirmation.`,
          });
      } else this.detector.detectChanges();
    });
  };
  readonly dayClass = (date: string) =>
    this.mode === 'move' && this.state && date === visitDate(this.state.due)
      ? 'visit-calendar__due'
      : undefined;
  get calendarProps() {
    return {
      selected: this.selected,
      defaultMonth: `${this.selected.slice(0, 7)}-01`,
      referenceDate: visitDate(4),
      weekStartsOn: 0,
      showOutsideDays: true,
      fixedWeeks: false,
      enableYearView: false,
      formatWeekday: (date: string) =>
        visitWeekday.format(new Date(`${date}T00:00:00Z`)).slice(0, 2),
      isDateDisabled: this.disabled,
      dayClassName: this.dayClass,
    };
  }
  get calendarHelp() {
    return this.mode === 'move'
      ? `${services[this.visit.service].label} is due ${this.state ? visitDateLabel.format(fixedDate(this.state.due)) : 'today'}, the underlined day`
      : `${services[this.visit.service].label}, on the day the crew came`;
  }
  signOff() {
    this.update.emit({
      change: {
        day: bookingDay(this.selected),
        status: 'Completed',
        report: this.report.trim(),
      },
      message: `${services[this.visit.service].label} signed off.`,
    });
  }
}
