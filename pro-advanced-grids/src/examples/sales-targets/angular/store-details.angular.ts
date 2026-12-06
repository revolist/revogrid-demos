import { UiControlDirective } from '@revolist/ui/angular-control';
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
import { number } from '../../../shared/workbench-values';
import { months, storeMoney, type Store } from '../sales-model';
import { attainment } from '../sales-periods';
import {
  dollar,
  managers,
  periodLabel,
  signedVariance,
  exportStoreCsv,
  storeDetail,
  storeStandingLabel,
} from '../sales-details';
@Component({
  selector: 'store-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `<div class="scale-profile sales-profile">
    <div class="scale-profile__heading">
      <div class="scale-profile__meta">
        <span class="scale-profile__id">{{ store.id }}</span>
        <div class="scale-profile__navigation">
          <button rvControl
            class="rv-btn"
            type="button"
            aria-label="Previous store"
            [disabled]="index <= 0"
            (click)="previous.emit()"
          >
            ‹</button
          ><span>{{ index + 1 }} of {{ count }}</span
          ><button rvControl
            class="rv-btn"
            type="button"
            aria-label="Next store"
            [disabled]="index >= count - 1"
            (click)="next.emit()"
          >
            ›
          </button>
        </div>
      </div>
      <div class="scale-profile__name">
        <strong>{{ store.label }}</strong
        ><span
          [class]="
            'scale-profile__stage ' +
            (store.status === 'Trading' ? 'active' : '')
          "
          >{{ store.status }}</span
        >
      </div>
      <p class="scale-profile__location">
        {{ store.flag ?? '' }} {{ store.country ?? '' }} • {{ store.format }} •
        {{ managers[store.managerId] ?? '' }}
      </p>
    </div>
    <rv-ui
      component="Tabs"
      [props]="{
        className: 'scale-profile__tabs rv-tabs--underline',
        value: tab,
        options: tabs,
        ariaLabel: 'Store details',
      }"
      (valueChange)="setTab($event)"
    />
    <div class="scale-profile__content" role="tabpanel">
      <ng-container *ngIf="tab === 'Overview'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Against Target"
        >
          <div class="scale-profile__section-heading">
            <h3>Against Target</h3>
            <span>Three periods to {{ periodLabel(month) }}</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              *ngFor="let item of detail.periods"
              class="sales-profile__period"
            >
              <div class="sales-profile__period-heading">
                <span
                  ><strong>{{ item[0] }}</strong
                  ><small>{{ item[1] }}</small></span
                ><span
                  [class]="'sales-profile__standing ' + stateClass(item[5])"
                  >{{ state(item[5]) }}</span
                >
              </div>
              <progress
                [attr.aria-label]="item[0] + ' attainment'"
                [value]="item[5] ?? 0"
                max="100"
              ></progress>
              <div class="sales-profile__period-summary">
                <span
                  ><strong>{{
                    item[5] == null ? '—' : rounded(item[5]) + '%'
                  }}</strong
                  ><small>{{
                    item[5] == null
                      ? 'No comparable sales and target'
                      : storeMoney(item[2]) +
                        ' comparable sales / ' +
                        storeMoney(item[3]) +
                        ' target'
                  }}</small></span
                ><span [class]="item[4] < 0 ? 'negative' : 'positive'">{{
                  item[5] == null
                    ? ''
                    : (item[4] < 0 ? '▼' : '▲') + ' ' + signedVariance(item[4])
                }}</span>
              </div>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="By Month"
        >
          <div class="scale-profile__section-heading">
            <h3>By Month</h3>
            <span>FY26 sales, a tick at each month's target</span>
          </div>
          <div class="scale-profile__section-content">
            <div
              class="sales-profile__chart"
              [attr.aria-label]="
                store.label + ', FY26 sales against target by month'
              "
            >
              <div
                *ngFor="let name of months; let i = index"
                class="sales-profile__chart-column"
              >
                <div class="sales-profile__plot">
                  <span
                    [class]="
                      'sales-profile__bar ' +
                      (i === month ? 'current ' : '') +
                      (store.missingSales[i] ? 'empty' : '')
                    "
                    [style.height.%]="barHeight(i)"
                  ></span
                  ><i
                    *ngIf="!store.missingSales[i]"
                    [style.bottom.%]="
                      (detail.targets[i] / detail.chartMax) * 100
                    "
                  ></i>
                </div>
                <small>{{ name }}</small>
              </div>
            </div>
          </div>
        </section></ng-container
      >
      <section
        *ngIf="tab === 'Months'"
        class="scale-profile__section"
        role="region"
        aria-label="Every Month"
      >
        <div class="scale-profile__section-heading">
          <h3>Every Month</h3>
          <span>FY26, November to October</span>
        </div>
        <div class="scale-profile__section-content">
          <table
            class="sales-profile__table"
            [attr.aria-label]="
              store.label + ', FY26 sales against target by month'
            "
          >
            <thead>
              <tr>
                <th>Month</th>
                <th>Actual</th>
                <th>Target</th>
                <th>Variance</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let name of months; let i = index">
                <td>
                  {{ periodLabel(i) }}<small *ngIf="i > month"> Open</small>
                </td>
                <td>
                  {{
                    store.missingSales[i] ? 'None' : storeMoney(store.sales[i])
                  }}
                </td>
                <td>
                  {{
                    detail.targets[i] ? storeMoney(detail.targets[i]) : 'None'
                  }}
                </td>
                <td
                  [class]="
                    store.missingSales[i] || !detail.targets[i]
                      ? 'muted'
                      : store.sales[i] < detail.targets[i]
                        ? 'negative'
                        : 'positive'
                  "
                >
                  {{store.missingSales[i] || !detail.targets[i] ? 'No variance' : (store.sales[i] &lt; detail.targets[i] ? '▼' : '▲') + ' ' + signedVariance(store.sales[i]-detail.targets[i])}}
                </td>
                <td>
                  <span [class]="'sales-profile__rate ' + rateClass(i)">{{
                    ratio(i) == null ? '—' : rounded($any(ratio(i))) + '%'
                  }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <ng-container *ngIf="tab === 'Details'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Details"
        >
          <div class="scale-profile__section-heading">
            <h3>Details</h3>
            <span>Where it trades and who runs it</span>
          </div>
          <div class="scale-profile__section-content">
            <dl class="scale-profile__details">
              <ng-container *ngFor="let item of info"
                ><dt>{{ item[0] }}</dt>
                <dd>{{ item[1] }}</dd></ng-container
              >
            </dl>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Targets"
        >
          <div class="scale-profile__section-heading">
            <h3>Targets</h3>
            <span>Net sales per fiscal year</span>
          </div>
          <div class="scale-profile__section-content">
            <dl class="scale-profile__details">
              <dt>FY26 target</dt>
              <dd>{{ store.target ? dollar(store.target) : 'None' }}</dd>
              <dt>FY25 target</dt>
              <dd>
                {{ store.priorTarget ? dollar(store.priorTarget) : 'None' }}
              </dd>
              <dt>Refit closure</dt>
              <dd>
                {{
                  store.status === 'Refit' && store.missingSales[10]
                    ? 'Sep 2026'
                    : 'None'
                }}
              </dd>
            </dl>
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
        ><button rvControl class="rv-btn" data-icon="download" (click)="exportCsv(store)">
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
export class StoreDetailsAngular {
  @Input({ required: true }) store!: Store;
  @Input() month = 10;
  @Input() index = 0;
  @Input() count = 0;
  @Output() previous = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  tab = 'Overview';
  readonly tabs = ['Overview', 'Months', 'Details'].map((value) => ({
    value,
    label: value,
  }));
  readonly months = months;
  readonly managers = managers;
  readonly periodLabel = periodLabel;
  readonly storeMoney = storeMoney;
  readonly dollar = dollar;
  readonly signedVariance = signedVariance;
  readonly state = storeStandingLabel;
  readonly exportCsv = exportStoreCsv;
  readonly rounded = Math.round;
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  get detail() {
    return storeDetail(this.store, this.month);
  }
  get info() {
    return [
      ['Store code', this.store.id],
      ['Region', this.store.region],
      ['Country', `${this.store.flag ?? ''} ${this.store.country ?? ''}`],
      ['Format', this.store.format],
      ['Status', this.store.status],
      ['Manager', managers[this.store.managerId] ?? ''],
      ['Active memberships', number(this.store.members)],
      ['Opened', this.detail.opened],
    ];
  }
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.tab = value;
      this.changeDetector.detectChanges();
    });
  }
  stateClass(value: number | null) {
    return this.state(value).toLowerCase().replace(' ', '-');
  }
  ratio(index: number) {
    return this.store.missingSales[index]
      ? null
      : attainment(this.store.sales[index], this.detail.targets[index]);
  }
  rateClass(index: number) {
    const value = this.ratio(index);
    return value === null
      ? ''
      : value >= 108
        ? 'ahead'
        : value >= 100
          ? 'good'
          : value < 95
            ? 'bad'
            : 'warn';
  }
  barHeight(index: number) {
    return Math.max(
      0,
      ((this.store.missingSales[index]
        ? this.detail.targets[index]
        : this.store.sales[index]) /
        this.detail.chartMax) *
        100,
    );
  }
}
