import { UiControlDirective } from '@revolist/ui/angular-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  NgZone,
  Output,
} from '@angular/core';
import { UiComponent } from '@revolist/ui/angular';
import { demoColors } from '../../../../../composables/demo-colors';
import { number } from '../../../shared/workbench-values';
import { answers, euros, type Company, type Flag } from '../data/scale-up-data';
import {
  companyDetail,
  companyPeerNavigation,
  canSetCompanyStage,
  exportCompanyCsv,
} from '../scale-up-details';
import { scaleQuestions, scaleStages } from '../scale-up-editor';
import { percentChange } from '../scale-up-financials';
@Component({
  selector: 'company-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: ` <div class="scale-profile">
    <div class="scale-profile__heading">
      <div class="scale-profile__meta">
        <span class="scale-profile__id">{{ company.id }}</span>
        <div class="scale-profile__navigation">
          <button
            rvControl
            class="rv-btn"
            type="button"
            aria-label="Previous company"
            [disabled]="navigation.previousDisabled"
            (click)="previous.emit()"
          >
            ‹</button
          ><span>{{ navigation.label }}</span
          ><button
            rvControl
            class="rv-btn"
            type="button"
            aria-label="Next company"
            [disabled]="navigation.nextDisabled"
            (click)="next.emit()"
          >
            ›
          </button>
        </div>
      </div>
      <div class="scale-profile__name">
        <span class="scale-profile__logo">{{
          company.label[0].toUpperCase()
        }}</span
        ><strong>{{ company.label }}</strong
        ><span
          *ngIf="company.stage && company.stage !== 'Tracked'"
          [class]="
            'scale-profile__stage ' +
            (company.stage === 'In Talks' ? 'active' : '')
          "
          >{{ company.stage }}</span
        >
      </div>
      <p class="scale-profile__location">
        <span
          [class]="'province-flag ' + provinceClass"
          aria-hidden="true"
        ></span
        >{{ company.province }} • {{ company.city }} • {{ company.sectorName }}
      </p>
    </div>
    <rv-ui
      component="Tabs"
      [props]="{
        className: 'scale-profile__tabs rv-tabs--underline',
        value: tab,
        options: tabs,
        ariaLabel: 'Company details',
      }"
      (valueChange)="setTab($event)"
    />
    <div class="scale-profile__content" role="tabpanel">
      <ng-container *ngIf="tab === 'Overview'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Index Score"
        >
          <div class="scale-profile__section-heading">
            <h3>Index Score</h3>
            <span>FY25 growth, margin and scale</span>
          </div>
          <div class="scale-profile__section-content">
            <div class="scale-profile__score-top">
              <div>
                <strong class="scale-profile__score-value">{{
                  detail.score == null ? 'Not scored' : detail.score.toFixed(1)
                }}</strong
                ><small class="scale-profile__score-change">{{
                  scoreChange
                }}</small>
              </div>
              <div class="scale-profile__rank">
                <small *ngIf="index >= 0"
                  >{{ navigation.label }} in {{ company.province }}</small
                ><span>#{{ provinceRank ?? '–' }}</span>
              </div>
            </div>
            <div *ngFor="let bar of bars" class="scale-profile__bar-row">
              <span>{{ bar.label }}</span
              ><progress
                [attr.aria-label]="bar.label + ' score'"
                [value]="bar.value ?? 0"
                [max]="bar.max"
              ></progress
              ><strong>{{
                bar.value == null ? '—' : bar.value.toFixed(1)
              }}</strong
              ><small>of {{ bar.max }}</small>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Screen"
        >
          <div class="scale-profile__section-heading">
            <h3>Screen</h3>
            <span>What the first call confirmed</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              *ngFor="let question of questions"
              class="scale-profile__screen-row"
            >
              <span [title]="question[1]">{{ question[1] }}</span
              ><rv-ui
                component="SegmentedSwitch"
                [props]="{
                  role: 'group',
                  className: 'scale-profile__screen-options',
                  itemClassName: 'scale-profile__answer',
                  ariaLabel: question[1],
                  value: answer(question[0]),
                  options: options,
                }"
                (valueChange)="screenCallback(question[0])($event)"
              />
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Details"
        >
          <div class="scale-profile__section-heading">
            <h3>Details</h3>
            <span>Where it runs and what it does</span>
          </div>
          <div class="scale-profile__section-content">
            <dl class="scale-profile__details">
              <ng-container *ngFor="let item of info"
                ><dt>{{ item[0] }}</dt>
                <dd>{{ item[1] }}</dd></ng-container
              >
              <dt>Stage</dt>
              <dd>
                <rv-ui
                  component="Dropdown"
                  [props]="{
                    className: 'rv-select',
                    source: stages,
                    value: company.stage ?? 'Tracked',
                    config: dropdownConfig('Stage'),
                  }"
                  (valueChange)="setStage($event)"
                /><small
                  *ngIf="stageError"
                  class="scale-profile__error"
                  role="alert"
                  >{{ stageError }}</small
                >
              </dd>
            </dl>
          </div>
        </section></ng-container
      >
      <ng-container *ngIf="tab === 'Financials'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Revenue"
        >
          <div class="scale-profile__section-heading">
            <h3>Revenue</h3>
            <span>Three reported years</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              *ngFor="let row of detail.revenue"
              class="scale-profile__financial-row"
            >
              <span>{{ row[0] }}</span
              ><progress
                [attr.aria-label]="row[0] + ' revenue'"
                [value]="row[1] ?? 0"
                [max]="detail.revenueMaximum"
              ></progress
              ><strong>{{ row[1] == null ? '—' : euros(row[1]) }}</strong
              ><small>{{
                row[2] == null ? '' : signed(percentChange(row[1], row[2]))
              }}</small>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="EBITDA"
        >
          <div class="scale-profile__section-heading">
            <h3>EBITDA</h3>
            <span>Earnings and margin</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              *ngFor="let row of detail.earnings"
              class="scale-profile__earnings-row"
            >
              <span>{{ row[0] }}</span
              ><strong>{{ row[1] == null ? '—' : euros(row[1]) }}</strong
              ><small>{{
                row[2] && row[1] != null
                  ? '•  ' + ((row[1] / row[2]) * 100).toFixed(1) + '% margin'
                  : ''
              }}</small>
            </div>
          </div>
        </section></ng-container
      >
      <ng-container *ngIf="tab === 'Hiring'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Hiring"
        >
          <div class="scale-profile__section-heading">
            <h3>Hiring</h3>
            <span>Q4 2024 to Q3 2026, one square a quarter</span>
          </div>
          <div class="scale-profile__section-content">
            <div class="scale-profile__hiring-total">
              <strong>{{
                company.staff == null ? 'None' : number(company.staff)
              }}</strong
              ><small>{{ signed(company.staffGrowth) }} in a year</small>
            </div>
            <div
              class="scale-profile__quarters"
              aria-label="Headcount trend by quarter"
            >
              <span
                *ngFor="let direction of detail.directions"
                [class]="
                  direction == null
                    ? 'unknown'
                    : direction > 0
                      ? 'up'
                      : direction < 0
                        ? 'down'
                        : 'flat'
                "
              ></span>
            </div>
            <rv-ui
              component="Legend"
              [props]="{ label: 'Headcount changes', items: legend }"
            />
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="By Quarter"
        >
          <div class="scale-profile__section-heading">
            <h3>By Quarter</h3>
            <span>Headcount at quarter end</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              *ngFor="let item of detail.quarters"
              class="scale-profile__financial-row"
            >
              <span>{{ item.label }}</span
              ><progress
                [attr.aria-label]="item.label + ' headcount'"
                [value]="item.value ?? 0"
                [max]="detail.staffMaximum"
              ></progress
              ><strong>{{
                item.value == null ? '—' : number(item.value)
              }}</strong
              ><small>{{ item.delta == null ? '' : signed(item.delta) }}</small>
            </div>
          </div>
        </section></ng-container
      >
    </div>
    <div class="workbench-actions">
      <div class="scale-profile__footer-extra">
        <button rvControl
          class="rv-btn rv-btn-danger scale-profile__delete"
          data-icon="trash"
          (click)="remove.emit()"
        >
          Delete</button
        ><button rvControl
          class="rv-btn"
          data-icon="download"
          (click)="exportCsv(company)"
        >
          Export CSV
        </button>
      </div>
      <button rvControl
        class="rv-btn rv-btn-primary primary"
        data-icon="edit"
        (click)="edit.emit()"
      >
        Edit
      </button>
    </div>
  </div>`,
})
export class CompanyDetailsAngular {
  readonly dropdownConfig = dropdownConfig;
  @Input({ required: true }) company!: Company;
  @Input() index = 0;
  @Input() count = 0;
  get navigation() {
    return companyPeerNavigation(this.index, this.count);
  }
  @Input() provinceRank?: number;
  @Output() previous = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() screen = new EventEmitter<{
    key: Flag | 'Audited';
    value: string;
  }>();
  @Output() stage = new EventEmitter<string>();
  tab = 'Overview';
  stageError = '';
  readonly tabs = ['Overview', 'Financials', 'Hiring'].map((value) => ({
    value,
    label: value,
  }));
  readonly options = answers.map((value) => ({
    value,
    label: value,
    className: `answer-${value === 'N/A' ? 'na' : value.toLowerCase()}`,
  }));
  readonly stages = scaleStages.map((value) => ({ value, label: value }));
  readonly questions = scaleQuestions;
  readonly euros = euros;
  readonly number = number;
  readonly percentChange = percentChange;
  readonly exportCsv = exportCompanyCsv;
  readonly legend = [
    { id: 'up', label: 'Hired', color: demoColors.greenFill },
    { id: 'flat', label: 'Held', color: 'var(--rv-ui-surface-hover)' },
    { id: 'down', label: 'Shrank', color: 'var(--rv-ui-danger-surface)' },
  ];
  constructor(
    private zone: NgZone,
    private detector: ChangeDetectorRef,
  ) {}
  get detail() {
    return companyDetail(this.company);
  }
  get provinceClass() {
    return this.company.province.toLowerCase().replaceAll(' ', '-');
  }
  get scoreChange() {
    const { score, previousScore } = this.detail;
    return score == null || previousScore == null
      ? 'New'
      : `${score - previousScore >= 0 ? '↗' : '↘'} ${this.signed(score - previousScore, '')} vs FY24`;
  }
  get bars() {
    const { components } = this.detail;
    return [
      { label: 'Growth', value: components?.growth, max: 50 },
      { label: 'Margin', value: components?.margin, max: 30 },
      { label: 'Scale', value: components?.scale, max: 20 },
    ];
  }
  get info() {
    return [
      ['Province', this.company.province],
      ['City', this.company.city],
      ['Sector', this.company.sectorName],
      ['Focus', this.company.focus],
      ['Founded', String(this.company.founded)],
    ];
  }
  signed(value: number | null, suffix = '%') {
    return value == null
      ? '—'
      : `${value > 0 ? '+' : ''}${value.toFixed(1)}${suffix}`;
  }
  answer(key: Flag | 'Audited') {
    return key === 'Audited'
      ? this.company.audited
      : this.company.screening[key];
  }
  screenCallback(key: Flag | 'Audited') {
    return (value: string | number) =>
      this.zone.run(() => this.screen.emit({ key, value: String(value) }));
  }
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.tab = value;
      this.detector.detectChanges();
    });
  }
  setStage(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      if (!canSetCompanyStage(this.company, value))
        this.stageError = 'Clear every No in the screen first.';
      else {
        this.stageError = '';
        this.stage.emit(value);
      }
      this.detector.detectChanges();
    });
  }
}
