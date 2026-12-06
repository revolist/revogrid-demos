import { UiControlDirective } from '@revolist/ui/angular-control';
import {
  dropdownConfig,
  stringOptions,
} from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiComponent } from '@revolist/ui/angular';
import {
  buyers,
  divisions,
  tiers,
  type Division,
  type Supplier,
  type Tier,
} from '../data/supplier-quality-data';
import {
  createSupplierDraft,
  type SupplierDraft,
} from '../supplier-quality-model';
import { renderPersonOption } from '../../../shared/person-option';
@Component({
  selector: 'supplier-quality-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `<form (ngSubmit)="save.emit(draft)">
    <h2>{{ supplier ? 'Edit Supplier' : 'New Supplier' }}</h2>
    <p>No lots until its first inspection.</p>
    <label class="workbench-field"
      ><span>Name</span
      ><input rvControl class="rv-control" required name="name" [(ngModel)]="draft.name"
    /></label>
    <div class="workbench-field">
      <span>Division</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: divisionOptions,
          config: config('Division'),
          value: draft.division,
        }"
        (valueChange)="draft.division = $any($event)"
      />
    </div>
    <div class="workbench-field">
      <span>Tier</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: tierOptions,
          config: config('Tier'),
          value: draft.tier,
        }"
        (valueChange)="draft.tier = $any($event)"
      />
    </div>
    <div class="workbench-field">
      <span>Status</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: statusOptions,
          config: config('Status'),
          value: draft.status,
        }"
        (valueChange)="draft.status = $any($event)"
      />
    </div>
    <div class="workbench-field">
      <span>Buyer</span
      ><rv-ui
        component="Dropdown"
        [props]="{
          className: 'rv-select',
          source: buyerOptions,
          config: config('Buyer'),
          value: draft.buyer,
          renderOption: renderPerson,
          renderValue: renderPerson,
        }"
        (valueChange)="draft.buyer = $any($event)"
      />
    </div>
    <rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: cancelAction,
        save: { label: supplier ? 'Save' : 'Create Supplier' },
      }"
    />
  </form>`,
})
export class SupplierQualityEditFormAngular implements OnInit {
  @Input() supplier?: Supplier;
  @Input() initialDivision?: Division;
  @Input() initialTier?: Tier;
  @Output() save = new EventEmitter<SupplierDraft>();
  @Output() cancel = new EventEmitter<void>();
  draft!: SupplierDraft;
  readonly divisionOptions = stringOptions(divisions);
  readonly tierOptions = stringOptions(tiers);
  readonly statusOptions = stringOptions(['Active', 'Onboarding', 'Probation']);
  readonly buyerOptions = stringOptions(buyers);
  readonly renderPerson = renderPersonOption;
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  readonly config = dropdownConfig;
  ngOnInit() {
    this.draft = createSupplierDraft(
      this.supplier,
      this.initialDivision,
      this.initialTier,
    );
  }
}
