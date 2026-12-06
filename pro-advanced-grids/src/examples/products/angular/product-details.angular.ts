import { UiControlDirective } from '@revolist/ui/angular-control';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  Output,
  ViewChild,
} from '@angular/core';
import {
  Menu as UiMenu,
  UiComponent,
  UiSlotDirective,
} from '@revolist/ui/angular';
import { compactMoney, money } from '../../../shared/workbench-values';
import {
  productDecisionOptions,
  productDetail,
  productWeekLabel,
  signedProductMoney,
} from '../product-detail';
import { productOwners } from '../product-editor';
import { productIcon, productMoney } from '../product-renderers';
import { promotionNames } from '../product-promotion-model';
import type { ProductGuardrails } from '../product-guardrails';
import type { Product } from '../product-model';
@Component({
  selector: 'product-details',
  standalone: true,
  imports: [UiControlDirective, CommonModule, UiComponent, UiMenu, UiSlotDirective],
  template: `<div class="scale-profile product-profile">
    <div class="product-profile__heading">
      <span
        *ngIf="product.photo; else fallback"
        class="product-profile__photo product-photo"
        [style.background-image]="'url(' + product.photo + ')'"
        [style.background-position]="product.photoPosition ?? '0% 0%'"
        aria-hidden="true"
      ></span
      ><ng-template #fallback
        ><span
          class="product-profile__photo product-fallback"
          aria-hidden="true"
          [innerHTML]="icon(product.label)"
        ></span
      ></ng-template>
      <div class="product-profile__identity">
        <span class="scale-profile__id">{{ product.sku }}</span>
        <div class="product-profile__title">
          <strong>{{ product.label }}</strong
          ><span [class]="'product-profile__status ' + statusClass">{{
            detail.status
          }}</span>
        </div>
        <p>
          {{ product.region[0]?.toUpperCase() }}{{ product.region.slice(1) }} •
          {{ money(product.listPrice) }} •
          {{ owners[product.ownerId]?.name ?? 'Unassigned' }}
        </p>
      </div>
      <details #actions class="product-profile__menu">
        <summary rvControl aria-label="Product actions" aria-haspopup="menu">⋯</summary>
        <div>
          <rv-menu label="Product actions" (closeEvent)="closeActions()"
            ><ng-template rvUiSlot="default"
              ><button rvControl
                role="menuitem"
                class="rv-menu-item"
                (click)="deleteProduct()"
              >
                Delete product
              </button></ng-template
            ></rv-menu
          >
        </div>
      </details>
    </div>
    <rv-ui
      component="Tabs"
      [props]="{
        className: 'scale-profile__tabs rv-tabs--underline',
        value: tab,
        options: options,
        ariaLabel: 'Product details',
      }"
      (valueChange)="setTab($event)"
    />
    <div class="scale-profile__content" role="tabpanel">
      <ng-container *ngIf="tab === 'Overview'">
        <section
          class="scale-profile__section"
          role="region"
          aria-label="Performance"
        >
          <div class="scale-profile__section-heading">
            <h3>Performance</h3>
            <span>{{ weeks }} weeks to Oct 11</span>
          </div>
          <div class="scale-profile__section-content">
            <div class="product-profile__stats">
              <div *ngFor="let item of detail.stats">
                <small>{{ item[0] }}</small
                ><strong>{{ item[1] }}</strong
                ><small>{{ item[2] }}</small>
              </div>
            </div>
          </div>
        </section>
        <section
          class="scale-profile__section"
          role="region"
          aria-label="KPI Status"
        >
          <div class="scale-profile__section-heading">
            <h3>KPI Status</h3>
            <span>{{ statusSummary }}</span>
          </div>
          <div class="scale-profile__section-content">
            <p *ngIf="!detail.health.revenue" class="product-profile__muted">
              No sales in the period.
            </p>
            <div
              *ngFor="let metric of visibleMetrics; let index = index"
              class="product-profile__kpi"
            >
              <div>
                <span>{{ metric[0] }}</span
                ><span>{{ metric[1] }}, {{ metric[2] }}</span>
              </div>
              <progress
                [class]="detail.health.marks[index] ?? ''"
                [value]="(detail.health.scores[index] ?? metric[3] * 100) / 100"
                max="1"
                [attr.aria-label]="
                  metric[0] +
                  ', ' +
                  (detail.health.marks[index] === 'met'
                    ? 'met'
                    : detail.health.marks[index] === 'near'
                      ? 'just short'
                      : 'missed')
                "
              ></progress>
            </div>
          </div>
        </section>
        <section class="product-profile__details" aria-label="Details">
          <small>Details</small>
          <dl class="scale-profile__details">
            <ng-container *ngFor="let item of detail.details"
              ><dt>{{ item[0] }}</dt>
              <dd>{{ item[1] }}</dd></ng-container
            >
          </dl>
          <small
            >Estimates use gross sales at list price for the last four
            weeks.</small
          >
        </section>
      </ng-container>
      <section
        *ngIf="tab === 'Promotions'"
        class="scale-profile__section"
        role="region"
        aria-label="Promotions"
      >
        <div class="scale-profile__section-heading">
          <h3>Promotions</h3>
          <span
            >{{ detail.events.length }} events, {{ detail.promo.length }} weeks
            on promo</span
          >
        </div>
        <div class="scale-profile__section-content">
          <table
            class="product-profile__table"
            [attr.aria-label]="product.label + ' promotions'"
          >
            <thead>
              <tr>
                <th>Event</th>
                <th>Depth</th>
                <th>Net</th>
                <th>Profit</th>
                <th>Payback</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let event of detail.events">
                <td>
                  <span>{{ promotionNames[event.key] ?? event.key }}</span
                  ><small
                    >{{ weekLabel(event.start)
                    }}{{
                      event.end !== event.start
                        ? ' to ' + weekLabel(event.end)
                        : ''
                    }}, {{ event.weeks }}
                    {{ event.weeks === 1 ? 'week' : 'weeks' }}</small
                  >
                </td>
                <td>
                  {{
                    event.gross
                      ? rounded((event.discount / event.gross) * 100) + '%'
                      : '–'
                  }}
                </td>
                <td>{{ productMoney(event.net) }}</td>
                <td>{{ signedMoney(event.profit) }}</td>
                <td [class.negative]="event.payback < 0">
                  {{ signedMoney(event.payback) }}
                </td>
              </tr>
              <tr
                *ngFor="let item of detail.summaries"
                class="product-profile__summary-row"
              >
                <td>
                  <span>{{ item.label }}</span
                  ><small>{{ item.description }}</small
                  ><small *ngIf="item.breakdown">{{ item.breakdown }}</small>
                </td>
                <td>{{ item.depth }}</td>
                <td>{{ item.net }}</td>
                <td>{{ item.profit }}</td>
                <td [class.negative]="item.negative">{{ item.payback }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section
        *ngIf="tab === 'Activity'"
        class="scale-profile__section"
        role="region"
        aria-label="Activity"
      >
        <div class="scale-profile__section-heading">
          <h3>Activity</h3>
          <span>Every change, newest first</span>
        </div>
        <div class="scale-profile__section-content">
          <div
            *ngFor="let item of product.activity"
            class="product-profile__activity"
          >
            <strong>{{ item.text }}</strong
            ><small
              >{{ owners[item.by]?.name ?? item.by }} • {{ item.when }}</small
            >
          </div>
        </div>
      </section>
    </div>
    <div class="product-profile__footer">
      <button rvControl class="rv-btn" data-icon="edit" (click)="edit.emit()">
        Edit Product
      </button>
      <details #decisions class="product-profile__decision">
        <summary rvControl aria-haspopup="menu">Set Decision</summary>
        <div class="product-profile__decision-menu">
          <rv-menu label="Product decision" (closeEvent)="closeDecisions()"
            ><ng-template rvUiSlot="default"
              ><button rvControl
                *ngFor="let item of decisionsOptions"
                role="menuitem"
                class="rv-menu-item"
                [attr.aria-pressed]="product.decision === item[0]"
                (click)="choose(item[0])"
              >
                {{ item[1] }}
              </button>
              <details #caps (keydown.escape)="closeCapsEvent($event)">
                <summary rvControl aria-haspopup="menu">Cap Discount</summary>
                <div class="product-profile__caps">
                  <rv-menu label="Discount cap" (closeEvent)="closeCaps()"
                    ><ng-template rvUiSlot="default"
                      ><button rvControl
                        *ngFor="let value of capOptions"
                        role="menuitem"
                        class="rv-menu-item"
                        (click)="choose('cap', value / 100)"
                      >
                        {{ value }}%
                      </button></ng-template
                    ></rv-menu
                  >
                </div>
              </details>
              <button rvControl
                role="menuitem"
                class="rv-menu-item"
                (click)="choose(null)"
              >
                Clear Decision
              </button></ng-template
            ></rv-menu
          >
        </div>
      </details>
    </div>
  </div>`,
})
export class ProductDetailsAngular {
  @Input({ required: true }) product!: Product;
  @Input() weeks = 13;
  @Input({ required: true }) targets!: ProductGuardrails;
  @Output() edit = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
  @Output() decision = new EventEmitter<{
    value: string | null;
    cap: number | null;
  }>();
  @ViewChild('actions') actions?: ElementRef<HTMLDetailsElement>;
  @ViewChild('decisions') decisions?: ElementRef<HTMLDetailsElement>;
  @ViewChild('caps') caps?: ElementRef<HTMLDetailsElement>;
  tab = 'Overview';
  readonly options = ['Overview', 'Promotions', 'Activity'].map((value) => ({
    value,
    label: value,
  }));
  readonly decisionsOptions = productDecisionOptions;
  readonly capOptions = [10, 15, 20, 25, 30, 35];
  readonly owners = productOwners;
  readonly icon = productIcon;
  readonly productMoney = productMoney;
  readonly signedMoney = signedProductMoney;
  readonly weekLabel = productWeekLabel;
  readonly promotionNames = promotionNames;
  readonly rounded = Math.round;
  readonly closeActions = () => this.closeMenu(this.actions);
  readonly closeDecisions = () => this.closeMenu(this.decisions);
  readonly closeCaps = () => {
    const element = this.host.nativeElement.querySelector<HTMLDetailsElement>(
      '.product-profile__decision details',
    );
    if (element) {
      element.open = false;
      element.querySelector('summary')?.focus();
    }
  };
  constructor(
    private zone: NgZone,
    private changeDetector: ChangeDetectorRef,
    private host: ElementRef<HTMLElement>,
  ) {}
  get detail() {
    return productDetail(this.product, this.weeks, this.targets);
  }
  get statusClass() {
    return this.detail.status.toLowerCase().replaceAll(' ', '-');
  }
  get statusSummary() {
    const h = this.detail.health;
    return (
      this.detail.status +
      (h.revenue
        ? `, ${h.passes.filter(Boolean).length} of 3 met, score ${h.score}`
        : '')
    );
  }
  get visibleMetrics(): [string, string, string, number][] {
    const h = this.detail.health,
      t = this.targets,
      target = this.detail.revenuetarget;
    if (!h.revenue) return [];
    return [
      [
        'Revenue',
        productMoney(h.revenue),
        `target ${compactMoney(target)}`,
        h.revenue / Math.max(1, target),
      ],
      [
        'Margin',
        `${(h.margin * 100).toFixed(1)}%`,
        `floor ${t.marginFloor}%`,
        (h.margin * 100) / Math.max(1, t.marginFloor),
      ],
      [
        'Discount',
        `${(h.discount * 100).toFixed(1)}%`,
        `ceiling ${t.discountCeiling}%`,
        t.discountCeiling / Math.max(1, h.discount * 100),
      ],
    ];
  }
  readonly money = money;
  setTab(value: unknown) {
    if (typeof value !== 'string') return;
    this.zone.run(() => {
      this.tab = value;
      this.changeDetector.detectChanges();
    });
  }
  closeMenu(element?: ElementRef<HTMLDetailsElement>) {
    if (!element) return;
    element.nativeElement.open = false;
    element.nativeElement.querySelector('summary')?.focus();
  }
  closeCapsEvent(event: KeyboardEvent) {
    event.preventDefault();
    event.stopPropagation();
    const element = event.currentTarget as HTMLDetailsElement;
    element.open = false;
    element.querySelector('summary')?.focus();
  }
  choose(value: string | null, cap: number | null = null) {
    this.zone.run(() => {
      this.closeMenu(this.decisions);
      this.decision.emit({ value, cap });
      this.changeDetector.detectChanges();
    });
  }
  deleteProduct() {
    this.closeMenu(this.actions);
    this.remove.emit();
  }
}
