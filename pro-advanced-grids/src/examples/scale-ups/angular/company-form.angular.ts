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
import { provinces, answers, type Company, type Flag } from '../data/scale-up-data';
import {
  createCompanyDraft,
  companyDraftError,
  companyScorePreview,
  scaleSectors,
  scaleStages,
  scaleQuestions,
  type CompanyDraft,
} from '../scale-up-editor';
@Component({
  selector: 'company-edit-form',
  standalone: true,
  imports: [UiControlDirective, CommonModule, FormsModule, UiComponent],
  template: ` <form (ngSubmit)="submit()">
    <h2>{{ company ? 'Edit Company' : 'Add Company' }}</h2>
    <div class="scale-edit">
      <p class="scale-edit__subtitle">{{ company?.id ?? 'New company' }}</p>
      <label class="workbench-field"
        ><span>Name</span
        ><input rvControl
          [(ngModel)]="draft.label"
          name="label"
          class="rv-control"
          aria-label="Company name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Province</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: provinceOptions,
              value: draft.province,
              config: config('Province'),
            }"
            (valueChange)="setField('province', $event)"
          />
        </div>
        <label class="workbench-field"
          ><span>City</span
          ><input rvControl
            [(ngModel)]="draft.city"
            name="city"
            class="rv-control"
            aria-label="City"
            required
        /></label>
      </div>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Sector</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: sectorOptions,
              value: draft.sectorName,
              config: config('Sector'),
            }"
            (valueChange)="setField('sectorName', $event)"
          />
        </div>
        <label class="workbench-field"
          ><span>Focus</span
          ><input rvControl
            [(ngModel)]="draft.focus"
            name="focus"
            class="rv-control"
            aria-label="Focus"
        /></label>
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>Founded</span
          ><input rvControl
            [(ngModel)]="draft.founded"
            name="founded"
            class="rv-control"
            aria-label="Founded"
            type="number"
            min="1900"
            max="2026"
            step="1"
            required
        /></label>
        <div class="workbench-field">
          <span>Stage</span
          ><rv-ui
            component="Dropdown"
            [props]="{
              className: 'rv-select',
              source: stageOptions,
              value: draft.stage,
              config: config('Stage'),
            }"
            (valueChange)="setField('stage', $event)"
          />
        </div>
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>Revenue FY24</span>
          <div class="scale-edit__money">
            <span>€</span
            ><input rvControl
              [(ngModel)]="draft.revenue24"
              name="revenue24"
              class="rv-control"
              aria-label="Revenue FY24"
              type="number"
              min="0.1"
              step="0.1"
            /><span>M</span>
          </div>
          <small>Leave empty for a first year.</small></label
        ><label class="workbench-field"
          ><span>Revenue FY25</span>
          <div class="scale-edit__money">
            <span>€</span
            ><input rvControl
              [(ngModel)]="draft.revenue25"
              name="revenue25"
              class="rv-control"
              aria-label="Revenue FY25"
              type="number"
              min="0.1"
              step="0.1"
              required
            /><span>M</span>
          </div></label
        >
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>EBITDA FY25</span>
          <div class="scale-edit__money">
            <span>€</span
            ><input rvControl
              [(ngModel)]="draft.ebitda25"
              name="ebitda25"
              class="rv-control"
              aria-label="EBITDA FY25"
              type="number"
              step="0.1"
              required
            /><span>M</span>
          </div>
          <small>A loss is negative.</small></label
        ><label class="workbench-field"
          ><span>Staff</span
          ><input rvControl
            [(ngModel)]="draft.staff"
            name="staff"
            class="rv-control"
            aria-label="Staff"
            type="number"
            min="1"
            step="1"
          /><small>Headcount at the end of Q3 2026.</small></label
        >
      </div>
      <div class="scale-edit__checks">
        <rv-ui
          *ngFor="let question of questions"
          component="RadioGroup"
          [props]="{
            label: question[1],
            name: 'company-check-' + question[0],
            className: 'scale-edit__check',
            value: draft.answers[question[0]],
            options: answerOptions,
          }"
          (valueChange)="answerCallback(question[0])($event)"
        />
      </div>
      <p class="scale-score-preview">
        {{
          score == null
            ? 'Not scored until FY24 and FY25'
            : 'Index score ' + score.toFixed(1)
        }}
      </p>
      <p *ngIf="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button rvControl
      *ngIf="company && fromView"
      class="rv-btn"
      type="button"
      (click)="back.emit()"
    >
      Back</button
    ><rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: { label: 'Cancel', onClick: cancelCallback },
        save: { label: company ? 'Save Changes' : 'Create Company' },
      }"
    />
  </form>`,
})
export class CompanyEditFormAngular implements OnInit {
  @Input() company?: Company;
  @Input() companies: Company[] = [];
  @Input() fromView = false;
  @Output() save = new EventEmitter<CompanyDraft>();
  @Output() cancel = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
  draft = createCompanyDraft();
  error = '';
  readonly questions = scaleQuestions;
  readonly provinceOptions = stringOptions(provinces);
  readonly sectorOptions = stringOptions(scaleSectors);
  readonly stageOptions = stringOptions(scaleStages);
  readonly answerOptions = stringOptions(answers);
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
  ) {}
  ngOnInit() {
    this.draft = createCompanyDraft(this.company);
  }
  readonly config = dropdownConfig;
  get score() {
    return companyScorePreview(this.draft);
  }
  setField(key: 'province' | 'sectorName' | 'stage', value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.draft[key] = value;
      this.detector.detectChanges();
    });
  }
  answerCallback(key: Flag | 'Audited') {
    return (value: string | number) =>
      this.zone.run(() => {
        this.draft.answers[key] = String(value);
        this.detector.detectChanges();
      });
  }
  readonly cancelCallback = () => this.zone.run(() => this.cancel.emit());
  submit() {
    const message = companyDraftError(this.draft, this.companies, this.company);
    if (message) {
      this.error = message;
      return;
    }
    this.save.emit({ ...this.draft, answers: { ...this.draft.answers } });
  }
}
