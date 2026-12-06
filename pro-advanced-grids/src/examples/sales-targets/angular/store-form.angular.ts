import { UiControlDirective } from '@revolist/ui/angular-control';
import {
  dropdownConfig,
  stringOptions,
} from '../../../../../composables/demo-dropdown';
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
import { UiComponent } from '@revolist/ui/angular';
import { renderPersonOption } from '../../../shared/person-option';
import { countryOptions, managers } from '../sales-details';
import {
  createStoreDraft,
  storeNameError,
  type StoreDraft,
} from '../sales-editor';
import type { Store } from '../sales-model';
@Component({
  selector: 'store-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `<form (ngSubmit)="submit()">
    <h2>{{ store ? 'Edit Store' : 'New Store' }}</h2>
    <div class="scale-edit sales-edit">
      <p class="scale-edit__subtitle">
        {{ store?.id ?? 'No sales until its first closed month.' }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input rvControl
          [(ngModel)]="draft.label"
          name="label"
          class="rv-control"
          aria-label="Store name"
          placeholder="Lisbon Chiado"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Country</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: countries,
              value: draft.country,
              config: config('Country'),
            }"
            (valueChange)="setField('country', $event)"
          /><small>Sits under {{ region }}.</small>
        </div>
        <div class="workbench-field">
          <span>Format</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: formats,
              value: draft.format,
              config: config('Format'),
            }"
            (valueChange)="setField('format', $event)"
          />
        </div>
      </div>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Status</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: statuses,
              value: draft.status,
              config: config('Status'),
            }"
            (valueChange)="setField('status', $event)"
          />
        </div>
        <div class="workbench-field">
          <span>Manager</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: people,
              value: draft.manager,
              config: config('Manager'),
              renderOption: renderPerson,
              renderValue: renderPerson,
            }"
            (valueChange)="setField('manager', $event)"
          />
        </div>
      </div>
      <label class="workbench-field"
        ><span>Active memberships</span
        ><input rvControl
          [(ngModel)]="draft.members"
          name="members"
          aria-label="Active memberships"
          class="rv-control"
          type="number"
          min="0"
          step="1"
          required
        /><small
          >Totals add memberships across stores; people may belong to more than
          one store.</small
        ></label
      ><label class="workbench-field"
        ><span>FY26 Sales Target</span>
        <div class="scale-edit__money">
          <span>$</span
          ><input rvControl
            [(ngModel)]="draft.target"
            name="target"
            aria-label="FY26 Sales Target"
            class="rv-control"
            type="number"
            min="0"
            step="1"
            placeholder="3200000"
          />
        </div>
        <small
          >Net sales for Nov to Oct, phased by the season curve over the months
          the store trades.</small
        ></label
      >
      <p *ngIf="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button rvControl
      *ngIf="store && fromView"
      class="rv-btn"
      type="button"
      (click)="back.emit()"
    >
      Back</button
    ><rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: cancelAction,
        save: { label: store ? 'Save Changes' : 'Create Store' },
      }"
    />
  </form>`,
})
export class StoreEditFormAngular implements OnInit {
  @Input() store?: Store;
  @Input() rows: Store[] = [];
  @Input() fromView = false;
  @Output() save = new EventEmitter<StoreDraft>();
  @Output() cancel = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  draft = createStoreDraft();
  error = '';
  readonly countries = stringOptions(
    countryOptions.map((item) => item.country),
  );
  readonly formats = stringOptions(['Standard', 'Flagship', 'Outlet']);
  readonly statuses = stringOptions(['Pre-opening', 'Trading', 'Refit']);
  readonly people = stringOptions(Object.values(managers));
  readonly renderPerson = renderPersonOption;
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  ngOnInit() {
    this.draft = createStoreDraft(this.store);
  }
  get region() {
    return (
      countryOptions.find((item) => item.country === this.draft.country)
        ?.region ?? ''
    );
  }
  readonly config = dropdownConfig;
  setField(key: 'country' | 'format' | 'status' | 'manager', value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft[key] = value;
      this.changeDetector.detectChanges();
    });
  }
  submit() {
    const error = storeNameError(this.draft.label, this.rows, this.store);
    if (error) {
      this.error = error;
      return;
    }
    this.save.emit({ ...this.draft });
  }
}
