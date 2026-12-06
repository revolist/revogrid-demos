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
import { decisions, type Brand } from '../brand-model';
import { buyers, hueColors, callNotes } from '../brand-details';
import {
  createBrandDraft,
  brandNameError,
  type BrandDraft,
} from '../brand-editor';
import '@revolist/ui/styles/calendar.scss';
@Component({
  selector: 'brand-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: `<form (ngSubmit)="submit()">
    <h2>{{ brand ? 'Edit Brand' : 'New Brand' }}</h2>
    <div class="scale-edit brand-edit">
      <p class="scale-edit__subtitle">
        {{
          brand?.referenceId ??
            'Onboards with no sales until its first delivery sells.'
        }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input rvControl
          [(ngModel)]="draft.label"
          name="label"
          class="rv-control"
          aria-label="Brand name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Tier</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: tiers,
              value: draft.tier,
              config: config('Tier'),
            }"
            (valueChange)="setField('tier', $event)"
          />
        </div>
        <div class="workbench-field">
          <span>Buyer</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: people,
              value: draft.buyer,
              config: config('Buyer'),
              renderOption: renderPerson,
              renderValue: renderPerson,
            }"
            (valueChange)="setField('buyer', $event)"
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
          /><small>{{ hints[draft.status] }}</small>
        </div>
        <div class="workbench-field">
          <span>Next Season Call</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: calls,
              value: draft.decision,
              config: config('Next Season Call'),
            }"
            (valueChange)="setField('decision', $event)"
          /><small>{{ callNotes[draft.decision] }}</small>
        </div>
      </div>
      <div class="workbench-field">
        <span>Mark Color</span
        ><rv-ui
          component="Dropdown"
          [props]="{
            className: 'rv-select',
            source: hues,
            value: hueLabel,
            config: config('Mark Color'),
          }"
          (valueChange)="setHue($event)"
        /><small>Colors its mark, bars and dots.</small>
      </div>
      <label
        *ngIf="!brand || brand.status === 'Onboarding'"
        class="workbench-field"
        ><span>First Delivery</span
        ><rv-ui
          component="DateTimeField"
          [props]="{
            'aria-label': 'First Delivery',
            value: draft.firstDrop ?? '',
            picker: { text: { chooseDate: 'Choose First Delivery' } },
          }"
          (valueChange)="setDate($event)"
      /></label>
      <p *ngIf="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button rvControl
      *ngIf="brand && fromView"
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
        save: { label: brand ? 'Save Changes' : 'Create Brand' },
      }"
    />
  </form>`,
})
export class BrandEditFormAngular implements OnInit {
  @Input() brand?: Brand;
  @Input() brands: Brand[] = [];
  @Input() fromView = false;
  @Output() save = new EventEmitter<BrandDraft>();
  @Output() cancel = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  draft = createBrandDraft();
  error = '';
  readonly tiers = stringOptions(['Own Label', 'Partner', 'Exclusive']);
  readonly people = stringOptions(Object.values(buyers));
  readonly statuses = stringOptions(['Onboarding', 'Active', 'Exiting']);
  readonly calls = stringOptions(decisions);
  readonly hues = stringOptions(
    Object.keys(hueColors).map(
      (value) => value[0].toUpperCase() + value.slice(1),
    ),
  );
  readonly renderPerson = renderPersonOption;
  readonly callNotes = callNotes;
  readonly hints: Record<string, string> = {
    Onboarding: 'Active once its first delivery sells.',
    Active: 'Active brands can be bought and sold.',
    Exiting: 'Exiting sells through with no new buy.',
  };
  readonly cancelAction = {
    label: 'Cancel',
    onClick: () => this.cancel.emit(),
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  ngOnInit() {
    this.draft = createBrandDraft(this.brand);
  }
  get hueLabel() {
    return this.draft.hue[0].toUpperCase() + this.draft.hue.slice(1);
  }
  readonly config = dropdownConfig;
  setField(key: 'tier' | 'buyer' | 'status' | 'decision', value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft[key] = value;
      this.changeDetector.detectChanges();
    });
  }
  setHue(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft.hue = value.toLowerCase();
      this.changeDetector.detectChanges();
    });
  }
  setDate(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft.firstDrop = value || null;
      this.changeDetector.detectChanges();
    });
  }
  submit() {
    const message = brandNameError(this.draft.label, this.brands, this.brand);
    if (message) {
      this.error = message;
      return;
    }
    this.save.emit({ ...this.draft });
  }
}
