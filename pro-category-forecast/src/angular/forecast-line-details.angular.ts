import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { UiComponent } from '@revolist/ui/angular';
import { personPortrait } from '../../../composables/demo-portraits';
import { months, sum, type Line } from '../forecast-data';
import { forecastText, type ForecastText } from '../forecast-columns';
import {
  displayForecastId,
  forecastCompactCurrency,
  forecastDetail,
  exportForecastLine,
} from '../forecast-detail';

@Component({
  selector: 'forecast-line-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `<div class="forecast-profile rv-dialog__surface">
    <header class="forecast-profile-header">
      <div class="forecast-profile-top">
        <span class="forecast-profile-id">{{ displayId(line.id) }}</span>
        <div class="forecast-profile-navigation-actions">
          <div
            class="forecast-profile-navigation"
            role="group"
            [attr.aria-label]="index + 1 + ' of ' + count"
          >
            <button rvControl
              class="forecast-button"
              type="button"
              aria-label="Previous line"
              [disabled]="index <= 0"
              (click)="previous.emit()"
            >
              ‹</button
            ><span>{{ index + 1 }} of {{ count }}</span
            ><button rvControl
              class="forecast-button"
              type="button"
              aria-label="Next line"
              [disabled]="index >= count - 1"
              (click)="next.emit()"
            >
              ›
            </button>
          </div>
          <button rvControl
            class="forecast-button"
            type="button"
            aria-label="Close"
            (click)="close.emit()"
          >
            ×
          </button>
        </div>
      </div>
      <h2 id="forecast-dialog-title">
        {{ line.name
        }}<span
          [class]="'forecast-profile-status ' + line.status.toLowerCase()"
          >{{ line.status === 'Active' ? text.active : line.status }}</span
        >
      </h2>
      <p class="forecast-profile-meta">
        <span class="forecast-profile-dot"></span>{{ line.department }} ·
        <img
          class="forecast-profile-avatar"
          [src]="portrait(line.planner)"
          alt=""
        />
        {{ line.planner }}
      </p>
    </header>
    <rv-ui
      component="Tabs"
      [props]="{
        value: tab,
        options: tabs,
        ariaLabel: 'Forecast details',
        className: 'forecast-profile-tabs rv-tabs--underline',
      }"
      (valueChange)="tabCallback($event)"
    />
    <div class="forecast-profile-content">
      <section *ngIf="tab === 'By Quarter'" class="forecast-profile-card">
        <div class="forecast-profile-card-heading">
          <strong>By Quarter</strong
          ><small>Fiscal quarters, November to October</small>
        </div>
        <div class="forecast-profile-card-body">
          <table
            class="forecast-profile-table forecast-profile-table--quarter"
            [attr.aria-label]="
              line.name + ' sales by fiscal quarter, FY26 against FY25'
            "
          >
            <thead>
              <tr>
                <th *ngFor="let label of ['Quarter', 'FY25', 'FY26', 'Change']">
                  {{ label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let quarter of detail.quarters">
                <td>
                  {{ quarter.label }} · {{ quarter.period
                  }}<small> {{ quarter.phase }}</small>
                </td>
                <td>{{ currency.format(quarter.prior) }}</td>
                <td>{{ currency.format(quarter.current) }}</td>
                <td>{{ change(quarter.change) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section *ngIf="tab === 'By Month'" class="forecast-profile-card">
        <div class="forecast-profile-card-heading">
          <strong>By Month</strong
          ><small>FY26 against FY25, forecast after the close</small>
        </div>
        <div class="forecast-profile-card-body">
          <table
            class="forecast-profile-table"
            [attr.aria-label]="line.name + ' sales by month, FY26 against FY25'"
          >
            <thead>
              <tr>
                <th *ngFor="let label of ['Month', 'FY25', 'FY26', 'Change']">
                  {{ label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let month of months; let i = index">
                <td>
                  {{ month }} {{ i < 2 ? 2025 : 2026
                  }}<small *ngIf="i > closeMonth"> Forecast</small>
                </td>
                <td>{{ currency.format(line.prior[i]) }}</td>
                <td>{{ currency.format(detail.reading.months[i]) }}</td>
                <td>
                  {{
                    line.prior[i]
                      ? change(detail.reading.months[i] / line.prior[i] - 1)
                      : '—'
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <ng-container *ngIf="tab === 'Overview'"
        ><section class="forecast-profile-card">
          <div class="forecast-profile-card-heading">
            <strong>Outlook vs Plan</strong
            ><small
              >Actual to {{ months[closeMonth] }}, then the forecast</small
            >
          </div>
          <div class="forecast-profile-card-body">
            <div
              class="forecast-profile-score"
              [class.forecast-profile-no-plan]="detail.ratio === null"
            >
              {{
                detail.ratio === null
                  ? 'No FY26 plan set yet.'
                  : (detail.ratio * 100).toFixed(1) + '%'
              }}<small *ngIf="detail.ratio !== null">{{
                detail.ratio >= 1 ? 'On plan' : 'Short of plan'
              }}</small
              ><button rvControl
                *ngIf="detail.ratio === null"
                class="forecast-button"
                (click)="edit.emit()"
              >
                Set Plan
              </button>
            </div>
            <ng-container *ngIf="detail.ratio !== null"
              ><div class="forecast-profile-bar">
                <span
                  class="forecast-profile-bar-fill"
                  [style.width.%]="
                    min(
                      100,
                      detail.reading.plan
                        ? (detail.reading.actual / detail.reading.plan) * 100
                        : 0
                    )
                  "
                ></span
                ><i
                  class="forecast-profile-bar-prior"
                  [style.left.%]="
                    min(100, (sum(line.prior) / detail.reading.plan) * 100)
                  "
                ></i
                ><i class="forecast-profile-bar-plan"></i
                ><i
                  class="forecast-profile-bar-outlook"
                  [style.left.%]="
                    min(
                      110,
                      (detail.reading.outlook / detail.reading.plan) * 100
                    )
                  "
                ></i>
              </div>
              <dl class="forecast-profile-list forecast-profile-outlook-list">
                <ng-container *ngFor="let pair of detail.outlook"
                  ><dt>{{ pair[0] }}</dt>
                  <dd>{{ pair[1] }}</dd></ng-container
                >
              </dl></ng-container
            >
          </div>
        </section>
        <section class="forecast-profile-card">
          <div class="forecast-profile-card-heading">
            <strong>Forecast Basis</strong
            ><small>How the open months are built</small>
          </div>
          <div class="forecast-profile-card-body">
            <dl class="forecast-profile-list">
              <ng-container *ngFor="let pair of detail.basis"
                ><dt>{{ pair[0] }}</dt>
                <dd>{{ pair[1] }}</dd></ng-container
              >
            </dl>
          </div>
        </section>
        <section class="forecast-profile-card">
          <div class="forecast-profile-card-heading">
            <strong>Details</strong
            ><small>Where it sits and who plans it</small>
          </div>
          <div class="forecast-profile-card-body">
            <dl class="forecast-profile-list">
              <ng-container *ngFor="let pair of detail.info"
                ><dt>{{ pair[0] }}</dt>
                <dd>{{ pair[1] }}</dd></ng-container
              >
            </dl>
          </div>
        </section></ng-container
      >
    </div>
    <footer class="forecast-profile-footer">
      <button rvControl
        class="rv-btn rv-btn-danger forecast-profile-delete"
        data-icon="trash"
        (click)="remove.emit()"
      >
        Delete</button
      ><button rvControl
        class="forecast-button"
        data-icon="download"
        (click)="exportLine(line, detail.reading)"
      >
        Export CSV</button
      ><button rvControl
        class="forecast-button primary rv-btn rv-btn-primary"
        data-icon="edit"
        (click)="edit.emit()"
      >
        Edit
      </button>
    </footer>
  </div>`,
})
export class ForecastLineDetailsAngular {
  @Input({ required: true }) line!: Line;
  @Input() index = 0;
  @Input() count = 0;
  @Input() closeMonth = 7;
  @Input() growth = 0;
  @Input() text: ForecastText = forecastText;
  @Output() previous = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();
  tab = 'Overview';
  readonly tabs = ['Overview', 'By Quarter', 'By Month'].map((label) => ({
    value: label,
    label,
  }));
  readonly months = months;
  readonly currency = forecastCompactCurrency;
  readonly portrait = personPortrait;
  readonly displayId = displayForecastId;
  readonly exportLine = exportForecastLine;
  readonly sum = sum;
  readonly min = Math.min;
  readonly tabCallback = (value: string | number) => {
    this.tab = String(value);
  };
  get detail() {
    return forecastDetail(this.line, this.closeMonth, this.growth, this.text);
  }
  change(value: number | null) {
    return value === null
      ? '—'
      : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;
  }
}
