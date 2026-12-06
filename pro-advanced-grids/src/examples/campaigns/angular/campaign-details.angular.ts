import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { UiComponent } from '@revolist/ui/angular';
import { personPortrait } from '../../../../../composables/demo-portraits';
import { number } from '../../../shared/workbench-values';
import { safeRatio } from '../campaign-detail-model';
import {
  campaignDetailPresentation,
  campaignDollars,
  campaignDate,
  campaignCurrency,
} from '../campaign-detail-presentation';
import { campaignTrendChart } from '../campaign-trend-chart';
import { flags, marks } from '../campaign-model';
import type { Campaign } from '../data/campaign-fixtures';
@Component({
  selector: 'campaign-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: ` <div class="scale-profile campaign-profile">
    <div class="campaign-profile__heading">
      <span class="scale-profile__id">{{ row.id }}</span>
      <div class="campaign-profile__identity">
        <span
          [class]="
            'campaign-profile__icon fa-brands ' + (marks[row.channel] || '')
          "
          aria-hidden="true"
        ></span>
        <div>
          <div class="campaign-profile__title">
            <strong>{{ row.label }}</strong
            ><span
              [class]="
                'pill ' +
                (row.status === 'Live'
                  ? 'good'
                  : row.status === 'Limited'
                    ? 'warn'
                    : row.status === 'Learning'
                      ? 'info'
                      : '')
              "
              >{{ row.status }}</span
            >
          </div>
          <p>
            {{ row.channel }} • {{ row.audience }} •
            {{ flags[row.market] || '' }} {{ row.market }}
          </p>
        </div>
      </div>
      <div class="campaign-profile__header-actions">
        <button rvControl class="rv-btn" data-icon="edit" (click)="edit.emit()">
          Edit</button
        ><button rvControl class="rv-btn" (click)="pause.emit()">
          {{ row.status === 'Paused' ? 'Resume' : 'Pause' }}</button
        ><button rvControl
          class="rv-btn rv-btn-danger"
          data-icon="trash"
          (click)="remove.emit()"
        >
          Delete campaign
        </button>
      </div>
    </div>
    <rv-ui
      component="Tabs"
      [props]="{
        className: 'scale-profile__tabs rv-tabs--underline',
        value: tab,
        options: options,
        ariaLabel: 'Campaign details',
      }"
      (valueChange)="setTab($event)"
    />
    <div class="scale-profile__content" role="tabpanel">
      <section
        *ngIf="tab === 'Overview'"
        class="scale-profile__section"
        role="region"
        aria-label="Last 30 Days"
      >
        <div class="scale-profile__section-heading">
          <h3>Last 30 Days</h3>
          <span>Sep 6 to Oct 5</span>
        </div>
        <div class="scale-profile__section-content">
          <div class="campaign-profile__stats">
            <div *ngFor="let item of detail.stats">
              <small>{{ item[0] }}</small
              ><strong>{{ item[1] }}</strong
              ><small [class]="tone(item[0], item[2])">{{ item[2] }}</small>
            </div>
          </div>
        </div>
      </section>
      <ng-container *ngIf="tab === 'Performance'"
        ><section
          class="scale-profile__section"
          role="region"
          aria-label="Daily Trend"
        >
          <div
            class="scale-profile__section-heading campaign-profile__trend-heading"
          >
            <h3>Daily Trend</h3>
            <span>Sep 6 to Oct 5</span>
            <div class="campaign-profile__trend-controls">
              <rv-ui
                component="SegmentedSwitch"
                [props]="{
                  value: metric,
                  options: metrics,
                  role: 'group',
                  ariaLabel: 'Daily trend metric',
                }"
                (valueChange)="setMetric($event)"
              />
            </div>
          </div>
          <div class="scale-profile__section-content"><div #plot></div></div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Weekly Breakdown"
        >
          <div class="scale-profile__section-heading">
            <h3>Weekly Breakdown</h3>
            <span>Weeks sum to the totals</span>
          </div>
          <div class="scale-profile__section-content">
            <table
              class="campaign-profile__table"
              [attr.aria-label]="row.label + ' weekly performance'"
            >
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Spend</th>
                  <th>Conv.</th>
                  <th>CPA</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let week of detail.weeks">
                  <td>{{ date(week.start) }} to {{ date(week.end) }}</td>
                  <td>{{ money(week.spend) }}</td>
                  <td>{{ number(week.conversions) }}</td>
                  <td>{{ formatCpa(week.spend, week.conversions) }}</td>
                </tr>
                <tr class="campaign-profile__total">
                  <td>30 days</td>
                  <td>{{ money(row.spend) }}</td>
                  <td>{{ number(row.conversions) }}</td>
                  <td>
                    {{
                      detail.cpa === null ? '–' : currency.format(detail.cpa)
                    }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section></ng-container
      >
      <section
        *ngIf="tab === 'Audience'"
        class="scale-profile__section"
        role="region"
        aria-label="Member Mix"
      >
        <div class="scale-profile__section-heading">
          <h3>Member Mix</h3>
          <span>{{ number(row.conversions) }} conversions, last 30 days</span>
        </div>
        <div class="scale-profile__section-content">
          <div class="campaign-profile__buyer-bar">
            <i [style.width.%]="clamp(row.buyers)"></i>
          </div>
          <div class="campaign-profile__buyer-row">
            <span>New members</span><strong>{{ number(detail.buyers) }}</strong
            ><small>{{
              row.conversions ? round(row.buyers) + '%' : '–'
            }}</small>
          </div>
          <div class="campaign-profile__buyer-row">
            <span>Returning members</span
            ><strong>{{
              number(max(0, row.conversions - detail.buyers))
            }}</strong
            ><small>{{
              row.conversions ? round(100 - row.buyers) + '%' : '–'
            }}</small>
          </div>
        </div>
      </section>
      <ng-container *ngIf="tab !== 'Performance'"
        ><section
          *ngFor="let section of definitions"
          class="campaign-profile__definitions"
          [attr.aria-label]="section.title"
        >
          <small>{{ section.title }}</small>
          <dl class="scale-profile__details">
            <ng-container *ngFor="let item of section.items"
              ><dt>{{ item[0] }}</dt>
              <dd>
                <img
                  *ngIf="item[0] === 'Owner' && item[1] !== 'Unassigned'"
                  class="campaign-owner-photo"
                  [src]="portrait(item[1])"
                  alt=""
                />{{ item[1] }}
              </dd></ng-container
            >
          </dl>
        </section></ng-container
      >
    </div>
  </div>`,
})
export class CampaignDetailsAngular
  implements AfterViewInit, OnChanges, OnDestroy
{
  @Input({ required: true }) row!: Campaign;
  @Output() edit = new EventEmitter<void>();
  @Output() pause = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @ViewChild('plot') plot?: ElementRef<HTMLElement>;
  readonly marks = marks;
  readonly flags = flags;
  readonly number = number;
  readonly money = campaignDollars;
  readonly date = campaignDate;
  readonly currency = campaignCurrency;
  readonly portrait = personPortrait;
  readonly round = Math.round;
  readonly max = Math.max;
  readonly options = ['Overview', 'Performance', 'Audience'].map((value) => ({
    value,
    label: value,
  }));
  readonly metrics = ['Conversions', 'Spend'].map((value) => ({
    value,
    label: value,
  }));
  tab = 'Overview';
  metric: 'Conversions' | 'Spend' = 'Conversions';
  private chart?: ReturnType<typeof campaignTrendChart>;
  private generation = 0;
  constructor(private changeDetector: ChangeDetectorRef) {}
  get detail() {
    return campaignDetailPresentation(this.row);
  }
  get definitions() {
    return this.tab === 'Overview'
      ? this.detail.overview
      : this.detail.audience;
  }
  clamp(value: number) {
    return Math.max(0, Math.min(100, value));
  }
  formatCpa(spend: number, conversions: number) {
    const cpa = safeRatio(spend, conversions);
    return cpa === null ? '–' : this.currency.format(cpa);
  }
  tone(label: string, value: string) {
    return (label === 'Conversions' && value.startsWith('-')) ||
      (label === 'CPA' && value.startsWith('+'))
      ? 'campaign-change-bad'
      : (label === 'Conversions' && value.startsWith('+')) ||
          (label === 'CPA' && value.startsWith('-'))
        ? 'campaign-change-good'
        : '';
  }
  ngAfterViewInit() {
    this.renderChart();
  }
  ngOnChanges() {
    this.renderChart();
  }
  ngOnDestroy() {
    this.generation++;
    this.chart?.destroy();
  }
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.tab = value;
    this.metric = 'Conversions';
    this.changeDetector.detectChanges();
    this.renderChart();
  }
  setMetric(value: unknown) {
    if (value !== 'Spend' && value !== 'Conversions') return;
    this.metric = value;
    this.renderChart();
  }
  private renderChart() {
    const request = ++this.generation;
    this.chart?.destroy();
    this.chart = undefined;
    queueMicrotask(() => {
      if (
        request !== this.generation ||
        this.tab !== 'Performance' ||
        !this.plot ||
        !this.row
      )
        return;
      this.chart = campaignTrendChart(
        this.metric === 'Spend' ? this.row.dailySpend : this.row.trend,
        `${this.row.label} daily ${this.metric.toLowerCase()}`,
        this.metric === 'Spend' ? this.money : this.number,
      );
      this.plot.nativeElement.replaceChildren(this.chart.element);
    });
  }
}
