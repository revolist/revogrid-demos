import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiComponent } from '@revolist/ui/angular';
import { renderPersonOption } from '../../../pro-advanced-grids/src/shared/person-option';
import {
  departments,
  months,
  type Department,
  type Line,
  type Status,
} from '../forecast-data';
import { createForecastDraft, type ForecastDraft } from '../forecast-editor';
import { forecastText, type ForecastText } from '../forecast-columns';

@Component({
  selector: 'forecast-line-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `<form
    class="rv-dialog__surface"
    [class.forecast-profile-editor]="fromProfile"
    (ngSubmit)="submit()"
  >
    <h2 id="forecast-dialog-title">{{ line ? text.edit : text.add }}</h2>
    <label class="forecast-field"
      ><span>{{ text.name }}</span
      ><input rvControl
        [(ngModel)]="draft.name"
        name="name"
        class="rv-control"
        [attr.aria-label]="text.name"
        required
        maxlength="60"
    /></label>
    <div class="forecast-field">
      <span>{{ text.department }}</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: departmentOptions,
          value: draft.department,
          config: config(text.department),
        }"
        (valueChange)="draft.department = $any($event)"
      />
    </div>
    <div class="forecast-field">
      <span>{{ text.planner }}</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: plannerOptions,
          value: draft.planner,
          config: config(text.planner),
          renderOption: renderPersonOption,
          renderValue: renderPersonOption,
        }"
        (valueChange)="draft.planner = $any($event)"
      />
    </div>
    <div class="forecast-field">
      <span>{{ text.status }}</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: statusOptions,
          value: draft.status,
          config: config(text.status),
        }"
        (valueChange)="setStatus($event)"
      />
    </div>
    <div *ngIf="draft.status === 'Exit'" class="forecast-field">
      <span>{{ text.lastMonth }}</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: monthOptions,
          value: '' + draft.lastMonth,
          config: config(text.lastMonth),
        }"
        (valueChange)="draft.lastMonth = +$any($event)"
      />
    </div>
    <label class="forecast-field"
      ><span>{{ text.plan }}</span
      ><input rvControl
        [(ngModel)]="draft.plan"
        name="plan"
        class="rv-control"
        [attr.aria-label]="text.plan"
        type="number"
        min="0"
        max="1000000000"
    /></label>
    <div class="forecast-dialog-actions">
      <button rvControl
        *ngIf="line && !fromProfile"
        type="button"
        class="rv-btn rv-btn-danger"
        data-icon="trash"
        (click)="remove.emit()"
      >
        {{ text.remove }}</button
      ><button rvControl
        *ngIf="fromProfile"
        type="button"
        class="rv-btn"
        (click)="back.emit()"
      >
        Back</button
      ><rv-ui
        component="DialogActionFooter"
        [props]="{
          cancel: { label: text.cancel, onClick: cancelCallback },
          save: { label: fromProfile ? 'Save Changes' : text.save },
        }"
      />
    </div>
  </form>`,
})
export class ForecastLineFormAngular implements OnInit {
  @Input() line?: Line;
  @Input() group?: Department;
  @Input() fromProfile = false;
  @Input() text: ForecastText = forecastText;
  @Output() save = new EventEmitter<ForecastDraft>();
  @Output() cancel = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  draft = createForecastDraft();
  readonly renderPersonOption = renderPersonOption;
  readonly departmentOptions = departments.map(({ name }) => ({
    value: name,
    label: name,
  }));
  readonly plannerOptions = [
    ...departments.map(({ planner }) => planner),
    'Keira Voss',
  ].map((value) => ({ value, label: value }));
  readonly monthOptions = months.map((month, index) => ({
    value: String(index),
    label: `${month} ${index < 2 ? 2025 : 2026}`,
  }));
  get statusOptions() {
    return [
      { value: 'Active', label: this.text.active },
      { value: 'New', label: this.text.new },
      { value: 'Exit', label: this.text.exit },
    ];
  }
  readonly cancelCallback = () => this.cancel.emit();
  readonly config = dropdownConfig;
  ngOnInit() {
    this.draft = createForecastDraft(this.line, this.group);
  }
  setStatus(value: unknown) {
    this.draft.status = String(value) as Status;
  }
  submit() {
    this.save.emit({
      ...this.draft,
      name: this.draft.name.trim(),
      plan: Number(this.draft.plan),
    });
  }
}
