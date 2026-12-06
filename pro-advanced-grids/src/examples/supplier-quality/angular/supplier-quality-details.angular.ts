import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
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
import {
  money,
  rate,
  read,
  score,
  type Supplier,
} from '../data/supplier-quality-data';
import { qualityMonths } from '../supplier-quality-model';
import { mountSupplierDetailCharts } from '../supplier-quality-detail-charts';
@Component({
  selector: 'supplier-quality-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent],
  template: `<h2>{{ supplier.name }}</h2>
    <div class="quality-detail">
      <p class="quality-detail__meta">
        {{ supplier.division }} · {{ supplier.tier }} · {{ supplier.status }}
      </p>
      <p class="quality-detail__buyer">Buyer: {{ supplier.buyer }}</p>
      <div class="quality-detail__metrics">
        <div>
          <span>Average score</span><strong>{{ score(reading) }}</strong>
        </div>
        <div>
          <span>Accepted</span><strong>{{ rate(reading) }}</strong>
        </div>
        <div>
          <span>Spend</span><strong>{{ money(reading.spend) }}</strong>
        </div>
      </div>
      <section class="quality-detail__lots">
        <div class="quality-detail__lots-heading">
          <h3>Inspected lots</h3>
          <span
            >{{ reading.lots.length }}
            {{ reading.lots.length === 1 ? 'lot' : 'lots' }}</span
          >
        </div>
        <div
          *ngIf="reading.lots.length; else empty"
          class="quality-detail__lot-layout"
        >
          <div
            class="quality-detail__table-scroll"
            tabindex="0"
            role="region"
            aria-label="Inspected lots"
          >
            <table class="quality-detail__table" aria-label="Inspected lots">
              <thead>
                <tr>
                  <th scope="col">Lot</th>
                  <th scope="col">Score</th>
                  <th scope="col">Status</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let lot of reading.lots">
                  <td>{{ lot.product }}</td>
                  <td>{{ lot.score.toFixed(1) }}</td>
                  <td>
                    <span
                      [class]="
                        'quality-detail__status is-' +
                        lot.disposition.toLowerCase()
                      "
                      >{{ lot.disposition }}</span
                    >
                  </td>
                  <td>{{ money(lot.value) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <aside class="quality-detail__distribution">
            <h4>Score distribution</h4>
            <p>{{ period }} · {{ reading.lots.length }} inspected</p>
            <div #histogram></div>
            <h4>Disposition</h4>
            <div #dispositions></div>
          </aside>
        </div>
        <ng-template #empty
          ><p class="quality-detail__empty">No lots inspected</p></ng-template
        >
      </section>
      <div class="quality-detail__actions">
        <button rvControl class="rv-btn" (click)="edit.emit(supplier)">
          Edit supplier</button
        ><button rvControl class="rv-btn rv-btn-danger" (click)="remove.emit(supplier)">
          Delete supplier
        </button>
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
export class SupplierQualityDetailsAngular
  implements AfterViewInit, OnChanges, OnDestroy
{
  @Input({ required: true }) supplier!: Supplier;
  @Input() period = 'Last 12 months';
  @Output() close = new EventEmitter<void>();
  @Output() edit = new EventEmitter<Supplier>();
  @Output() remove = new EventEmitter<Supplier>();
  @ViewChild('histogram') histogram?: ElementRef<HTMLElement>;
  @ViewChild('dispositions') dispositions?: ElementRef<HTMLElement>;
  readonly money = money;
  readonly rate = rate;
  readonly score = score;
  readonly closeAction = { label: 'Close', onClick: () => this.close.emit() };
  private release?: () => void;
  private generation = 0;
  get reading() {
    return read([this.supplier], qualityMonths(this.period));
  }
  ngAfterViewInit() {
    this.renderCharts();
  }
  ngOnChanges() {
    this.renderCharts();
  }
  ngOnDestroy() {
    this.generation++;
    this.release?.();
  }
  private renderCharts() {
    const request = ++this.generation;
    this.release?.();
    this.release = undefined;
    queueMicrotask(() => {
      if (request !== this.generation || !this.histogram || !this.dispositions)
        return;
      this.release = mountSupplierDetailCharts(
        this.histogram.nativeElement,
        this.dispositions.nativeElement,
        this.reading,
      );
    });
  }
}
