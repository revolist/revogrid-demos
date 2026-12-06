import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  NgZone,
  OnInit,
  Output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Checkbox, UiComponent } from '@revolist/ui/angular';
import { facilityManagers } from '../data/facility-fixtures';
import {
  services,
  kitchenError,
  type Kitchen,
  type Service,
} from '../visit-model';
import { serviceKeys } from '../visit-projection';
import { visitDate } from '../visit-display';
import { createSiteDraft, siteDraftValue } from '../visit-site-editor';
import { SiteDateFieldAngular } from './site-date-field.angular';
@Component({
  selector: 'visit-site-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, Checkbox, UiComponent, SiteDateFieldAngular],
  template: ` <form (ngSubmit)="submit()">
    <h2>{{ site ? 'Edit Site' : 'Add Site' }}</h2>
    <div class="visit-book-editor visit-kitchen-editor">
      <p class="visit-book-description">
        {{
          site ? site.label : 'Joins the plan on the last-done dates you set.'
        }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input rvControl
          [(ngModel)]="draft.label"
          name="label"
          class="rv-control"
          aria-label="Site name"
          placeholder="Facility name"
          maxlength="50"
          required /></label
      ><label class="workbench-field"
        ><span>Address</span
        ><input rvControl
          [(ngModel)]="draft.address"
          name="address"
          class="rv-control"
          aria-label="Address"
          placeholder="Street and city"
          maxlength="80"
          required
      /></label>
      <div class="workbench-field">
        <span>Area Manager</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: managers,
            value: draft.manager,
            config: config('Area Manager'),
          }"
          (valueChange)="setManager($event)"
        />
      </div>
      <rv-ui
        component="RadioGroup"
        [props]="{
          label: 'Site activity',
          name: 'kitchen-volume',
          className: 'visit-book-status visit-kitchen-volume',
          value: draft.volume,
          options: volumes,
        }"
        (valueChange)="volumeCallback($event)"
      /><small class="visit-book-help"
        >Sets the lift inspection cycle: every 90 days at high volume, 180 at
        moderate</small
      >
      <fieldset class="visit-kitchen-services">
        <legend>Services</legend>
        <small class="visit-book-help">{{
          site
            ? 'Unchecking a service cancels its open visits'
            : 'Set when each was last done; without a date it is due today'
        }}</small>
        <div *ngFor="let key of serviceKeys" class="visit-kitchen-service">
          <label class="visit-kitchen-service-label"
            ><rv-checkbox
              [ariaLabel]="services[key].label"
              [checked]="draft.services.includes(key)"
              (checkedChange)="toggle(key, $event)"
            /><span>{{ services[key].label }}</span
            ><small class="visit-book-help"
              >Every {{ services[key][draft.volume] }} days</small
            ></label
          >
          <div
            *ngIf="!site"
            [class]="
              'visit-kitchen-date ' +
              (!draft.services.includes(key) ? 'disabled' : '')
            "
          >
            <site-date-field
              [label]="services[key].label + ' last done'"
              [value]="draft.priorDone[key] ?? ''"
              [disabled]="!draft.services.includes(key)"
              [max]="today"
              (valueChange)="draft.priorDone[key] = $event"
            />
          </div>
        </div>
      </fieldset>
      <p *ngIf="error" class="visit-book-error" role="alert">{{ error }}</p>
    </div>
    <button rvControl
      *ngIf="site"
      class="rv-btn rv-btn-danger"
      type="button"
      (click)="remove.emit()"
    >
      Delete site</button
    ><rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: { label: 'Cancel', onClick: cancelCallback },
        save: { label: site ? 'Save Changes' : 'Add Site' },
      }"
    />
  </form>`,
})
export class SiteEditFormAngular implements OnInit {
  @Input() site?: Kitchen;
  @Input() sites: Kitchen[] = [];
  @Input() nextId = 0;
  @Output() save = new EventEmitter<Kitchen>();
  @Output() cancel = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  draft = createSiteDraft();
  error = '';
  readonly services = services;
  readonly serviceKeys = serviceKeys;
  readonly today = visitDate(4);
  readonly managers = [
    { value: '', label: 'Pick a manager' },
    ...facilityManagers.map((value) => ({ value, label: value })),
  ];
  readonly volumes = [
    { value: 'high', label: 'High activity' },
    { value: 'moderate', label: 'Moderate activity' },
  ];
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
  ) {}
  ngOnInit() {
    this.draft = createSiteDraft(this.site);
  }
  readonly config = dropdownConfig;
  setManager(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft.manager = value;
      this.detector.detectChanges();
    });
  }
  readonly volumeCallback = (value: string | number) =>
    this.zone.run(() => {
      if (value === 'high' || value === 'moderate') this.draft.volume = value;
      this.detector.detectChanges();
    });
  readonly cancelCallback = () => this.zone.run(() => this.cancel.emit());
  toggle(key: Service, checked: boolean) {
    this.draft.services = checked
      ? [...this.draft.services, key]
      : this.draft.services.filter((value) => value !== key);
  }
  submit() {
    const value = siteDraftValue(
        this.draft,
        this.site?.id ?? this.nextId,
        this.site,
      ),
      message = kitchenError(value, this.sites, facilityManagers);
    if (message) {
      this.error = message;
      return;
    }
    this.save.emit(value);
  }
}
