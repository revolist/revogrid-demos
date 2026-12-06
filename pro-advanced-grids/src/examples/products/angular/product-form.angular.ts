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
import { UiComponent } from '@revolist/ui/angular';
import { renderPersonOption } from '../../../shared/person-option';
import {
  createProductDraft,
  productDepartments,
  productNameError,
  productOwners,
  type ProductDraft,
} from '../product-editor';
import type { Product } from '../product-model';

@Component({
  selector: 'product-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `<form (ngSubmit)="submit()">
    <h2>{{ product ? 'Edit Product' : 'New Product' }}</h2>
    <div class="scale-edit product-edit">
      <p class="product-edit__subtitle">
        {{ product?.label ?? 'A new product starts with no sales.' }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input rvControl
          [(ngModel)]="draft.label"
          name="label"
          class="rv-control"
          aria-label="Product name"
          placeholder="Product name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Department</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: departments,
              config: config('Department'),
              value: draft.region,
            }"
            (valueChange)="setField('region', $event)"
          />
        </div>
        <div class="workbench-field">
          <span>Owner</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: owners,
              config: config('Owner'),
              value: draft.ownerId,
              renderOption: renderPerson,
              renderValue: renderPerson,
            }"
            (valueChange)="setField('ownerId', $event)"
          />
        </div>
      </div>
      <div class="product-edit__costs">
        <label class="workbench-field"
          ><span>List Price</span>
          <div class="scale-edit__money">
            <span>$</span
            ><input rvControl
              [(ngModel)]="draft.listPrice"
              name="listPrice"
              aria-label="List Price"
              class="rv-control"
              type="number"
              min="1"
              max="5000"
              step="1"
              required
            />
          </div>
          <small>Per unit, before discounts.</small></label
        >
        <div class="workbench-field">
          <span>Landed Cost</span>
          <rv-ui
            component="NumberStepper"
            [props]="{
              value: landed,
              min: 1,
              max: 95,
              step: 1,
              label: 'Landed Cost',
              decreaseLabel: 'Decrease Landed Cost',
              increaseLabel: 'Increase Landed Cost',
              className: 'product-edit__stepper',
            }"
            (valueChange)="setCost('landed', $event)"
          /><small>Percent of list.</small>
        </div>
        <div class="workbench-field">
          <span>Cost to Serve</span>
          <rv-ui
            component="NumberStepper"
            [props]="{
              value: serve,
              min: 0,
              max: 60,
              step: 1,
              label: 'Cost to Serve',
              decreaseLabel: 'Decrease Cost to Serve',
              increaseLabel: 'Increase Cost to Serve',
              className: 'product-edit__stepper',
            }"
            (valueChange)="setCost('serve', $event)"
          /><small>Percent of net.</small>
        </div>
      </div>
      <small class="product-edit__break-even"
        >Break-even at {{ breakEven }}% off list.</small
      >
      <label class="workbench-field"
        ><span>Units on hand</span
        ><input rvControl
          [(ngModel)]="draft.onHand"
          name="onHand"
          class="rv-control"
          type="number"
          min="0"
          step="1"
          required
        /><small>Available inventory, in whole units.</small></label
      >
      <label class="workbench-field"
        ><span>Note</span
        ><textarea rvControl
          [(ngModel)]="draft.note"
          name="note"
          class="rv-control"
          maxlength="140"
          placeholder="Anything the team should know"
        ></textarea
        ><small>Optional, up to 140 characters.</small></label
      >
      <p *ngIf="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button rvControl
      *ngIf="product && fromView"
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
        save: { label: product ? 'Save Changes' : 'Add Product' },
      }"
    />
  </form>`,
})
export class ProductEditFormAngular implements OnInit {
  @Input() product?: Product;
  @Input() rows: Product[] = [];
  @Input() fromView = false;
  @Output() save = new EventEmitter<ProductDraft>();
  @Output() cancel = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  draft = createProductDraft();
  error = '';
  landed = 40;
  serve = 15;
  readonly departments = productDepartments.map((value) => ({
    value,
    label: value,
  }));
  readonly owners = Object.entries(productOwners).map(([value, owner]) => ({
    value,
    label: owner.name,
  }));
  readonly renderPerson = renderPersonOption;
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  readonly config = dropdownConfig;
  get breakEven() {
    return Math.round(
      Math.max(
        0,
        1 - this.landed / 100 / Math.max(0.001, 1 - this.serve / 100),
      ) * 100,
    );
  }
  ngOnInit() {
    this.draft = createProductDraft(this.product);
    this.landed = Math.round(this.draft.landed * 100);
    this.serve = Math.round(this.draft.serve * 100);
  }
  setField(key: 'region' | 'ownerId', value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft[key] = value;
      this.changeDetector.detectChanges();
    });
  }
  setCost(key: 'landed' | 'serve', value: unknown) {
    if (typeof value !== 'number') return;
    this.zone.run(() => {
      this[key] = value;
      this.changeDetector.detectChanges();
    });
  }
  submit() {
    const error = productNameError(this.draft.label, this.rows, this.product);
    if (error) {
      this.error = error;
      return;
    }
    this.save.emit({
      ...this.draft,
      label: this.draft.label.trim(),
      note: this.draft.note.trim(),
      landed: this.landed / 100,
      serve: this.serve / 100,
    });
  }
}
