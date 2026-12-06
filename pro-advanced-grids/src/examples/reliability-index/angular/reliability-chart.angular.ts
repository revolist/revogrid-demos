import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { UiComponent } from '@revolist/ui/angular';
import { createChartHost } from '@revolist/charts/core';
import type { createLollipopChart } from '@revolist/charts/lollipop';
import { demoColors } from '../../../../../composables/demo-colors';
import {
  createReliabilityComparison,
  createReliabilityHistory,
  type ReliabilityChartCallbacks,
} from '../reliability-chart';
import { signed, type ViewRow } from '../reliability-model';
type Chart = Awaited<ReturnType<typeof createLollipopChart>>;
@Component({
  selector: 'reliability-chart',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `<section class="reliability-chart" aria-label="Budget index">
    <div class="reliability-chart__head">
      <div>
        <strong>Selected service</strong
        ><small>{{
          selected
            ? selected.name +
              ' • ' +
              selected.status +
              ' • ' +
              selected.alert +
              ' • ' +
              signed(selected.measured) +
              ' remaining'
            : 'No SLOs match'
        }}</small>
      </div>
      <button rvControl class="rv-btn" [disabled]="!selected" (click)="showDetails()">
        Details
      </button>
    </div>
    <ng-container *ngIf="rows.length; else empty"
      ><div class="reliability-chart__switch">
        <rv-ui
          component="SegmentedSwitch"
          [props]="{
            value: view,
            role: 'group',
            ariaLabel: 'Chart view',
            options: options,
          }"
          (valueChange)="setView($event)"
        />
      </div>
      <p *ngIf="view === 'History'" class="reliability-chart__caption">
        Illustrative 30-day history · own objective
      </p>
      <div #chartHost></div>
      <div *ngIf="view === 'History'" class="reliability-chart__dates">
        <span>30 days ago</span><span>Today</span>
      </div>
      <rv-ui
        *ngIf="view === 'Compare'"
        component="Legend"
        [props]="{
          className: 'reliability-chart__legend',
          label: 'Reliability status',
          items: legend,
        }"
    /></ng-container>
    <ng-template #empty
      ><p class="reliability-chart__empty">No matching SLOs</p></ng-template
    >
  </section>`,
})
export class ReliabilityChartAngular
  implements AfterViewInit, OnChanges, OnDestroy
{
  @Input() rows: ViewRow[] = [];
  @Input() selectedId = '';
  @Input() onChartHover!: NonNullable<
    ReliabilityChartCallbacks['onHoverChange']
  >;
  @Output() chartReady = new EventEmitter<Chart | undefined>();
  @Output() select = new EventEmitter<string>();
  @Output() details = new EventEmitter<ViewRow>();
  @ViewChild('chartHost') host?: ElementRef<HTMLElement>;
  readonly signed = signed;
  readonly options = ['History', 'Compare'].map((value) => ({
    value,
    label: value,
  }));
  view: 'History' | 'Compare' = 'Compare';
  private generation = 0;
  private element?: HTMLElement;
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
  ) {}
  get selected() {
    return this.rows.find((row) => row.id === this.selectedId);
  }
  get legend() {
    return (
      [
        ['Healthy', demoColors.teal],
        ['At Risk', demoColors.orange],
        ['Exhausted', demoColors.pink],
      ] as const
    ).map(([name, color]) => ({
      id: name,
      label: `${name} ${this.rows.filter((row) => row.status === name).length}`,
      color,
    }));
  }
  ngAfterViewInit() {
    this.renderChart();
  }
  ngOnChanges() {
    this.renderChart();
  }
  ngOnDestroy() {
    this.generation++;
    this.chartReady.emit(undefined);
    this.element?.remove();
  }
  showDetails() {
    if (this.selected) this.details.emit(this.selected);
  }
  setView(value: unknown) {
    if (value === 'History' || value === 'Compare') {
      this.view = value;
      this.changeDetector.detectChanges();
      this.renderChart();
    }
  }
  private renderChart() {
    const request = ++this.generation;
    this.chartReady.emit(undefined);
    this.element?.remove();
    this.element = undefined;
    queueMicrotask(() => {
      if (request !== this.generation || !this.host || !this.rows.length)
        return;
      const rows = this.rows,
        selected = this.selected,
        history = this.view === 'History' && selected;
      const element = createChartHost(document, {
        mount: async (container, signal) => {
          if (history)
            return createReliabilityHistory(container, signal, history);
          const chart = await createReliabilityComparison(
            container,
            signal,
            rows,
            {
              onHoverChange: (hover) => {
                if (request === this.generation) this.onChartHover(hover);
              },
              onNodeClick: (detail) => {
                const id = detail.category?.path[0];
                if (typeof id === 'string')
                  this.zone.run(() => {
                    this.select.emit(id);
                    this.changeDetector.markForCheck();
                  });
              },
            },
          );
          if (signal.aborted || request !== this.generation) {
            chart.destroy();
            return { destroy() {} };
          }
          this.chartReady.emit(chart);
          return {
            destroy() {
              chart.destroy();
            },
          };
        },
        onError: (_error, container) => {
          container.textContent = 'Chart unavailable';
        },
      });
      element.className = `reliability-chart__plot${history ? ' reliability-chart__plot--history' : ''}`;
      element.setAttribute('role', 'group');
      element.setAttribute(
        'aria-label',
        history
          ? `${history.name} sample budget history over 30 days`
          : `Budget left for ${rows.length} SLOs`,
      );
      this.element = element;
      this.host.nativeElement.append(element);
    });
  }
}
