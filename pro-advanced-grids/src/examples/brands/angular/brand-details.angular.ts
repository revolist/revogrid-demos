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
import {
  decisions,
  brandMarks,
  brandPct,
  brandCurrency,
  monthLabels,
  metrics,
  type Brand,
} from '../brand-model';
import {
  buyers,
  callNotes,
  metricValue,
  exportBrandCsv,
  brandDetail,
} from '../brand-details';
import { styleProfit } from '../brand-style-model';
import { monthlyMetric } from '../brand-month-model';
@Component({
  selector: 'brand-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `<div class="scale-profile brand-profile">
    <div class="scale-profile__heading">
      <div class="scale-profile__meta">
        <span class="scale-profile__id">{{ brand.referenceId }}</span>
        <div class="scale-profile__navigation">
          <button rvControl
            class="rv-btn"
            type="button"
            aria-label="Previous brand"
            [disabled]="index <= 0"
            (click)="previous.emit()"
          >
            ‹</button
          ><span>{{ index + 1 }} of {{ count }}</span
          ><button rvControl
            class="rv-btn"
            type="button"
            aria-label="Next brand"
            [disabled]="index >= count - 1"
            (click)="next.emit()"
          >
            ›
          </button>
        </div>
      </div>
      <div class="scale-profile__name">
        <svg
          class="brand-profile__mark"
          [attr.viewBox]="mark.viewBox"
          [style.color]="brand.color"
          aria-hidden="true"
        >
          <path [attr.d]="mark.path" /></svg
        ><strong>{{ brand.label }}</strong
        ><span class="scale-profile__stage">{{ brand.status }}</span
        ><span
          [class]="
            'scale-profile__stage ' +
            (brand.decision === 'Grow' ? 'active' : '')
          "
          >{{ brand.decision }}</span
        >
      </div>
      <p class="scale-profile__location">
        {{ brand.tier }} • {{ buyers[brand.buyerId] ?? '' }} • Since
        {{ brand.since }}
      </p>
    </div>
    <rv-ui
      component="Tabs"
      [props]="{
        className: 'scale-profile__tabs rv-tabs--underline',
        value: tab,
        options: tabs,
        ariaLabel: 'Brand details',
      }"
      (valueChange)="setTab($event)"
    />
    <div class="scale-profile__content" role="tabpanel">
      <ng-container *ngIf="tab === 'Overview'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Buy Call"
        >
          <div class="scale-profile__section-heading">
            <h3>Buy Call</h3>
            <span>Next season's buy</span>
          </div>
          <div class="scale-profile__section-content">
            <rv-ui
              component="SegmentedSwitch"
              [props]="{
                role: 'group',
                className: 'brand-profile__calls',
                ariaLabel: 'Next season call',
                value: brand.decision,
                options: choices,
              }"
              (valueChange)="decisionCallback($event)"
            /><small class="brand-profile__call-note">{{
              callNotes[brand.decision]
            }}</small>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Against the Portfolio"
        >
          <div class="scale-profile__section-heading">
            <h3>Against the Portfolio</h3>
            <span>Oct 2025 to Sep 2026, brands in view</span>
          </div>
          <div class="scale-profile__section-content">
            <table
              class="brand-profile__table"
              [attr.aria-label]="
                brand.label + ' against the portfolio on every line'
              "
            >
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Brand</th>
                  <th>Portfolio</th>
                  <th>Standing</th>
                </tr>
              </thead>
              <tbody>
                <ng-container *ngFor="let group of detail.groups"
                  ><tr class="brand-profile__group-row">
                    <td colspan="4">{{ group.group }}</td>
                  </tr>
                  <tr *ngFor="let item of group.metrics">
                    <td>{{ item.metric.label }}</td>
                    <td>{{ item.value }}</td>
                    <td>{{ item.portfolio }}</td>
                    <td [class]="item.tone">{{ item.standing }}</td>
                  </tr></ng-container
                >
              </tbody>
            </table>
          </div>
        </section></ng-container
      >
      <ng-container *ngIf="tab === 'Styles'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Profit by Style"
        >
          <div class="scale-profile__section-heading">
            <h3>Profit by Style</h3>
            <span
              >{{ brand.styleRecords.length }} styles, {{ detail.losses }} at a
              loss, sized by orders</span
            >
          </div>
          <div class="scale-profile__section-content">
            <p *ngIf="!brand.styleRecords.length" class="brand-profile__empty">
              No styles yet.
            </p>
            <ng-container *ngIf="brand.styleRecords.length"
              ><div
                *ngFor="let item of detail.chart"
                class="brand-profile__category"
              >
                <span>{{ item.category }}</span
                ><small>{{ item.minimum }}</small>
                <div
                  class="brand-profile__category-track"
                  [style.--zero]="item.zero + '%'"
                >
                  <i
                    *ngFor="let point of item.points"
                    [class]="point.profit < 0 ? 'loss' : 'profit'"
                    [style.left.%]="point.left"
                    [style.width.px]="point.size"
                    [style.height.px]="point.size"
                    [title]="point.title"
                  ></i>
                </div>
                <strong>{{ item.maximum }}</strong>
              </div>
              <div class="brand-profile__legend">
                Loses money Makes money
              </div></ng-container
            >
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Every Style"
        >
          <div class="scale-profile__section-heading">
            <h3>Every Style</h3>
            <span>Contribution, best first</span>
          </div>
          <div class="scale-profile__section-content">
            <table
              class="brand-profile__table"
              [attr.aria-label]="brand.label + ' styles'"
            >
              <thead>
                <tr>
                  <th>Style</th>
                  <th>Net Sales</th>
                  <th>Orders</th>
                  <th>Profit</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let style of detail.sortedStyles">
                  <td>
                    <span>{{ style.name }}</span
                    ><small>{{ style.category }}</small>
                  </td>
                  <td>{{ brandCurrency(style.net) }}</td>
                  <td>{{ number(rounded(style.orders)) }}</td>
                  <td [class]="styleProfit(style) < 0 ? 'behind' : ''">
                    {{ signed(styleProfit(style)) }}
                  </td>
                </tr>
              </tbody>
            </table>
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
          <span>Oct 2025 to Sep 2026</span>
        </div>
        <div class="scale-profile__section-content">
          <p
            *ngIf="!brand.monthData.length || !detail.sold"
            class="brand-profile__empty"
          >
            No sales yet.
          </p>
          <table
            *ngIf="brand.monthData.length && detail.sold"
            class="brand-profile__table"
            [attr.aria-label]="brand.label + ' by month'"
          >
            <thead>
              <tr>
                <th>Month</th>
                <th>Net Sales</th>
                <th>Growth on LY</th>
                <th>Gross Margin</th>
                <th>Markdown</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let data of brand.monthData; let i = index">
                <td>{{ monthLabels[i] }} {{ i < 3 ? 2025 : 2026 }}</td>
                <td *ngFor="let key of monthKeys">{{ monthValue(i, key) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section
        *ngIf="tab === 'Details'"
        class="scale-profile__section"
        role="region"
        aria-label="Details"
      >
        <div class="scale-profile__section-heading">
          <h3>Details</h3>
          <span>Who buys it and what it sells</span>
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
    </div>
    <div class="workbench-actions">
      <div class="scale-profile__footer-extra">
        <button rvControl
          class="rv-btn rv-btn-danger scale-profile__delete"
          data-icon="trash"
          (click)="remove.emit()"
        >
          Remove</button
        ><button rvControl
          class="rv-btn"
          data-icon="download"
          (click)="exportCsv(brand, visible)"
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
export class BrandDetailsAngular {
  @Input({ required: true }) brand!: Brand;
  @Input() brands: Brand[] = [];
  @Input() visible: Brand[] = [];
  @Input() index = 0;
  @Input() count = 0;
  @Output() previous = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() decision = new EventEmitter<string>();
  tab = 'Overview';
  readonly tabs = ['Overview', 'Styles', 'Months', 'Details'].map((value) => ({
    value,
    label: value,
  }));
  readonly choices = decisions.map((value) => ({ value, label: value }));
  readonly buyers = buyers;
  readonly callNotes = callNotes;
  readonly brandCurrency = brandCurrency;
  readonly styleProfit = styleProfit;
  readonly number = number;
  readonly rounded = Math.round;
  readonly monthLabels = monthLabels;
  readonly monthKeys = ['sales', 'change', 'margin', 'markdown'] as const;
  readonly exportCsv = exportBrandCsv;
  readonly decisionCallback = (value: string | number) => {
    if (typeof value === 'string')
      this.zone.run(() => this.decision.emit(value));
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  get mark() {
    return brandMarks[
      Math.max(0, this.brands.indexOf(this.brand)) % brandMarks.length
    ];
  }
  get detail() {
    return brandDetail(this.brand, this.visible);
  }
  get info() {
    return [
      ['Brand code', this.brand.referenceId],
      ['Tier', this.brand.tier],
      ['Status', this.brand.status],
      ['Buy call', this.brand.decision],
      ['Buyer', buyers[this.brand.buyerId] ?? ''],
      ['Stocked since', String(this.brand.since)],
      ['Styles', `${this.brand.styleRecords.length} styles`],
      ['Categories', this.detail.categories.join(', ') || 'None'],
      [
        'Last year',
        this.brand.isNew
          ? 'New'
          : `${this.brand.change > 0 ? '+' : ''}${brandPct(this.brand.change)} on net sales`,
      ],
    ];
  }
  signed(value: number) {
    return `${value < 0 ? '−' : ''}${brandCurrency(Math.abs(value))}`;
  }
  monthValue(index: number, key: 'sales' | 'change' | 'margin' | 'markdown') {
    const value = monthlyMetric(
        [this.brand.monthData[index]],
        key,
        this.brand.styles,
      ),
      metric = metrics.find((item) => item.key === key)!;
    return value === null ? '–' : metricValue(metric, value);
  }
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.tab = value;
      this.changeDetector.detectChanges();
    });
  }
}
