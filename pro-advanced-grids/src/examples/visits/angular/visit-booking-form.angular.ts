import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Output,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiComponent } from '@revolist/ui/angular';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import { facilityTechnicians } from '../data/facility-fixtures';
import {
  services,
  visitWindows,
  bookingError,
  serviceStates,
  suggestCrew,
  technicianConflict,
  type Kitchen,
  type Service,
  type Visit,
  type VisitWindow,
} from '../visit-model';
import { visitDate, visitDateLabel, visitWeekday } from '../visit-display';
import { fixedDate } from '../../../shared/workbench-values';
import {
  bookingDay,
  bookingDraftValue,
  createBookingDraft,
  type VisitPreset,
} from '../visit-booking-editor';
@Component({
  selector: 'visit-booking-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: ` <form (ngSubmit)="submit()">
      <h2>{{ editing ? 'Edit Visit' : 'Book Visit' }}</h2>
      <div class="visit-book-editor visit-book-editor--visit">
        <p class="visit-book-description">{{ description }}</p>
        <div class="visit-book-row">
          <div class="workbench-field">
            <span>Site</span
            ><rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                triggerAttributes: required,
                source: siteOptions,
                value: draft.kitchen,
                disabled: !!editing,
                config: config('Site'),
              }"
              (valueChange)="setSite($event)"
            />
          </div>
          <div class="workbench-field">
            <span>Service</span
            ><rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                triggerAttributes: required,
                source: serviceOptions,
                value: draft.service,
                disabled: !site,
                config: config('Service'),
              }"
              (valueChange)="setService($event)"
            />
          </div>
        </div>
        <div class="visit-book-row">
          <div class="workbench-field">
            <span>Date</span
            ><button rvControl
              #dateTrigger
              type="button"
              [class]="'visit-book-date-trigger ' + (draft.date ? '' : 'empty')"
              data-icon="calendar-add"
              aria-label="Visit date"
              aria-describedby="visit-date-description"
              aria-haspopup="dialog"
              (click)="openCalendar()"
            >
              {{ dateText }}</button
            ><span id="visit-date-description" class="visit-date-description">{{
              draft.date ? 'Selected ' + dateText : 'No date selected'
            }}</span
            ><small *ngIf="state" class="visit-book-help"
              >Due {{ weekday.format(fixedDate(state.due)) }},
              {{ dateLabel.format(fixedDate(state.due)) }}</small
            >
          </div>
          <div class="workbench-field">
            <span>Time</span
            ><rv-ui
              component="Dropdown"
              [props]="{
                className: 'rv-select',
                source: windows,
                value: draft.window,
                config: config('Time'),
              }"
              (valueChange)="setWindow($event)"
            />
          </div>
        </div>
        <div class="workbench-field">
          <span>Technician</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              triggerAttributes: required,
              source: crewOptions,
              value: draft.crew,
              disabled: !draft.service,
              config: config('Technician'),
            }"
            (valueChange)="setCrew($event)"
          /><small *ngIf="draft.service" class="visit-book-help"
            >Only crews certified for {{ serviceLabel.toLowerCase() }}</small
          >
        </div>
        <p class="visit-book-availability" role="status" aria-live="polite">
          {{ availability }}
        </p>
        <rv-ui
          component="RadioGroup"
          [props]="{
            label: 'Status',
            name: 'visit-status',
            className: 'visit-book-status',
            value: draft.status,
            options: statuses,
          }"
          (valueChange)="statusCallback($event)"
        /><small class="visit-book-help"
          >Confirmed once the vendor has said yes to the day</small
        ><label class="workbench-field"
          ><span>Notes for the Crew</span
          ><textarea rvControl
            [(ngModel)]="draft.notes"
            name="notes"
            aria-label="Notes for the Crew"
            placeholder="Access, parking, who to ask for"
            maxlength="160"
          ></textarea>
        </label>
        <p *ngIf="error" class="visit-book-error" role="alert">{{ error }}</p>
      </div>
      <button rvControl
        *ngIf="fromView"
        type="button"
        class="rv-btn"
        (click)="back.emit()"
      >
        Back</button
      ><rv-ui
        component="DialogActionFooter"
        [props]="{
          className: 'workbench-actions',
          cancel: { label: 'Cancel', onClick: cancelCallback },
          save: { label: editing ? 'Save Changes' : 'Book Visit' },
        }"
      />
    </form>
    <ng-template #calendar
      ><rv-ui
        component="CalendarPicker"
        [props]="calendarProps"
        (valueChange)="selectDate($event)"
    /></ng-template>`,
})
export class VisitBookingFormAngular implements OnInit, OnDestroy {
  @Input() sites: Kitchen[] = [];
  @Input() visits: Visit[] = [];
  @Input() preset?: VisitPreset;
  @Input() editing?: Visit;
  @Input() fromView = false;
  @Output() save = new EventEmitter<Visit>();
  @Output() cancel = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  @ViewChild('dateTrigger') dateTrigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('calendar', { static: true }) calendar!: TemplateRef<unknown>;
  draft = createBookingDraft([], facilityTechnicians);
  error = '';
  readonly required = { 'aria-required': 'true' };
  readonly windows = Object.entries(visitWindows).map(([value, label]) => ({
    value,
    label,
  }));
  readonly statuses = [
    { value: 'Awaiting', label: 'Awaiting' },
    { value: 'Booked', label: 'Confirmed' },
  ];
  readonly fixedDate = fixedDate;
  readonly dateLabel = visitDateLabel;
  readonly weekday = visitWeekday;
  private popover = new PopoverController();
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
    private container: ViewContainerRef,
  ) {}
  ngOnInit() {
    this.draft = createBookingDraft(
      this.visits,
      facilityTechnicians,
      this.preset,
      this.editing,
    );
  }
  ngOnDestroy() {
    this.popover.destroy();
  }
  readonly config = dropdownConfig;
  get site() {
    return this.draft.kitchen
      ? this.sites.find((item) => item.id === Number(this.draft.kitchen))
      : undefined;
  }
  get siteOptions() {
    return [
      { value: '', label: 'Pick a site' },
      ...this.sites.map((item) => ({
        value: String(item.id),
        label: item.label,
      })),
    ];
  }
  get serviceOptions() {
    return [
      { value: '', label: this.site ? 'Pick a service' : 'Pick a site first' },
      ...(this.site?.services ?? []).map((key) => ({
        value: key,
        label: services[key].label,
      })),
    ];
  }
  get crewOptions() {
    return [
      {
        value: '',
        label: this.draft.service
          ? 'Pick a technician'
          : 'Pick a service first',
      },
      ...facilityTechnicians
        .filter((person) => person.service === this.draft.service)
        .map((person) => ({ value: person.name, label: person.name })),
    ];
  }
  get serviceLabel() {
    return this.draft.service ? services[this.draft.service].label : '';
  }
  get description() {
    return this.site
      ? this.draft.service
        ? `${this.serviceLabel} at ${this.site.label}`
        : this.site.label
      : 'One visit a day per site.';
  }
  get dateText() {
    return this.draft.date
      ? visitDateLabel.format(fixedDate(bookingDay(this.draft.date)))
      : 'Pick a day';
  }
  get state() {
    return this.site && this.draft.service
      ? serviceStates(this.site, this.visits).find(
          (item) => item.service === this.draft.service,
        )
      : undefined;
  }
  get availability() {
    if (!this.draft.crew || !this.draft.date)
      return 'Select a date, time and technician to check availability.';
    const clash = technicianConflict(
        this.draft.crew,
        bookingDay(this.draft.date),
        this.draft.window,
        this.visits,
        this.editing,
      ),
      place = this.sites.find((item) => item.id === clash?.kitchen)?.label,
      phrase =
        this.draft.window === 'afternoon'
          ? 'in the afternoon'
          : visitWindows[this.draft.window].toLowerCase();
    return clash
      ? `${this.draft.crew} is already booked at ${place ?? 'another site'} ${phrase}.`
      : `${this.draft.crew} is available ${phrase} on ${visitDateLabel.format(fixedDate(bookingDay(this.draft.date)))}.`;
  }
  suggest() {
    if (!this.draft.service) return;
    const proposal = suggestCrew(
      this.draft.service,
      this.draft.date ? bookingDay(this.draft.date) : 4,
      this.visits,
      facilityTechnicians,
    );
    this.draft.crew = proposal.crew;
    this.draft.window = proposal.window;
  }
  setSite(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft.kitchen = value;
      this.draft.service = '';
      this.draft.crew = '';
      this.error = '';
      this.detector.detectChanges();
    });
  }
  setService(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft.service = value as Service | '';
      this.suggest();
      this.error = '';
      this.detector.detectChanges();
    });
  }
  setWindow(value: unknown) {
    if (typeof value === 'string')
      this.zone.run(() => {
        this.draft.window = value as VisitWindow;
        this.detector.detectChanges();
      });
  }
  setCrew(value: unknown) {
    if (typeof value === 'string')
      this.zone.run(() => {
        this.draft.crew = value;
        this.detector.detectChanges();
      });
  }
  readonly statusCallback = (value: string | number) =>
    this.zone.run(() => {
      if (value === 'Awaiting' || value === 'Booked') this.draft.status = value;
      this.detector.detectChanges();
    });
  readonly cancelCallback = () => this.zone.run(() => this.cancel.emit());
  readonly disabledDate = (value: string) => {
    const day = bookingDay(value);
    return (
      day < 4 ||
      (!!this.site &&
        this.visits.some(
          (item) =>
            item !== this.editing &&
            item.kitchen === this.site?.id &&
            item.day === day,
        ))
    );
  };
  readonly selectDate = (value: string | undefined) => {
    if (!value) return;
    this.zone.run(() => {
      this.draft.date = value;
      this.suggest();
      this.error = '';
      this.popover.close();
      this.dateTrigger?.nativeElement.focus();
      this.detector.detectChanges();
    });
  };
  get calendarProps() {
    return {
      selected: this.draft.date || undefined,
      defaultMonth: `${(this.draft.date || visitDate(4)).slice(0, 7)}-01`,
      referenceDate: visitDate(4),
      weekStartsOn: 0,
      showOutsideDays: true,
      fixedWeeks: false,
      enableYearView: false,
      isDateDisabled: this.disabledDate,
    };
  }
  openCalendar() {
    const trigger = this.dateTrigger?.nativeElement;
    if (!trigger) return;
    if (this.popover.isOpen) {
      this.popover.close();
      return;
    }
    const view = this.container.createEmbeddedView(this.calendar);
    view.detectChanges();
    const host = document.createElement('div');
    host.className = 'visit-calendar visit-date-popup';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', 'Choose visit date');
    host.append(...view.rootNodes);
    this.popover.open({
      anchor: trigger,
      content: host,
      appendTo: trigger.closest('dialog') ?? document.body,
      onClose: () => view.destroy(),
    });
  }
  submit() {
    if (!this.draft.kitchen) {
      this.error = 'Pick the site to visit.';
      return;
    }
    const value = bookingDraftValue(this.draft),
      problem = bookingError(
        value,
        this.sites,
        this.visits,
        facilityTechnicians,
        this.editing,
      );
    if (problem) {
      this.error = problem;
      return;
    }
    this.save.emit(value);
  }
}
