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
import { createChartHost } from '@revolist/charts/core';
import { createReliabilityDetailChart } from '../reliability-chart';
import { signed, type ViewRow } from '../reliability-model';
@Component({
  selector: 'reliability-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: ` <h2>{{ row.name }}</h2>
    <div class="reliability-detail">
      <p class="reliability-detail__subtitle">
        {{ row.status }} · {{ row.service }}
      </p>
      <rv-ui
        component="SegmentedSwitch"
        [props]="{
          value: tab,
          options: options,
          role: 'group',
          className: 'reliability-detail__switch',
          ariaLabel: 'Reliability details',
        }"
        (valueChange)="setTab($event)"
      />
      <div class="reliability-detail__panel">
        <ng-container *ngIf="tab === 'Overview'"
          ><h3>Burn-Down</h3>
          <p>
            {{ abs(row.measured).toFixed(1) }}%
            {{ row.measured < 0 ? 'over budget' : 'budget left' }}
          </p>
          <p>
            {{ row.kind }} · {{ row.objective }}% over {{ row.window }} days ·
            {{ row.service }}
          </p></ng-container
        >
        <ng-container *ngIf="tab === 'Burn Rate'"
          ><h3>Burn Rate</h3>
          <p>
            Budget left {{ signed(row.measured) }} ·
            {{ row.days ? row.days + ' days remaining' : 'Spent' }}
          </p></ng-container
        >
        <div *ngIf="tab === 'Overview' || tab === 'Burn Rate'" #chartHost></div>
        <ng-container *ngIf="tab === 'Overview'"
          ><h3>Budget</h3>
          <p>
            Attainment {{ row.objective }}% · Owner {{ row.owner }}
          </p></ng-container
        >
        <ng-container *ngIf="tab === 'Events'"
          ><h3>Events</h3>
          <p>
            {{
              row.alert === 'Paging'
                ? 'Paging alert active'
                : 'No active incidents'
            }}
          </p></ng-container
        >
        <ng-container *ngIf="tab === 'Settings'"
          ><h3>Settings</h3>
          <p>
            Objective {{ row.objective }}% · Window {{ row.window }} days ·
            {{ row.team }}
          </p>
          <div class="reliability-detail__actions">
            <button rvControl class="rv-btn" (click)="edit.emit(row)">Edit SLO</button
            ><button rvControl class="rv-btn rv-btn-danger" (click)="remove.emit(row)">
              Delete SLO
            </button>
          </div></ng-container
        >
      </div>
    </div>
    <rv-ui
      component="DialogActionFooter"
      [props]="{
        className: 'workbench-actions',
        cancel: closeAction,
        save: false,
      }"
    />`,
})
export class ReliabilityDetailsAngular
  implements AfterViewInit, OnChanges, OnDestroy
{
  @Input({ required: true }) row!: ViewRow;
  @Output() close = new EventEmitter<void>();
  @Output() edit = new EventEmitter<ViewRow>();
  @Output() remove = new EventEmitter<ViewRow>();
  @ViewChild('chartHost') host?: ElementRef<HTMLElement>;
  readonly signed = signed;
  readonly abs = Math.abs;
  readonly options = ['Overview', 'Burn Rate', 'Events', 'Settings'].map(
    (value) => ({ value, label: value }),
  );
  readonly closeAction = { label: 'Close', onClick: () => this.close.emit() };
  tab = 'Overview';
  private generation = 0;
  private element?: HTMLElement;
  constructor(private changeDetector: ChangeDetectorRef) {}
  ngAfterViewInit() {
    this.renderChart();
  }
  ngOnChanges() {
    this.renderChart();
  }
  ngOnDestroy() {
    this.generation++;
    this.element?.remove();
  }
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.tab = value;
    this.changeDetector.detectChanges();
    this.renderChart();
  }
  private renderChart() {
    const request = ++this.generation;
    this.element?.remove();
    this.element = undefined;
    queueMicrotask(() => {
      if (
        request !== this.generation ||
        !this.host ||
        !this.row ||
        !['Overview', 'Burn Rate'].includes(this.tab)
      )
        return;
      const kind = this.tab === 'Overview' ? 'budget' : 'burn',
        row = this.row;
      const element = createChartHost(document, {
        mount: (container, signal) =>
          createReliabilityDetailChart(container, signal, row, kind),
        onError: (_error, container) => {
          container.textContent = 'Chart unavailable';
        },
      });
      element.className = 'reliability-detail__chart';
      element.setAttribute('role', 'group');
      element.setAttribute(
        'aria-label',
        `${row.name} ${kind === 'budget' ? 'budget left' : 'burn rate'} over 30 days`,
      );
      this.element = element;
      this.host.nativeElement.append(element);
    });
  }
}
